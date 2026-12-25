export const worlds = [
  { id: 'sky', title: 'Vương quốc Mây', faces: [0, 1, 2, 3, 4, 5, 6, 7] },
  { id: 'forest', title: 'Rừng Phép Thuật', faces: [12, 13, 14, 15, 16, 10, 11, 17, 5, 6, 7, 3] },
  { id: 'reef', title: 'Rạn Ngọc', faces: [18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 3, 28, 2, 5, 6, 16] },
  { id: 'town', title: 'Đêm Hội An', faces: [29, 28, 3, 17, 1, 2, 32, 6, 5, 7, 9, 10, 12, 15, 16, 19, 20, 22, 23, 33] },
  { id: 'moon', title: 'Cung Trăng', faces: [30, 31, 32, 33, 34, 35, 12, 5, 4, 23, 11, 2, 14, 16, 15, 18, 19, 21, 24, 25, 0, 1, 3, 6, 7, 10, 17, 27] },
  ...[
    ['dune','Sa Mạc Cổ Đại',9,'sky','Cát phủ','sand'],
    ['brass','Thành Phố Máy Móc',34,'town','Băng chuyền','belt'],
    ['sweet','Vương Quốc Kẹo',14,'forest','Kẹo hai lớp','candy'],
    ['ember','Núi Lửa Huyền Bí',33,'moon','Dung nham','lava'],
    ['nova','Thiên Hà Vĩnh Cửu',31,'reef','Cổng sao','portal'],
  ].map(([id,title,hero,art,rule,mechanic],i) => ({
    id,title,hero,art,rule,mechanic,faces:Array.from({length:36},(_,n)=>(n*7+i*5+hero)%36)
  })),
]

export const bosses = [
  ['Đại Bàng Phong Vân',35,'Đảo gió'],['Cổ Thụ Ngàn Năm',10,'Dây leo'],
  ['Bạch Tuộc Đại Dương',18,'Bọt sóng'],['Hồ Ly Đèn Lồng',12,'Màn đêm'],
  ['Nguyệt Long',32,'Bão tuyết'],['Sư Tử Cát',0,'Bão cát'],['Cú Đồng',34,'Đảo gió'],
  ['Gấu Mật',7,'Kẹo dẻo'],['Phượng Hoàng Lửa',33,'Lửa tràn'],['Kỳ Lân Tinh Tú',31,'Bão sao']
]

export const names = [
  'Sư tử', 'Heo', 'Chim xanh', 'Ếch', 'Dê phi công', 'Bướm',
  'Ong', 'Gấu', 'Gấu trúc đỏ', 'Cừu', 'Nấm', 'Nai',
  'Cáo', 'Gấu mèo', 'Sâu xanh', 'Gấu trúc', 'Bọ rùa', 'Chó',
  'Bạch tuộc', 'Cua', 'Cá hề', 'Cá voi', 'Rùa', 'Sao biển',
  'Cá ngựa', 'Cá đuối', 'Hải cẩu', 'Cá nóc', 'Vịt', 'Mèo',
  'Thỏ trăng', 'Kỳ lân', 'Rồng', 'Phượng hoàng', 'Cú', 'Đại bàng',
]

// Rows, columns, exact number of faces, seconds, hints, shuffles, difficulty,
// title, gravity cycle (suffix = pairs per direction), modifiers.
export const levels = [
  [4, 6, 4, 100, 5, 3, 1, 'Cất cánh', 'S'],
  [4, 6, 5, 90, 5, 3, 1, 'Đôi cánh nhỏ', 'S'],
  [4, 6, 6, 80, 4, 3, 2, 'Khúc quanh', 'S'],
  [4, 8, 6, 110, 4, 3, 2, 'Cầu vồng', 'S'],
  [4, 8, 7, 90, 3, 2, 3, 'Gió lượn', 'S'],
  [6, 6, 6, 130, 4, 3, 2, 'Trạm tiếp sức', 'S'],
  [6, 6, 7, 110, 3, 2, 2, 'Lối ngoài mây', 'S'],
  [6, 8, 7, 150, 3, 2, 3, 'Đảo nổi', 'S'],
  [6, 8, 8, 130, 3, 2, 3, 'Cánh quạt', 'S'],
  [6, 8, 8, 105, 2, 2, 4, 'Cổng tầng mây', 'S'],
  [6, 8, 8, 165, 4, 3, 2, 'Suối đổ', 'D'],
  [6, 8, 8, 150, 4, 3, 3, 'Lối mòn', 'L'],
  [6, 8, 9, 155, 4, 3, 3, 'Chồi non', 'S', { vine: 2 }],
  [6, 8, 9, 150, 3, 2, 4, 'Rễ cây', 'D', { vine: 2 }],
  [6, 8, 10, 135, 3, 2, 5, 'Bụi gai', 'D', { vine: 4 }],
  [6, 8, 9, 155, 4, 3, 3, 'Gió đông', 'R'],
  [6, 10, 10, 185, 3, 2, 4, 'Rừng thì thầm', 'L', { vine: 4 }],
  [6, 10, 11, 180, 3, 2, 4, 'Hai tán lá', 'D', { vine: 6 }],
  [6, 10, 12, 175, 3, 2, 5, 'Lùm cây', 'R', { vine: 6 }],
  [6, 10, 12, 160, 2, 2, 6, 'Cổ thụ', 'D', { vine: 8 }],
  [6, 10, 12, 200, 4, 3, 4, 'Làn nước ấm', 'U'],
  [6, 10, 12, 190, 4, 3, 4, 'Bọt biển', 'S', { bubble: 4 }],
  [6, 10, 13, 190, 3, 3, 5, 'Rừng san hô', 'U', { bubble: 4 }],
  [6, 10, 13, 180, 3, 2, 5, 'Đồng hồ ngọc', 'U', { clock: 2 }],
  [6, 10, 14, 165, 3, 2, 6, 'Vịnh cá heo', 'U', { bubble: 6, clock: 2 }],
  [6, 10, 12, 195, 4, 3, 4, 'Thủy triều', 'UD6'],
  [8, 10, 14, 250, 3, 3, 5, 'Sóng bạc', 'UD5', { bubble: 4 }],
  [8, 10, 15, 240, 3, 2, 6, 'Dòng hải lưu', 'LR5', { bubble: 6 }],
  [8, 10, 16, 230, 3, 2, 6, 'Xoáy nước', 'UR4', { bubble: 8, clock: 2 }],
  [8, 10, 16, 215, 2, 2, 7, 'Vương miện biển', 'URDL5', { bubble: 8, clock: 4 }],
  [8, 10, 16, 260, 4, 3, 5, 'Bến thuyền', 'C'],
  [8, 10, 16, 250, 4, 3, 5, 'Phố đôi', 'O'],
  [8, 10, 17, 255, 4, 3, 6, 'Lên đèn', 'S', { lantern: 4 }],
  [8, 10, 18, 245, 3, 2, 6, 'Dòng Hoài', 'C', { lantern: 4 }],
  [8, 10, 18, 225, 3, 2, 7, 'Chợ đêm', 'O', { lantern: 6 }],
  [8, 10, 16, 255, 4, 3, 5, 'Nhịp chèo', 'C', { combo: 3 }],
  [8, 12, 18, 300, 3, 3, 6, 'Phố lụa', 'C', { lantern: 6, combo: 3 }],
  [8, 12, 19, 290, 3, 2, 7, 'Hội hoa đăng', 'O', { lantern: 8, combo: 4 }],
  [8, 12, 20, 280, 3, 2, 7, 'Cầu trăng', 'CO6', { lantern: 6, combo: 4 }],
  [8, 12, 20, 265, 2, 2, 8, 'Đêm rằm', 'CO4', { lantern: 10, combo: 5 }],
  [8, 12, 20, 315, 4, 3, 6, 'Sương giá', 'S', { ice: 4 }],
  [8, 12, 20, 300, 4, 3, 6, 'Tuyết rơi', 'D', { ice: 6 }],
  [8, 12, 21, 300, 3, 3, 7, 'Băng sâu', 'U', { ice: 4, frost: 2 }],
  [8, 12, 22, 290, 3, 2, 7, 'Thác sao', 'UD6', { ice: 6 }],
  [8, 12, 22, 270, 3, 2, 8, 'Quỹ đạo', 'URDL6', { ice: 4, frost: 4 }],
  [8, 12, 20, 305, 4, 3, 6, 'Trăng non', 'C', { ice: 4 }],
  [10, 12, 22, 365, 3, 3, 7, 'Vườn sao', 'O', { ice: 6, vine: 4 }],
  [10, 12, 24, 350, 3, 2, 8, 'Tinh vân', 'CO6', { ice: 6, bubble: 6 }],
  [10, 14, 26, 405, 3, 2, 9, 'Ngân hà', 'URDL7', { ice: 8, bubble: 8 }],
  [10, 14, 28, 420, 3, 2, 10, 'Đỉnh thiên hà', 'D', { ice: 4, frost: 4, vine: 4, bubble: 6, phases: [[24, 'CO6'], [48, 'URDL4']] }],
  ...worlds.slice(5).flatMap(({rule},w) => Array.from({length:10},(_,i) => {
    const rows = i < 6 ? 8 : 10
    const cols = i < 3 ? 10 : i < 9 ? 12 : 14
    const pairs = rows * cols / 2
    const cycles = ['S','D','R','UD5','CO6','L','LD4','C','URDL5','URDL4']
    const title = i === 9 ? bosses[w+5][0] : rule+' · '+['Khởi hành','Lối nhỏ','Bí mật','Giao lộ','Thử sức','Trạm nghỉ','Rượt đuổi','Bứt phá','Cửa ngõ'][i]
    return [rows,cols,16+w+i,Math.ceil(pairs*(6.95-i*.14-w*.11)),i<5?3:2,2,
      Math.min(10,6+Math.floor(i/3)+Math.floor(w/3)),title,cycles[i],{
        bubble: i%3===2 ? 2 : 0, clock: i===5 || i===9 ? 4 : 0,
        ice: i>=3 ? 2 : 0, vine: i>=7 ? 2 : 0,
      }]
  })),
].map(([rows, cols, types, seconds, hints, shuffles, difficulty, title, cycle, rules = {}], index) => ({
  id: index + 1, world: Math.floor(index / 10), rows, cols, types,
  seconds:index<50 ? Math.ceil(seconds*[1,1.04,1.04,1.07,1.08][Math.floor(index/10)]) : seconds, hints,
  shuffles, difficulty, title, cycle, ...rules,
  boss: (index+1)%10===0 ? bosses[Math.floor(index/10)] : null,
  mechanic: worlds[Math.floor(index/10)].mechanic, pairs: rows * cols / 2,
}))

export const directions = {
  S: 'Đứng yên', U: '↑ Lên', D: '↓ Xuống', L: '← Trái', R: '→ Phải', C: '→← Vào giữa', O: '←→ Ra biên',
}

// Reflect the presentation across the diagonal on narrow portrait screens.
// Logical indices, solution proofs and match order stay the same.
export const verticalDirections = {
  S: 'Đứng yên', U: '← Trái', D: '→ Phải', L: '↑ Lên', R: '↓ Xuống', C: '↓↑ Vào giữa', O: '↑↓ Ra biên',
}

export function gravity(level, matched) {
  let start = 0, cycle = level.cycle, until = Infinity
  for (const [at, next] of level.phases ?? []) {
    if (matched < at) { until = at - matched; break }
    start = at
    cycle = next
  }
  const [letters, interval] = cycle.match(/[A-Z]+|\d+/g)
  if (!interval) return { direction: letters, until }
  const n = Number(interval)
  return {
    direction: letters[Math.floor((matched - start) / n) % letters.length],
    until: Math.min(until, n - (matched - start) % n),
  }
}
