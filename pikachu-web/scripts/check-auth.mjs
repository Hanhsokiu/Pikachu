import { createClient } from '@supabase/supabase-js'
import { loadEnv } from 'vite'
import { returnUrl } from '../src/utils/authFlow.js'

const site = returnUrl('https://pikachu-improvements.vercel.app', '/')
const { VITE_SUPABASE_URL: project, VITE_SUPABASE_ANON_KEY: key } = loadEnv('production', process.cwd())

// Inspect each redirect without visiting Google or following the final Location.
async function redirect(url, headers) {
  const response = await fetch(url, { headers, redirect: 'manual', signal: AbortSignal.timeout(15000) })
  const location = response.headers.get('location')
  if (response.status < 300 || response.status >= 400 || !location) {
    throw Error(`Supabase không chuyển hướng (HTTP ${response.status}). Kiểm tra cấu hình Google.`)
  }
  return new URL(location, url)
}

async function check() {
  const client = createClient(project, key, {
    auth: { flowType: 'pkce', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
  })
  const { data, error } = await client.auth.signInWithOAuth({
    provider: 'google', options: { redirectTo: site, skipBrowserRedirect: true }
  })
  if (error || !data.url) throw Error('Không khởi tạo được đăng nhập Google.')
  const consent = await redirect(data.url, { apikey: key, referer: site })
  const callback = new URL('/auth/v1/callback', project)
  const state = consent.searchParams.get('state')
  if (consent.origin !== 'https://accounts.google.com' || !state ||
      consent.searchParams.get('redirect_uri') !== callback.href) {
    throw Error('Kiểm tra lại nhà cung cấp Google và địa chỉ callback Supabase.')
  }
  callback.search = new URLSearchParams({ state, error: 'access_denied', error_description: 'Sign in cancelled' })
  const target = await redirect(callback)
  // Never log query strings, state, tokens or fragments.
  if (target.origin + target.pathname !== site) {
    throw Error(`Supabase trả về ${target.origin}. Kiểm tra Site URL và Redirect URLs cho ${site}`)
  }
  console.log(`Hủy đăng nhập Google đã quay về đúng trang ${site}`)
}

check().catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
