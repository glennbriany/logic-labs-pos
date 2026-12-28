import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}

function reply(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (req.method !== 'POST') return reply(405, { error: 'Method not allowed.' })

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
    const appUrl = Deno.env.get('APP_URL')

    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return reply(500, { error: 'The invitation function is missing Supabase environment settings.' })
    }

    const authorization = req.headers.get('Authorization')
    if (!authorization?.startsWith('Bearer ')) {
      return reply(401, { error: 'Please sign in again.' })
    }

    const token = authorization.slice('Bearer '.length)
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })

    const { data: authData, error: authError } = await userClient.auth.getUser(token)
    if (authError || !authData.user) return reply(401, { error: 'Your session is invalid. Please sign in again.' })

    const body = await req.json()
    const shopId = String(body.shop_id || '').trim()
    const fullName = String(body.full_name || '').trim()
    const email = String(body.email || '').trim().toLowerCase()
    const phone = String(body.phone || '').trim()
    const role = String(body.role || '').trim()

    if (!shopId || !fullName || !email || !role) {
      return reply(400, { error: 'Enter the employee name, email and role.' })
    }
    if (fullName.length > 120 || email.length > 320 || phone.length > 30) {
      return reply(400, { error: 'One or more fields exceed the allowed length.' })
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return reply(400, { error: 'Enter a valid email address.' })
    }

    const { data: callerMembership, error: membershipError } = await adminClient
      .from('shop_memberships')
      .select('role, is_active')
      .eq('shop_id', shopId)
      .eq('user_id', authData.user.id)
      .maybeSingle()

    if (membershipError) throw membershipError
    if (!callerMembership?.is_active) return reply(403, { error: 'You do not have active access to this shop.' })

    const callerRole = callerMembership.role
    const permittedRoles = callerRole === 'owner'
      ? ['owner', 'manager', 'accountant', 'technician', 'salesperson', 'inventory_manager']
      : callerRole === 'manager'
        ? ['manager', 'accountant', 'technician']
        : callerRole === 'shop_admin'
          ? ['manager', 'accountant', 'technician', 'salesperson', 'inventory_manager']
          : []

    if (!permittedRoles.includes(role)) {
      return reply(403, { error: 'Your role is not allowed to invite someone with the selected role.' })
    }

    const redirectTo = appUrl ? `${appUrl.replace(/\/$/, '')}/accept-invite` : `${new URL(req.url).origin}/accept-invite`
    const { data: invited, error: inviteError } = await adminClient.auth.admin.inviteUserByEmail(email, {
      data: { full_name: fullName, phone },
      redirectTo,
    })

    if (inviteError || !invited.user) {
      const message = inviteError?.message || 'Supabase did not create the invitation.'
      if (/already|registered|exists/i.test(message)) {
        return reply(409, { error: 'This email already has a Supabase account. Use a new email address for the invitation.' })
      }
      return reply(400, { error: message })
    }

    const invitedUserId = invited.user.id
    const { error: profileError } = await adminClient
      .from('profiles')
      .upsert({
        id: invitedUserId,
        full_name: fullName,
        phone: phone || null,
        is_active: true,
      }, { onConflict: 'id' })

    if (profileError) {
      await adminClient.auth.admin.deleteUser(invitedUserId)
      throw profileError
    }

    // Call the security-definer RPC with the invite-initiating user's JWT,
    // so auth.uid() identifies the Owner or Manager, not the service role.
    const { error: assignmentError } = await userClient.rpc('manage_shop_employee', {
      target_shop_id: shopId,
      target_user_id: invitedUserId,
      new_role: role,
      new_active: true,
    })

    if (assignmentError) {
      await adminClient.auth.admin.deleteUser(invitedUserId)
      throw assignmentError
    }

    return reply(200, {
      success: true,
      message: 'Invitation sent.',
      invited_email: email,
      role,
    })
  } catch (error) {
    console.error('invite-shop-member:', error)
    return reply(500, { error: error instanceof Error ? error.message : 'Invitation failed.' })
  }
})
