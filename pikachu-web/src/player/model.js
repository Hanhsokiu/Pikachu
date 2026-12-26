import { dayNumber } from '../utils/rounds.js'
import { record } from '../adventure/progress.js'

import { duelReward, duelStats } from './duels.js'
import { wardrobe, quote, worn } from './wardrobe.js'
import { collect, distinctProgress, missionBook, weekStart } from './missions.js'
export { quests,gifts } from './missions.js'

export const shop = [
  ['hero', 'Dê phi công', 0, 4],
  ['hero', 'Cáo tinh nghịch', 300, 12],
  ['hero', 'Thỏ trăng', 650, 30],
  ['hero', 'Rồng ngọc', 1400, 32],
  ['hero', 'Mèo cam', 180, 29],
  ['hero', 'Gấu trúc', 250, 15],
  ['hero', 'Cá hề', 350, 20],
  ['hero', 'Cú đêm', 500, 34],
  ['hero', 'Kỳ lân', 750, 31],
  ['hero', 'Phượng hoàng', 1100, 33],
  ['beam', 'Nắng mật', 0, 'gold'],
  ['beam', 'Sấm xanh', 240, 'cyan'],
  ['beam', 'Cực quang', 600, 'aurora'],
  ['skin', 'Ban mai', 0, 'sun'],
  ['skin', 'Hoàng hôn', 350, 'dusk'],
  ['skin', 'Đêm sao', 800, 'night'],
  ['skin', 'Phố đèn lồng', 450, 'lantern'],
  ['skin', 'Vịnh san hô', 600, 'lagoon'],
  ['skin', 'Đồi bánh kem', 550, 'macaron'],
  ['skin', 'Bến ngân hà', 950, 'galaxy'],
  ['skin', 'Rừng đom đóm', 500, 'woodland'],
  ['skin', 'Thành phố bay', 850, 'gears'],
  ['frame', 'Mây trắng', 0, 'cloud'],
  ['frame', 'Hồng ngọc', 420, 'ruby'],
  ['frame', 'Pha lê', 950, 'crystal'],
  ['frame', 'Tai mèo', 180, 'kitty'],
  ['frame', 'Vườn anh đào', 450, 'sakura'],
  ['frame', 'Vành sao', 680, 'orbit'],
  ['frame', 'Cánh thiên thần', 1100, 'angel'],
  ['frame', 'Nguyệt quế', 900, 'laurel'],
  ['frame', 'Sừng rồng', 1450, 'dragon'],
  ['frame', 'Quán quân mùa', 0, 'season'],
  ['deck', 'Muôn thú', 0, 0],
  ['deck', 'Biển xanh', 500, 18],
  ['deck', 'Cổ tích', 800, 28],
  ['deck', 'Tiệm bánh', 300, 40],
  ['deck', 'Pixel 8-bit', 550, 41],
  ['music', 'Theo cảnh', 0, 'auto'],
  ['music', 'Rạn Ngọc', 350, 'reef'],
  ['music', 'Cung Trăng', 500, 'moon'],
].map(([slot, name, cost, value]) => ({ slot, name, cost, value, id: slot + '-' + value })).concat(wardrobe)
export const empty = () => ({
  peers: {},
  runs: {},
  progress: {},
  claims: {},
  owned: {},
  gear: {},
  looks: {},
  save: null,
})
const later = (a, b) => (a?.at ?? 0) > (b?.at ?? 0) ? a : b
// JSONB can reorder object keys. Keep array order and JSON's treatment of
// absent fields and non-finite timers (Zen) when comparing persisted saves.
function saveJSON(value) {
  return JSON.stringify(value, (_, v) => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return v
    return Object.fromEntries(Object.keys(v).sort().map(key => [key, v[key]]))
  })
}
export const sameSave = (a, b) => a === b || saveJSON(a) === saveJSON(b)

export function merge(a, b) {
  const out = empty()
  out.runs = { ...a.runs, ...b.runs }
  for (const key of ['claims', 'owned']) {
    out[key] = { ...a[key] }
    for (const [id, value] of Object.entries(b[key] || {})) {
      out[key][id] = Math.min(out[key][id] ?? value, value)
    }
  }
  out.peers = { ...a.peers }
  for (const [id, v] of Object.entries(b.peers || {})) out.peers[id] = later(out.peers[id], v)
  out.progress = { ...a.progress }
  for (const [id, r] of Object.entries(b.progress || {})) {
    if (
      Number.isInteger(+id) && +id >= 1 && +id <= 100 && [1, 2, 3].includes(r?.stars) &&
      Number.isSafeInteger(r.score)
    ) {
      out.progress = record(out.progress, id, r.stars, r.score)
    }
  }
  for (const key of ['gear', 'save', 'zen']) out[key] = later(a[key], b[key]) ?? out[key]
  for (const slot of [0,1,2]) {
    const outfit=later(a.looks?.[slot],b.looks?.[slot])
    if (outfit) out.looks[slot]=outfit
  }
  return out
}
export function streak(claims, today) {
  let n = 0
  for (let d = today; claims[d + '-visit']; d--) n++
  return n
}
function counters() {
  return {
    pairs: 0,
    combo: 0,
    survival: 0,
    daily: 0,
    adventure: 0,
    won: 0,
    seconds: 0,
    classic: 0,
    blitz: 0,
    zen: 0,
    duel: 0,
    points: 0,
    clean: 0,
  }
}
function count(s, r, day) {
  s.pairs += r.pairs
  s.seconds += r.time
  s.combo = Math.max(s.combo, r.combo)
  s.points = Math.max(s.points, r.score)
  if (['overload', 'evolve'].includes(r.mode)) s.survival = Math.max(s.survival, r.time)
  if (r.mode === 'blitz') s.blitz = Math.max(s.blitz, r.score)
  if (!r.win) return
  s.won++
  const key = r.mode.startsWith('classic_') ? 'classic' : r.mode
  if (key in s && key !== 'blitz' &&
      (key !== 'daily' || day === undefined || (r.boardDay ?? r.day) === day)) s[key]++
  if (r.clean) s.clean++
}
export function summary(p, day = dayNumber()) {
  const stats = counters(), today = counters(), week=counters()
  const lifetime=distinctProgress(), thisWeek=distinctProgress(), thisDay=distinctProgress()
  const start=weekStart(day)
  const history = Object.values(p.runs).sort((a, b) => b.at - a.at)
  let xp = 0, duelGold = 0
  for (const r of history) {
    count(stats, r)
    lifetime.count(r)
    if(r.day>=start && r.day<=day){
      count(week,r)
      thisWeek.count(r)
    }
    if (r.day === day) {
      count(today, r, day)
      thisDay.count(r)
    }
    if (r.mode==='duel' && r.opponent) {
      const bonus=duelReward(r)
      xp+=bonus.xp
      duelGold+=bonus.gold-bonus.xp/5
    } else xp += Math.min(180, r.pairs * 2) + (r.win ? 40 : 0)
  }
  const levels = Object.values(p.progress)
  const stars = levels.reduce((n, v) => n + v.stars, 0)
  const gold = Object.values(p.claims).reduce((n, v) => n + v, 0) + Math.floor(xp / 5) + stars * 5 + duelGold
  const pvp=duelStats(history)
  stats.duelStreak=pvp.longest
  const equipped = Object.fromEntries(
    shop.filter((i) => !i.cost && i.value !== 'season').map((i) => [i.slot, i.value]),
  )
  const owned = new Set()
  // Resolve simultaneous offline purchases in a stable order without a negative wallet.
  let wallet = gold
  for (const item of [...shop].sort((a, b) => (p.owned[a.id] || 0) - (p.owned[b.id] || 0))) {
    if (item.value === 'season' && !p.owned[item.id]) continue
    const price = p.owned[item.id] === -1 ? 0 : item.cost
    if (item.cost && (!p.owned[item.id] || price > wallet)) continue
    wallet -= price
    owned.add(item.id)
    if (p.gear[item.slot] === item.id) equipped[item.slot] = item.value
  }
  const level = Math.min(100, 1 + Math.floor(xp / 400))
  const title = [
    'Tân binh',
    'Nhà thám hiểm',
    'Cao thủ',
    'Chuyên gia',
    'Bậc thầy',
    'Huyền thoại',
    'Nhà vô địch',
  ][[10, 20, 30, 40, 50, 75, 100].findIndex((n) => n >= level)]
  const chain = streak(p.claims, p.claims[day + '-visit'] ? day : day - 1)
  const info = {
    stats: { ...stats, ...lifetime.values(), stars, levels: levels.length, level, games: history.length },
    xp,
    wallet,
    pvp,
    level,
    title,
    history,
    today:{...today,...thisDay.values()},
    week:{...week,...thisWeek.values()},
    chain,
    equipped,
    owned,
    day,
  }
  info.missions=missionBook(info,p.claims)
  return info
}
export function change(p, action, at = Date.now()) {
  const day = dayNumber(at)
  if (['save', 'zen'].includes(action.type)) return { ...p, [action.type]: { at, game: action.game } }
  if (action.type === 'peer') {
    return { ...p, peers: { ...p.peers, [action.id]: { at, on: !p.peers?.[action.id]?.on } } }
  }
  if (action.type === 'import') return merge(p, { progress: action.progress })
  if (action.type === 'result') {
    const { run: r } = action
    if (p.runs[r.id]) return p
    const next = { ...p, runs: { ...p.runs, [r.id]: { ...r, at, day } } }
    if (r.mode === 'adventure') {
      if (r.win) next.progress = record(p.progress, r.level, r.stars, r.score)
      next.save = { at, game: null }
    }
    if (r.mode === 'zen') next.zen = { at, game: null }
    return next
  }
  const s = summary(p, day)
  if (action.type==='favorite') {
    if (![0,1,2].includes(action.index)) return p
    const entry={at,look:worn(s.equipped)}
    return {...p,looks:{...p.looks,[action.index]:entry}}
  }
  if (action.type==='dress') {
    const order=quote(action.look,s.owned)
    if (!order || order.total!==action.total || order.total>s.wallet) return p
    const gear={...p.gear,at},owned={...p.owned}
    for(const item of order.missing) owned[item.id]=at
    for(const item of order.pieces) gear[item.slot]=item.id
    return {...p,gear,owned}
  }
  if (action.type === 'season') {
    return p.owned['frame-season'] ? p : { ...p, owned: { ...p.owned, 'frame-season': at } }
  }
  if (action.type === 'buy') {
    const item = shop.find((v) => v.id === action.id)
    if (item?.value === 'season' && !s.owned.has(item.id)) return p
    if (!item || (!s.owned.has(item.id) && s.wallet < item.cost)) return p
    return {
      ...p,
      owned: s.owned.has(item.id) ? p.owned : { ...p.owned, [item.id]: at },
      gear: { ...p.gear, [item.slot]: item.id, at },
    }
  }
  return action.type==='claim'||action.type==='claimGroup'?collect(p,s,action):p
}

export const milestones = [
  ['duelStreak', 'Bất bại PvP', 'trận thắng liên tiếp', [3, 5, 10]],
  ['levels', 'Vượt ải', 'màn', [1, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]],
  ['stars', 'Săn sao', 'sao', [10, 30, 60, 100, 150, 200, 250, 300]],
  ['pairs', 'Mắt tinh', 'cặp', [100, 500, 2000, 10000]],
  ['combo', 'Chớp nhoáng', 'combo', [8, 12, 20]],
  ['survival', 'Sinh tồn', 'giây', [60, 180, 300]],
  ['daily', 'Siêng năng', 'thử thách ngày', [1, 7, 30]],
  ['clean', 'Tự lực', 'màn không gợi ý', [1, 10, 50]],
  ['classic', 'Cổ điển', 'chiến thắng', [1, 5, 25]],
  ['zen', 'An nhiên', 'ván Zen', [1, 10]],
  ['blitz', 'Tia chớp', 'điểm Blitz', [500, 1500, 3000]],
  ['level', 'Hành trình', 'cấp', [10, 30, 50, 100]],
].flatMap(([key, name, unit, goals]) => goals.map((goal) => ({ key, name, unit, goal })))
