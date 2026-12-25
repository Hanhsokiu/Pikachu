import test from 'node:test'
import assert from 'node:assert/strict'
import {gridIndex} from '../src/components/lens.js'
import {matchPath} from '../src/components/matchPath.js'
import {newRound,selectTile} from '../src/utils/rounds.js'
import {getConnectionPath,hasAvailableMoves} from '../src/utils/pikachuEngine.js'

test('Touch coordinates map to exactly one tile even on a fractional 14×14 grid',()=>{
  for(const width of [298.25,340.75,521.5]){
    const rect={left:5.125,top:101.25,width,height:width}
    for(let row=0;row<14;row++)for(let col=0;col<14;col++){
      for(const part of [.01,.5,.99]){
        assert.equal(gridIndex(rect,14,14,rect.left+(col+part)*width/14,rect.top+(row+part)*width/14),row*14+col)
      }
    }
    assert.equal(gridIndex(rect,14,14,rect.left-1,rect.top),-1)
    assert.equal(gridIndex(rect,14,14,rect.left+width,rect.top),-1)
  }
})

test('Consecutive neighboring taps work in both directions on all four board edges',()=>{
  for(const mode of ['overload','evolve',0,4,'duel','zen']){
    const g=newRound(mode,131,1000)
    const n=g.side-2
    for(const [r,c,dr,dc] of [[1,1,0,1],[1,n,1,0],[n,n,0,-1],[n,1,-1,0]]){
      g.matrix[r+dr][c+dc]=g.matrix[r][c]
      for(const [a,b] of [[[r,c],[r+dr,c+dc]],[[r+dr,c+dc],[r,c]]]){
        const pick=selectTile(g,...a,1100).game
        const pair=selectTile(pick,...b,1116)
        assert.equal(pair.game.matched,1)
        assert.equal(pair.game.remaining,n*n-2)
        assert.equal(pair.effect.path.length,2)
      }
    }
  }
})

test('Fast move detection still finds a route round the rim and rejects mismatches',()=>{
  const m=[[0,0,0,0,0],[0,1,2,1,0],[0,3,4,5,0],[0,0,0,0,0]]
  assert.equal(hasAvailableMoves(m,4,5),true)
  assert.equal(getConnectionPath(m,4,5,{r:1,c:1},{r:1,c:3}).length,4)
  m[1][3]=6
  assert.equal(hasAvailableMoves(m,4,5),false)
})

test('Compact effects follow the outside gutter in order and transpose with Adventure',()=>{
  const path=[{r:1,c:4},{r:0,c:4},{r:0,c:1},{r:1,c:1}]
  for(const vertical of [false,true]){
    const {segments,ends}=matchPath(path,vertical?4:2,vertical?2:4,vertical)
    assert.deepEqual(ends,vertical
      ? [{left:'25%',top:'87.5%'},{left:'25%',top:'12.5%'}]
      : [{left:'87.5%',top:'25%'},{left:'12.5%',top:'25%'}])
    assert.deepEqual(segments.map(s=>s.style.transformOrigin),vertical
      ? ['right','bottom','left'] : ['bottom','right','top'])
    assert.equal(segments[1].style[vertical?'left':'top'],'-8.5%')
    let time=0
    for(const {style} of segments){
      assert.ok(Math.abs(parseFloat(style.animationDelay)-time)<.001)
      time+=parseFloat(style.animationDuration)
    }
    assert.ok(time>0 && time<=100)
  }
})

test('The longest multi-turn connection finishes drawing before the tiles disappear',()=>{
  const {segments}=matchPath([{r:14,c:1},{r:14,c:15},{r:1,c:15},{r:1,c:14}],14,14)
  const last=segments.at(-1).style
  assert.equal(last.transformOrigin,'right')
  assert.ok(Math.abs(parseFloat(last.animationDelay)+parseFloat(last.animationDuration)-100)<.001)
})
