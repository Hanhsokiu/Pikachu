import { createClient } from 'npm:@supabase/supabase-js@2.107.0'
import { validStart, verify, verifyDuel } from '../../../src/utils/verify.js'

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const reply = (obj: unknown, status = 200) => Response.json(obj, { headers, status })
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers })
  if (req.method !== 'POST') return reply({ error: 'method' }, 405)
  const token = req.headers.get('Authorization')?.match(/^Bearer (.+)$/i)?.[1]
  if (!token) return reply({ error: 'auth' }, 401)
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  try {
    const { data: { user } } = await db.auth.getUser(token)
    if (!user) return reply({ error: 'auth' }, 401)
    const text = await req.text()
    if (text.length > 96000) return reply({ error: 'size' }, 413)
    const body = JSON.parse(text)
    const now = Date.now()
    if (body.action === 'duel' || body.action === 'duel_ready') {
      const { data: room } = await db.from('duels').select('host,guest,seed,starts')
        .eq('code', body.room).single()
      if (!room?.guest || ![room.host, room.guest].includes(user.id)) throw Error()
      if (body.action === 'duel_ready') return reply({ ready: true })
      if (now < Date.parse(room.starts) || now > Date.parse(room.starts) + 126000) throw Error()
      const result = verifyDuel(room.seed, body.events, body.duration)
      const { data, error } = await db.rpc('duel_submit', {
        room_code: body.room, player: user.id, pairs: result.pairs, points: result.score,
        player_label: String(body.name || '').trim().slice(0, 20) || 'Người chơi', ms: body.duration,
      })
      if (error) throw error
      return reply(data)
    }
    if (body.action === 'begin') {
      const { mode, seed, level, variant } = body
      const config = mode === 'adventure' ? { mode, level, variant } : { mode, seed }
      if (!validStart({ mode, seed, level, variant }, now)) throw Error()
      const { count, error: limited } = await db.from('rank_tickets').select('id', {
        head: true,
        count: 'exact',
      })
        .eq('user_id', user.id).gte('created_at', new Date(now - 60000).toISOString())
      if (limited || count === null || count >= 20) return reply({ error: 'slow' }, 429)
      let room = null
      if (mode === 'duel') {
        const { data: r } = await db.from('duel_rooms').select('*').eq('code', body.room).single()
        if (
          !r?.guest || ![r.host, r.guest].includes(user.id) || r.seed !== seed ||
          now > Date.parse(r.starts) + 120000
        ) throw Error()
        room = r.code
      }
      const { data, error } = await db.from('rank_tickets').insert({ user_id: user.id, config, room }).select(
        'id',
      ).single()
      if (error) throw error
      return reply(data)
    }
    if (body.action !== 'finish') throw Error()
    const { data: t } = await db.from('rank_tickets').select('*').eq('id', body.ticket).eq('user_id', user.id)
      .single()
    if (!t) throw Error()
    const age = now - Date.parse(t.created_at)
    const { events, duration } = body
    if (age > 86400000 || duration > age + 6000) throw Error()
    const result = verify(t.config, events, duration)
    if (t.room) {
      const { data: r } = await db.from('duel_rooms').select('*').eq('code', t.room).single()
      const elapsed = now - Date.parse(r?.starts)
      if (!r || elapsed < duration - 1000 || elapsed > 125000) throw Error()
      result.elapsed_ms = elapsed
    }
    const player_name = String(body.name || 'Người chơi').trim().slice(0, 20) || 'Người chơi'
    const { error } = await db.from('verified_scores').insert({
      ...result,
      player_name,
      ticket: t.id,
      user_id: user.id,
      room: t.room,
      played_at: t.created_at,
    })
    if (error) throw error
    return reply(result)
  } catch {
    return reply({ error: 'invalid' }, 400)
  }
})
