import test from 'node:test'
import assert from 'node:assert/strict'
import {gridIndex} from '../src/components/lens.js'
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
