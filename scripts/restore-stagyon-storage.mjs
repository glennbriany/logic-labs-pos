import { createClient } from '@supabase/supabase-js'
import { readFile, mkdir } from 'node:fs/promises'
import path from 'node:path'

const supabaseUrl = process.env.STAGYON_SUPABASE_URL
const serviceRoleKey = process.env.STAGYON_SERVICE_ROLE_KEY
const backupRoot = path.resolve(process.argv[2] || 'backup/storage')

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error('STAGYON_SUPABASE_URL and STAGYON_SERVICE_ROLE_KEY are required.')
}

const manifestPath = path.join(backupRoot, 'storage-manifest.json')
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'))
const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
})

function resolveSafePath(root, ...segments) {
  const resolved = path.resolve(root, ...segments)
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    throw new Error('Unsafe backup object path detected.')
  }
  return resolved
}

const { data: existingBuckets, error: listError } = await supabase.storage.listBuckets()
if (listError) throw new Error('Could not inspect target Storage buckets: ' + listError.message)
const existingIds = new Set((existingBuckets || []).map((bucket) => bucket.id))

for (const bucket of manifest.buckets || []) {
  if (!existingIds.has(bucket.id)) {
    const { error } = await supabase.storage.createBucket(bucket.id, {
      public: Boolean(bucket.public),
      fileSizeLimit: bucket.file_size_limit ?? undefined,
      allowedMimeTypes: bucket.allowed_mime_types ?? undefined,
    })
    if (error && !String(error.message || '').toLowerCase().includes('already exists')) {
      throw new Error('Could not create target bucket ' + bucket.id + ': ' + error.message)
    }
  }
}

let restored = 0
for (const object of manifest.objects || []) {
  const localPath = resolveSafePath(
    resolveSafePath(backupRoot, object.bucket),
    ...String(object.path).split('/')
  )
  const bytes = await readFile(localPath)
  const { error } = await supabase.storage.from(object.bucket).upload(object.path, bytes, {
    upsert: true,
    contentType: object.content_type || 'application/octet-stream',
    cacheControl: object.cache_control || '3600',
  })
  if (error) throw new Error('Could not restore ' + object.bucket + '/' + object.path + ': ' + error.message)
  restored += 1
}

process.stdout.write('Restored ' + restored + ' Storage objects. Re-apply the repository migrations to recreate bucket policies before staff access.\n')
