import { difficulties } from '../utils/rounds'
import { clock } from '../utils/format'
import { Art, Atmosphere, Disc, Glyph } from './Ui'
import MatchGame from './MatchGame'

export default function ClassicGame({ choose, start, ...controls }) {
  if (!choose) return <MatchGame {...controls} />
  return <main className="difficulty garden">
    <Atmosphere kind="forest" />
    <Disc icon="back" label="Về menu" onClick={controls.onHome}/>
    <h1>Chọn độ khó</h1>
    <section>{difficulties.map((d,i) =>
      <button key={d.category} onClick={() => start(i)} style={{'--i':i}}>
        <Art id={6+Math.min(2,Math.floor(i/2))}/>
        <div><strong>{d.name}</strong>
          <span>{d.size} × {d.size} · {d.size ** 2 / 2} cặp</span>
          <span><Glyph name="time"/>{clock(d.seconds)}<Glyph name="shuffle"/>{d.shuffles}</span>
        </div>
        <span className="start-card"><Glyph name="play"/> Chơi</span>
      </button>)}</section>
  </main>
}

