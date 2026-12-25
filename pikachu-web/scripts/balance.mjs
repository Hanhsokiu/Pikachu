import { levels } from '../src/adventure/levels.js'
import boards from '../src/adventure/boards.json' with { type: 'json' }
import { moves, randomSource, removePair } from '../src/adventure/board.js'
import { rate, reduceGame, start } from '../src/adventure/game.js'

const profiles = [['Mới', 5800], ['Thường', 4200], ['Nhanh', 2600], ['Ít góc', 3600], ['Mở lối', 3900]]
const report = []
for (const [strategy, ms] of profiles) {
  const random = randomSource(741)
  for (let world = 0; world < 10; world++) {
    const stats = {
      strategy,
      world: world + 1,
      plays: 0,
      wins: 0,
      stars: 0,
      rescues: 0,
      seconds: 0,
      opening: 0,
    }
    for (const level of levels.slice(world * 10, world * 10 + 10)) {
      for (const variant of boards[level.id - 1].keys()) {
        let g = start(level, variant), now = 0
        if (process.argv.includes('--assist') && strategy === 'Mới') {
          g = { ...g, assist: true, left: g.left * 1.5 }
        }
        const send = (type, index) => {
          g = reduceGame(g, { type, index, now })
        }
        send('play')
        stats.plays++
        while (g.phase === 'playing') {
          const options = moves(g.cells, level)
          if (!g.matched) stats.opening += options.length
          if (!options.length) throw Error('Board has no valid move: ' + level.id)
          let pair = options[Math.floor(random() * options.length)]
          if (strategy === 'Ít góc') pair = options.sort((a, b) => a.line.length - b.line.length)[0]
          if (strategy === 'Mở lối') {
            pair = options.slice(0, 4).map((m) => ({
              ...m,
              n: moves(removePair(g.cells, level, g.matched, m.a, m.b), level).length,
            })).sort((a, b) => b.n - a.n)[0]
          }
          now += Math.round(
            ms * (.6 + random() * .8) *
              (1 + level.difficulty * .035 + Math.max(0, 4 - options.length) * .045),
          )
          for (const i of [pair.a, pair.b]) {
            const taps = 1 + (g.cells[i].cover || 0) + Number(g.cells[i].special === 'bubble')
            for (let j = 0; j < taps; j++) {
              send('cell', i)
              if (j + 1 < taps) now += 240
            }
          }
          now += 210
          send('tick')
        }
        stats.wins += Number(g.phase === 'won')
        stats.rescues += g.rescues
        stats.stars += rate(g)
        stats.seconds += g.elapsed / 1000
      }
    }
    report.push({
      ...stats,
      winPct: Math.round(stats.wins / stats.plays * 100),
      seconds: Math.round(stats.seconds / stats.plays),
      opening: Math.round(stats.opening / stats.plays),
    })
  }
}
console.log('Runs', report.reduce((n, r) => n + r.plays, 0))
for (const [name] of profiles) {
  console.log(
    name,
    report.filter((r) => r.strategy === name).map((r) => r.winPct).join(' '),
  )
}
if (process.argv.includes('--details')) console.table(report)
