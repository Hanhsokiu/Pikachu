import { createContext, useContext, useEffect, useMemo, useReducer, useState } from 'react'
import { supabase } from '../utils/supabaseClient'
import { loadProgress } from '../adventure/progress'
import { dayNumber } from '../utils/rounds'
import { change, empty, merge, sameSave, summary } from './model'

export const Player = createContext(null)
export const usePlayer = () => useContext(Player)
const serialize = (p) => JSON.stringify(p)
function read(key, uid) {
  try {
    const saved = JSON.parse(localStorage.getItem(key))
    if (saved) return merge(empty(), saved)
  } catch { /* memory fallback */ }
  return { ...empty(), progress: uid ? {} : loadProgress() }
}
function update(p, action) {
  if (action.type !== 'merge') return change(p, action, action.at)
  const merged = merge(p, action.value)
  return sameSave(p, merged) ? p : merged
}
export function useProfile(uid) {
  const key = 'noicap_v2:' + (uid || 'guest')
  const [p, dispatch] = useReducer(update, null, () => read(key, uid))
  const [day, setDay] = useState(dayNumber)
  const [retry, bump] = useReducer((n) => n + 1, 0)
  const [cloud, status] = useState('')
  const [stored, setStored] = useState(true)
  useEffect(() => {
    if (!uid || !supabase || p.owned['frame-season']) return
    let active = true
    supabase.rpc('season_reward').then(({ data }) => {
      if (active && data > 0 && data <= 100) dispatch({ type: 'season', at: Date.now() })
    })
    return () => {
      active = false
    }
  }, [uid, day, p.owned])
  useEffect(() => {
    let timer
    const refreshDay = () => {
      clearTimeout(timer)
      const now = Date.now()
      const today = dayNumber(now)
      setDay(today)
      timer = setTimeout(refreshDay, (today + 1) * 86400000 - 7 * 3600000 - now)
    }
    refreshDay()
    const onStorage = (e) => {
      if (e.key === key && e.newValue) dispatch({ type: 'merge', value: read(key, uid) })
    }
    const online = () => bump()
    addEventListener('storage', onStorage)
    const refresh = () => {
      if (!document.hidden) {
        refreshDay()
        online()
      }
    }
    document.addEventListener('visibilitychange', refresh)
    addEventListener('online', online)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', refresh)
      removeEventListener('storage', onStorage)
      removeEventListener('online', online)
    }
  }, [key, uid])
  useEffect(() => {
    try {
      localStorage.setItem(key, serialize(p))
      setStored(true)
    } catch {
      setStored(false)
    }
    if (!uid || !supabase) return
    let active = true
    const sync = async () => {
      status('Đang đồng bộ…')
      const db = supabase.from('player_saves')
      for (let i = 0; i < 3 && active; i++) {
        const { data, error } = await db.select('payload,revision').eq('user_id', uid).maybeSingle()
        if (error) throw error
        if (!active) return
        const merged = merge(p, data?.payload || empty())
        if (!sameSave(merged, data?.payload)) {
          const result = await (data
            ? db.update({ payload: merged, revision: data.revision + 1 })
              .eq('user_id', uid).eq('revision', data.revision)
            : db.insert({ user_id: uid, payload: merged })).select('revision')
          if (result.error && result.error.code !== '23505') throw result.error
          if (!result.data?.length) continue
        }
        if (active) {
          dispatch({ type: 'merge', value: merged })
          status('Đã đồng bộ')
        }
        return
      }
      throw Error('retry')
    }
    const id = setTimeout(() =>
      sync().catch(() => {
        if (active) status('Chưa đồng bộ · Thử lại')
      }), 850)
    return () => {
      active = false
      clearTimeout(id)
    }
  }, [key, uid, p, retry])
  // Checkpoint updates should not sort the history or recalculate the shop.
  const { runs, claims, progress, gear, owned } = p
  const info = useMemo(() => summary({ runs, claims, progress, gear, owned }, day), [
    runs,
    claims,
    progress,
    gear,
    owned,
    day,
  ])
  return { p, info, stored, cloud, dispatch, bump, key, uid }
}
