import { useState } from 'react'
import { Panel, Art, Glyph } from './Ui'
import { Face, Stars } from '../adventure/Parts'
import './guide.css'

const guides = [
  ['Vượt ải', [
    ['map','100 màn, 10 thế giới', 'Ghép hết các cặp trước khi hết giờ để mở màn sau. Đúng +100 điểm, sai −25. Mỗi giây còn lại thưởng 5 điểm.'],
    ['stars','Cách lấy 3 sao', 'Qua màn được 1 sao. Còn ít nhất 20% thời gian được 2 sao. Đạt mốc thời gian ghi đầu màn và không dùng gợi ý để nhận 3 sao.'],
    ['lock','Dây leo và băng', 'Ghép ngay cạnh ô bị khóa để gỡ một lớp. Ô khóa đứng yên khi các ô khác dồn theo mũi tên. Số cạnh mũi tên đếm các cặp trước khi đổi hướng.'],
    ['bubble','Bong bóng và đồng hồ', 'Chạm vỡ bong bóng rồi chọn hình bên trong. Ghép ô +5 để thêm tối đa 5 giây, không vượt quá thời gian đầu màn.'],
    ['lamp','Đèn lồng và chuỗi', 'Cứ 3 cặp mở 2 đèn. Trong thử thách chuỗi, ghép cách nhau tối đa 4 giây để lấy thưởng 200 điểm một lần. Ghép sai hoặc dùng trợ giúp sẽ ngắt chuỗi.'],
    ['lens','Kính phóng to', 'Giữ ngón tay trên bàn rồi trượt để xem ô lớn. Thả tay để chọn. Có thể tắt kính trong Cài đặt.'],
    ['assist','Trợ sức', 'Sau khi hết giờ, chọn Trợ sức để tăng 50% thời gian, tối đa một sao. Ván trợ sức hoặc khôi phục chỉ lưu tiến trình.'],
    ['save','Lưu tiến độ', 'Ván đang chơi được lưu tự động. Mở Hồ sơ để xem trạng thái đồng bộ tài khoản.'],
  ]],
  ['Cổ điển', [
    ['pair','Dọn sạch bàn', 'Tìm hết các cặp trước khi đồng hồ về 0. Ghép đúng được 10 điểm, ghép sai trừ 5 điểm, tối thiểu 0.'],
    ['shuffle','Đảo ô', 'Chạm Đảo ô để đổi vị trí các hình. Khi hết nước đi, bàn tự đảo miễn phí.'],
    ['grid','Năm cấp độ', 'Từ Thư giãn đến Chuyên gia lần lượt có 18, 32, 50, 72 và 98 cặp. Thời gian và số lượt đảo giảm dần.'],
    ['rank','Tên trên bảng điểm', 'Đăng nhập để tự lưu ván hợp lệ theo tên người chơi. Đổi tên ở Hồ sơ → Quản lý tài khoản. Nút Lưu điểm trên máy chỉ dùng cho bảng cục bộ.'],
  ]],
  ['Overload', [
    ['dial','Giữ áp lực trên 0%', 'Ghép cặp hồi 3%, đường dài hơn 4 bước hồi 5%, chuỗi hồi 8%. Ghép sai mất 3%. Để bàn nghỉ quá lâu sẽ bị trừ áp lực.'],
    ['combo','Combo', 'Ghép cách nhau tối đa 3 giây để nối chuỗi. Mỗi cặp được 10 điểm, đường dài được 20 điểm. Hệ số nhân tối đa ×5.'],
    ['wave','Đợt mới', 'Trống ít nhất 24 ô thì đồng hồ đợt mới chạy. Mỗi đợt thêm 2, 3 hoặc 4 cặp, chu kỳ từ 16 đến 8 giây.'],
    ['energy','Năng lượng', 'Ghép hình có tia chớp xanh để hồi 15% áp lực, cộng 30 điểm và xóa nhiễm cam.'],
    ['special','Băng và bom', 'Bông tuyết giữ áp lực trong 5 giây. Bom dọn vùng 3 × 3 và cộng 5 điểm mỗi ô phụ.'],
    ['danger','Ô nhiễm', 'Ghép ô cam sớm để tránh lây lan. Ô tím làm áp lực tụt nhanh. Ghép ô tím bị trừ 15 điểm từ phần thưởng và mất 15% áp lực khi không đóng băng.'],
    ['power','Tiến hóa', 'Mỗi phút, đồng hồ dừng để bạn chọn một trong ba nâng cấp. Các nâng cấp cùng loại có thể cộng dồn.'],
  ]],
  ['Chơi nhanh', [
    ['zen','Zen', 'Chơi không giới hạn thời gian, không trừ điểm. Có thể đảo ô tùy ý và tiếp tục ván đã lưu.'],
    ['blitz','Blitz', 'Bắt đầu với 60 giây. Cứ 5 cặp liên tiếp được thêm 2 giây, tối đa 90 giây. Trong 7 giây Fever, điểm ghép được nhân đôi.'],
    ['daily','Thử thách ngày', 'Cùng một bàn 32 cặp, 120 giây, không đảo tay. Bàn mới mở lúc 0 giờ Việt Nam.'],
    ['duel','Solo online', 'Đăng nhập rồi tạo phòng, nhập mã hoặc ghép ngẫu nhiên. Dọn hết 32 cặp trước để thắng. Hết 120 giây, ai ghép được nhiều cặp hợp lệ hơn sẽ thắng.'],
    ['again','Tái đấu', 'Về đích cách nhau dưới 0,3 giây thì hòa. Cả hai chọn tái đấu trong 60 giây để vào bàn mới. Bỏ cuộc hoặc mất mạng quá 15 giây có thể bị xử thua.'],
  ]],
]

function Tile({face,mark,styleName=''}) {
  return <span className={'demo-tile '+styleName}><Face face={face}/>{mark&&<b>{mark}</b>}</span>
}

const routes=[
  ['Thẳng','M18 45H162',45,45],
  ['1 góc','M18 70H162V20',70,20],
  ['2 góc','M18 64V16H162V64',64,64],
]
function LinkDemo() {
  const [turns,choose]=useState(2)
  const [,path,ay,by]=routes[turns]
  return <div className="guide-link">
    <div className="guide-board" aria-hidden="true">
      <svg viewBox="0 0 180 90"><path key={turns} d={path} pathLength="1"/></svg>
      <span style={{top:ay/90*100+'%'}}><Tile face={4}/></span>
      {turns>0&&<span className="block"><Tile face={11}/></span>}
      <span style={{top:by/90*100+'%'}}><Tile face={4}/></span>
    </div>
    <div className="guide-paths">{routes.map(([title],i)=>
      <button aria-pressed={i===turns} key={title} onClick={()=>choose(i)}>{title}</button>)}</div>
  </div>
}

function Picture({kind}) {
  switch(kind) {
    case 'map': return <><b className="map-dot">1</b><Glyph name="right"/><b className="map-dot">2</b></>
    case 'stars': return <Stars count={3}/>
    case 'lock': return <><Tile face={7} mark="🌿" styleName="leaves"/><Tile face={10} mark="❄2" styleName="ice"/></>
    case 'bubble': return <><Tile face={18} styleName="bubble"/><Tile face={18} mark="+5"/></>
    case 'lamp': return <><Tile face={1} mark="🏮" styleName="lamp"/><Tile face={1} mark="🏮" styleName="lamp"/></>
    case 'lens': return <><Tile face={8}/><span className="demo-lens"><Face face={8}/></span></>
    case 'assist': return <><Glyph name="time"/>+50%</>
    case 'save': return <><Glyph name="crown"/><b>✓</b></>
    case 'pair': return <><Tile face={12}/><Tile face={12}/></>
    case 'shuffle': return <><Tile face={6}/><Glyph name="shuffle"/><Tile face={5}/></>
    case 'grid': return <>{[3,5].map(n=><span className="demo-grid" style={{'--side':n}} key={n}/>)}</>
    case 'rank': return <><Glyph name="crown"/><span className="demo-rank">An<br/>320</span></>
    case 'dial': return <b className="demo-dial">75%</b>
    case 'combo': return <><Glyph name="star"/>×5</>
    case 'wave': return <><Glyph name="time"/>16s</>
    case 'energy': return <><Tile face={6} mark="ϟ" styleName="type-1"/>+15%</>
    case 'special': return <><Tile face={14} mark="❄" styleName="type-3"/><Tile face={3} mark="✹" styleName="type-2"/></>
    case 'danger': return <><Tile face={13} mark="!" styleName="type-5"/><Tile face={13} mark="☠" styleName="type-4"/></>
    case 'power': return <><Art id={0}/><Art id={1}/><Art id={2}/></>
    case 'zen': return <><Tile face={16}/><b>∞</b></>
    case 'blitz': return <><Glyph name="time"/>+2s</>
    case 'daily': return <><Glyph name="time"/>2:00</>
    case 'duel': return <><Tile face={4}/>vs<Tile face={12}/></>
    case 'again': return <><Glyph name="replay"/>3s</>
  }
}

export default function Instructions({ onBack }) {
  const [index, setIndex] = useState(0)
  return <Panel title="Cách chơi" close={onBack} styleName="guide">
    <div className="tabs">{guides.map(([title], i) =>
      <button key={title} aria-pressed={index === i} onClick={() => setIndex(i)}>{title}</button>)}</div>
    <LinkDemo/>
    <p>Chạm lần lượt hai hình giống nhau hoặc vuốt nhanh giữa hai ô giống nhau liền cạnh. Đường nối đi ngang hoặc dọc qua ô trống, rẽ tối đa hai lần và có thể vòng ngoài mép bàn. Chạm lại để bỏ chọn.</p>
    <section key={index}>{guides[index][1].map(([kind,title,text]) =>
      <article key={kind}><div aria-hidden="true" className={'guide-pic pic-'+kind}><Picture kind={kind}/></div>
        <div><h3>{title}</h3><p>{text}</p></div></article>)}</section>
  </Panel>
}
