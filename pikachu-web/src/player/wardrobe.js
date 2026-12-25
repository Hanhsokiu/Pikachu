export const slots = {
  pet:'Nhân vật', hat:'Mũ', shirt:'Áo', pants:'Quần', shoes:'Giày', charm:'Phụ kiện',
}

// Stable IDs double as keys for the meshes. Never store a price or model in a save.
export const wardrobe = [
  ['pet','Miu Nắng',0,'cat','#ffad54','🐱'],
  ['pet','Gấu Mật',1800,'bear','#ae653e','🐻'],
  ['pet','Thỏ Tuyết',2600,'bunny','#ffede0','🐰'],
  ['pet','Trúc Mun',2100,'panda','#fff9e5','🐼'],
  ['pet','Cáo Lá',2350,'fox','#ee6e27','🦊'],
  ['hat','Không mũ',0,'bare','#b9cbd5','∅'],
  ['hat','Lưỡi trai',300,'cap','#1f89e8','🧢'],
  ['hat','Mầm xanh',500,'sprout','#49b85e','🌱'],
  ['hat','Len dâu',750,'beanie','#ea426b','🧶'],
  ['hat','Ảo thuật',1300,'magic','#443b88','🎩'],
  ['hat','Hoàng gia',2500,'crown','#fcb424','👑'],
  ['hat','Bếp trưởng',350,'chef','#fffbf1','🧑‍🍳'],
  ['hat','Nấm rừng',650,'mushroom','#ed3044','🍄'],
  ['hat','Phù thủy',1100,'witch','#372264','🧙'],
  ['hat','Vòng hoa',850,'bloom','#f05894','🌸'],
  ['shirt','Biển ngọc',0,'mint','#18bba6','👕'],
  ['shirt','Thủy thủ',450,'sailor','#244b97','⚓'],
  ['shirt','Sao băng',700,'star','#754cd3','⭐'],
  ['shirt','Áo đấu',950,'sport','#ef4c46','🏀'],
  ['shirt','Lễ phục',1400,'suit','#26324a','🎀'],
  ['shirt','Tạp dề',380,'apron','#eb7549','🥐'],
  ['shirt','Giáp rồng',1200,'armor','#344876','🛡️'],
  ['shirt','Áo choàng',850,'mage','#61389c','🔮'],
  ['shirt','Áo hoa',550,'aloha','#0aa5be','🌺'],
  ['pants','Jeans',0,'jeans','#3863a1','👖'],
  ['pants','Kaki',400,'sand','#dfa050','🩳'],
  ['pants','Sọc tím',750,'stripe','#7542aa','👖'],
  ['pants','Túi hộp',450,'cargo','#5b813e','🎒'],
  ['pants','Váy tầng',700,'skirt','#fc78a3','👗'],
  ['pants','Giáp chân',900,'guard','#28365b','⚔️'],
  ['shoes','Mây trắng',0,'cloud','#f7f6ee','👟'],
  ['shoes','Anh đào',400,'cherry','#ec4358','👟'],
  ['shoes','Nắng vàng',650,'sun','#ffac1f','🥾'],
  ['shoes','Bốt rừng',450,'boots','#804133','🥾'],
  ['shoes','Ba lê',600,'ballet','#ff80b2','🩰'],
  ['shoes','Giày bay',980,'jet','#203558','🚀'],
  ['charm','Không đeo',0,'none','#b9cbd5','∅'],
  ['charm','Kính tròn',500,'glasses','#344262','👓'],
  ['charm','Khăn lụa',650,'scarf','#e62844','🧣'],
  ['charm','Cánh tiên',1700,'wings','#6ddbee','🪽'],
  ['charm','Nơ tai',300,'bow','#e73676','🎀'],
  ['charm','Túi chéo',550,'bag','#bc682c','👜'],
  ['charm','Kính đơn',750,'monocle','#ffb523','🧐'],
  ['charm','Phản lực',1400,'rocket','#5192cb','🚀'],
].map(([slot,name,cost,value,color,icon])=>({id:slot+'-'+value,slot,name,cost,value,color,icon}))

const items = new Map(wardrobe.map(item=>[item.id,item]))
// Collections only suggest clothing. Keep the player's chosen pet and charge per missing piece.
export const outfits = [
  ['Bếp bánh','🥐','chef','apron','sand','cloud','none'],
  ['Pháp sư','🔮','witch','mage','stripe','boots','monocle'],
  ['Vệ binh','🛡️','crown','armor','guard','jet','wings'],
  ['Dã ngoại','🍄','mushroom','mint','cargo','boots','bag'],
  ['Vườn hồng','🌸','bloom','aloha','skirt','ballet','bow'],
  ['Phi hành','🚀','cap','star','guard','jet','rocket'],
].map(([name,icon,hat,shirt,pants,shoes,charm])=>({name,icon,clothes:{hat,shirt,pants,shoes,charm}}))
export const worn = equipped => Object.fromEntries(Object.keys(slots).map(slot=>[slot,equipped[slot]]))
export const piece = (look,slot) => items.get(slot+'-'+look?.[slot])

export function quote(look,owned) {
  const pieces=Object.keys(slots).map(slot=>piece(look,slot))
  if (pieces.some(item=>!item)) return null
  const missing=pieces.filter(item=>!owned.has(item.id))
  return {pieces,missing,total:missing.reduce((sum,item)=>sum+item.cost,0)}
}
