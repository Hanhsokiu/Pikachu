import { Face } from '../adventure/Parts'
import { decks } from '../player/themes'

export default function TileFace({deck,value}) {
  const {tiles,art}=decks[deck] || decks[0]
  const index=tiles[value-1]
  if (!art) return <Face face={index}/>
  return <span aria-hidden="true" className="adv-face themed-face"
    style={{backgroundImage:'url(/shop/'+art+'.webp)',
      backgroundPosition:(index%5)*25+'% '+Math.floor(index/5)*25+'%'}}/>
}
