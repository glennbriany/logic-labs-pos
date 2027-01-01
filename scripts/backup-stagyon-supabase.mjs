import { createClient } from '@supabase/supabase-js'
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

const supabaseUrl = process.env.STAGYON_SUPABASE_URL
const serviceRoleKey = process.env.STAGYON_SERVICE_ROLE_KEY
const outputRoot = path.resolve(process.argv[2] || 'backup/storage')

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error('STAGYON_SUPABASE_URL and STAGYON_SERVICE_ROLE_KEY are required.')
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
})

await mkdir(outputRoot, { recursive: true })

function resolveSafePath(root, ...segments) {
  const resolved = path.resolve(root, ...segments)
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    throw new Error('Unsafe storage object path detected.')
  }
  return resolved
}

async function listPage(bucket, prefix, offset) {
  const { data, error } = await supabase.storage.from(bucket).list(prefix, {
    limit: 100,
    offset,
    sortBy: { column: 'name', order: 'asc' },
  })
  if (error) throw new Error('Storage listing failed for ' + bucket + '/' + prefix + ': ' + error.message)
  return data || []
}

async function walkBucket(bucket, prefix = '') {
  const root = resolveSafePath(outputRoot, bucket)
  await mkdir(root, { recursive: true })
  let offset = 0
  const entries = []

  while (true) {
    const page = await listPage(bucket, prefix, offset)
    for (const entry of page) {
      const objectPath = prefix ? prefix + '/' + entry.name : entry.name
      if (entry.id == null) {
        entries.push(...await walkBucket(bucket, objectPath))
        continue
      }

      const { data, error } = await supabase.storage.from(bucket).download(objectPath)
      if (error) throw new Error('Storage download failed for ' + bucket + '/' + objectPath + ': ' + error.message)

      const destination = resolveSafePath(root, ...objectPath.split('/'))
      await mkdir(path.dirname(destination), { recursive: true })
      const bytes = Buffer.from(await data.arrayBuffer())
      await writeFile(destination, bytes)

      entries.push({
        bucket,
        path: objectPath,
        size_bytes: bytes.length,
        content_type: entry.metadata?.mimetype || null,
        cache_control: entry.metadata?.cacheControl || null,
      })
    }
    if (page.length < 100) break
    offset += page.length
  }
  return entries
}

const { data: buckets, error: bucketsError } = await supabase.storage.listBuckets()
if (bucketsError) throw new Error('Could not list Supabase Storage buckets: ' + bucketsError.message)

const bucketManifest = []
const objects = []
for (const bucket of buckets || []) {
  if (!bucket.id || bucket.id.includes('/') || bucket.id.includes('..')) {
    throw new Error('Unexpected Storage bucket identifier.')
  }
  bucketManifest.push({
    id: bucket.id,
    name: bucket.name,
    public: Boolean(bucket.public),
    file_size_limit: bucket.file_size_limit ?? null,
    allowed_mime_types: bucket.allowed_mime_types ?? null,
  })
  objects.push(...await walkBucket(bucket.name))
}

const users = []
let page = 1
const perPage = 200
while (true) {
  const { data, error } = await supabase.auth.admin.listUsers({ page, perPage })
  if (error) throw new Error('Could not export Auth user recovery metadata: ' + error.message)
  const batch = data?.users || []
  for (const user of batch) {
    users.push({
      id: user.id,
      email: user.email || null,
      phone: user.phone || null,
      created_at: user.created_at || null,
      email_confirmed_at: user.email_confirmed_at || null,
      phone_confirmed_at: user.phone_confirmed_at || null,
      last_sign_in_at: user.last_sign_in_at || null,
      app_metadata: user.app_metadata || {},
      user_metadata: user.user_metadata || {},
      identities: (user.identities || []).map((identity) => ({
        provider: identity.provider || null,
        identity_id: identity.identity_id || null,
      })),
    })
  }
  if (batch.length < perPage) break
  page += 1
}

const manifest = {
  created_at: new Date().toISOString(),
  project_ref: new URL(supabaseUrl).hostname.split('.')[0],
  note: 'Database CLI dumps exclude Supabase-managed Auth and Storage schemas. Storage objects are copied separately. Auth metadata is retained for account recovery, not password recovery.',
  buckets: bucketManifest,
  object_count: objects.length,
  objects,
  auth_user_count: users.length,
}
await writeFile(path.join(outputRoot, 'storage-manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
await writeFile(path.join(outputRoot, 'auth-users.json'), JSON.stringify(users, null, 2) + '\n')
process.stdout.write('Backed up ' + objects.length + ' Storage objects across ' + bucketManifest.length + ' buckets, and recorded ' + users.length + ' Auth user recovery records.\n')
