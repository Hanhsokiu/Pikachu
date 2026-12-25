import { useEffect, useState } from 'react'
import { fetchAchievements, getLocalAchievements, ALL_ACHIEVEMENTS } from '../utils/supabaseClient'
import { usePlayer } from '../player/usePlayer'
import { milestones } from '../player/model'
import { Art, Glyph } from './Ui'

export function Collection({ account }) {
  const id = account?.id
  const [unlocked, setUnlocked] = useState(() => getLocalAchievements(id))
  const {p:{progress},info:{stats}} = usePlayer()
  const levels = Object.values(progress)
  const stars = levels.reduce((sum, level) => sum + level.stars, 0)
  useEffect(() => {
    if (!id) return
    let active = true
    fetchAchievements(id).then(list => { if (active) setUnlocked(list) })
    return () => { active = false }
  }, [id])
  return <section className="collection">
    <div className="collection-stats"><Art id={0}/><div>Hành trình Vượt ải
      <progress value={levels.length} max="100" aria-label="Tiến độ vượt ải" /></div>
      <span>{levels.length}/100 màn<br/><Glyph name="star" /> {stars}/300</span>
    </div>
    <h3>Huy hiệu {account ? 'tài khoản' : 'khách'} · {unlocked.length+milestones.filter(m=>stats[m.key]>=m.goal).length}/{ALL_ACHIEVEMENTS.length+milestones.length}</h3>
    <div className="achievement-list">
      {ALL_ACHIEVEMENTS.map((ach, i) => {
        const done = unlocked.includes(ach.id)
        return <div key={ach.id} className={'achievement-item ' + (done ? 'unlocked' : '')}>
          <Art id={[3,2,4,8,7][i]} />
          <div><strong>{ach.name}</strong><p>{ach.desc}</p></div>
          <span aria-label={done ? 'Đã mở' : 'Chưa mở'}><Glyph name={done ? 'star' : 'lock'} /></span>
        </div>
      })}
      {milestones.map(({key,name,unit,goal},i)=><div className={'achievement-item '+(stats[key]>=goal?'unlocked':'')} key={key+goal}>
        <Art id={i%6}/><div><strong>{name} · {goal}</strong><p>{Math.min(stats[key],goal)}/{goal} {unit}</p></div>
        <Glyph name={stats[key]>=goal?'star':'lock'}/>
      </div>)}
    </div>
  </section>
}
