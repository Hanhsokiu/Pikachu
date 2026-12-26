import { supabase } from '../utils/supabaseClient'
import { cardsFor } from './showcase'

export async function playerCards(ids, signal) {
  if(!supabase || !ids.length)return new Map()
  try {
    const {data,error}=await supabase.rpc('player_cards',{ids}).abortSignal(signal)
    if(!error)return cardsFor(data)
  } catch { /* Offline or older server. Cosmetics must never block a match. */ }
  return new Map()
}

export async function request(body) {
  if (!supabase) throw Error('offline')
  const { data, error } = await supabase.functions.invoke('rank', {
    body,
    signal: AbortSignal.timeout(10000),
  })
  if (error || !data || data.error) throw Error('unavailable')
  return data
}
export function begin(user, options) {
  if (!user || options.mode === 'zen') return Promise.resolve(null)
  return request({ action: 'begin', ...options }).catch(() => null)
}
export async function submit(user, ticket, events, duration) {
  try {
    const session = await ticket
    if (!session) return null
    return await request({
      action: 'finish',
      ticket: session.id,
      events,
      duration: Math.round(duration),
    })
  } catch {
    return null
  }
}

export async function lobby(action, code = '', pairs = 0, emote = '') {
  const sent = Date.now()
  const { data, error } = await supabase.rpc('duel_play', {
    op: action,
    room_code: code,
    progress: pairs,
    reaction: emote,
  }).abortSignal(AbortSignal.timeout(5000))
  if (error || !data) throw Error('room')
  return { ...data, offset: Math.round(Date.parse(data.server_time) - (Date.now() + sent) / 2) }
}

export function watchDuel(code, receive) {
  const channel = supabase.channel('duel-' + code)
    .on('postgres_changes', {event:'UPDATE', schema:'public', table:'duels', filter:'code=eq.' + code},
      ({new: row}) => receive(row))
    .subscribe()
  return () => { supabase.removeChannel(channel) }
}
