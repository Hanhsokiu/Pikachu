// Keep the numeric keys of the original paid decks so older saves unlock the new artwork.
export const decks = {
  0: { tiles:[0,1,2,3,5,6,7,10,12,15,18,19,21,22,30,4,11,16,23,31,32] },
  18: {
    art:'ocean',
    tiles:[0,1,2,3,4,5,6,7,8,9,10,13,16,17,18,19,20,21,22,23,24],
    labels:'Cá hề|Bạch tuộc|Sao biển|Rùa xanh|Cua đỏ|Cá voi|Vỏ ốc|Chim cánh cụt|Cá ngựa|Cá nóc|Sứa tím|Hải cẩu|Cá đuối|Lươn xanh|Ngọc trai|San hô|Cá mập|Gấu trắng|Cá thiên thần|Cầu gai|Rái cá'
  },
  28: {
    art:'story',
    tiles:[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,16,17,19,20,22,24],
    labels:'Mũ phù thủy|Vương miện|Lọ phép|Kỳ lân|Rồng xanh|Lâu đài|Nấm đỏ|Chìa khóa|Bướm hồng|Sách phép|Ngọc lam|Rương báu|Hoa hồng|Cung thần|Kiếm bạc|Đèn lồng|Đuôi tiên cá|Cầu tiên tri|Trăng vàng|Khiên|Đũa phép'
  },
  40: {
    art:'sweets',
    tiles:[0,1,2,3,4,5,6,7,8,9,10,11,13,14,15,16,17,18,21,22,24],
    labels:'Bánh vòng|Bánh sô cô la|Dâu tây|Kem ốc quế|Bánh sừng bò|Kẹo cầu vồng|Macaron|Bánh kem tím|Thanh sô cô la|Trà sữa|Kẹo dâu|Bánh quế|Kem que|Gậy kẹo|Chanh vàng|Anh đào|Thạch nho|Bánh quy|Bánh xoắn|Bạc hà|Dưa hấu'
  },
  41: {
    art:'pixel',
    tiles:[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,18,19,21,24],
    labels:'Trái tim|Phi thuyền|Người ngoài hành tinh|Đồng vàng|Tay cầm|Sao lửa|Đĩa mềm|Tai nghe|Rô-bốt|Pin|Tia chớp|Sao Thổ|Cần gạt|Kim cương|Ma xanh|Xúc xắc|Ngôi sao|Rương|Kiếm|Cúp vàng|Xương rồng'
  }
}
for (const deck of Object.values(decks)) if(deck.labels) deck.labels=deck.labels.split('|')

export const scenery = {
  sun:['/scenes/home.webp',18],
  dusk:['/shop/dusk.webp',28],
  night:['/adventure/moon.webp',16],
  lantern:['/adventure/town.webp',12],
  lagoon:['/adventure/reef.webp',9],
  macaron:['/adventure/sweet.webp',81],
  galaxy:['/adventure/nova.webp',77],
  woodland:['/adventure/forest.webp',11],
  gears:['/adventure/brass.webp',82]
}
export function sceneStyle(skin, thumbnail=false) {
  const [url,focus]=scenery[skin] || scenery.sun
  const src=thumbnail && scenery[skin] ? '/shop/preview/'+skin+'.webp' : url
  return {'--landscape':'url('+src+')','--focus':focus+'%'}
}
