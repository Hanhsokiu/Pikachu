import { useState } from 'react'
import { Panel, Art } from './Ui'
import { Face } from '../adventure/Parts'

const guides = [
  ['Vượt ải', [
    ['100 màn, 10 thế giới', 'Dọn sạch bàn trước khi hết giờ để mở màn sau. Ghép đúng được 100 điểm, sai trừ 25. Mỗi giây còn nguyên thưởng 5 điểm.'],
    ['Sao và trợ giúp', 'Qua màn nhận 1 sao. Còn ít nhất 20% thời gian nhận 2 sao. Không dùng gợi ý và đạt mốc thời gian ghi đầu màn để nhận 3 sao. Hết nước sẽ tự đảo miễn phí.'],
    ['Dây leo và băng', 'Ghép sát cạnh để gỡ một lớp. Ô khóa đứng yên khi các ô khác dồn theo mũi tên. Số bên cạnh cho biết còn bao nhiêu cặp trước khi đổi hướng.'],
    ['Bong bóng và đồng hồ', 'Chạm vỡ bong bóng rồi chọn hình. Mỗi ô +5 cộng tối đa 5 giây, không vượt quá thời gian đầu màn.'],
    ['Đèn lồng và chuỗi', 'Cứ 3 cặp mở 2 đèn. Ở màn có thử thách chuỗi, ghép cách nhau tối đa 4 giây để nhận 200 điểm một lần. Ghép sai hoặc dùng trợ giúp ngắt chuỗi.'],
    ['Kính phóng to', 'Trên điện thoại, giữ ngón tay trên bàn rồi trượt để xem ô lớn. Thả tay để chọn. Tắt trong Cài đặt nếu muốn.'],
    ['Trợ sức', 'Sau khi hết giờ, chọn Trợ sức để tăng 50% thời gian, tối đa một sao. Ván trợ sức hoặc khôi phục chỉ lưu tiến trình.'],
    ['Tiến độ', 'Ván đang chơi được lưu tự động. Mở Hồ sơ để xem trạng thái đồng bộ tài khoản.'],
  ]],
  ['Cổ điển', [
    ['Dọn sạch bàn', 'Tìm hết các cặp trước khi đồng hồ về 0. Ghép đúng được 10 điểm, ghép sai trừ 5 điểm, tối thiểu 0.'],
    ['Đảo ô', 'Dùng nút Đảo ô khi cần đổi vị trí các hình. Hệ thống tự đảo miễn phí khi hết nước đi.'],
    ['Năm cấp độ', 'Từ Thư giãn đến Chuyên gia lần lượt có 18, 32, 50, 72 và 98 cặp. Thời gian và số lượt đảo giảm dần.'],
    ['Lưu kỷ lục', 'Khi đăng nhập, ván đủ điều kiện được gửi để xác thực khi kết thúc. Chọn Lưu điểm trên máy để thêm tên vào bảng cục bộ.'],
  ]],
  ['Overload', [
    ['Giữ áp lực trên 0%', 'Ghép cặp để hồi 3%, đường dài hơn 4 bước hồi 5%, chuỗi hồi 8%. Ghép sai mất 3%. Để bàn nghỉ quá lâu sẽ bị trừ áp lực.'],
    ['Combo', 'Ghép cách nhau tối đa 3 giây để nối chuỗi. Mỗi cặp được 10 điểm, đường dài được 20 điểm. Hệ số nhân tối đa ×5.'],
    ['Đợt mới', 'Khi trống ít nhất 24 ô, đồng hồ đợt mới chạy. Mỗi đợt thêm 2, 3 hoặc 4 cặp với chu kỳ từ 16 đến 8 giây tùy thời gian sống sót.'],
    ['Năng lượng · Băng · Bom', 'Tia chớp hồi 15% và xóa nhiễm cam. Băng giữ áp lực trong 5 giây. Bom dọn vùng 3 × 3 và cộng 5 điểm mỗi ô phụ.'],
    ['Ô nhiễm', 'Ghép ô cam sớm để tránh lây lan. Ô tím làm áp lực tụt nhanh. Ghép trúng ô tím bị trừ 15 điểm từ phần thưởng và mất 15% áp lực khi không đóng băng.'],
  ]],
]

export default function Instructions({ onBack }) {
  const [index, setIndex] = useState(0)
  return <Panel title="Cách chơi" close={onBack} styleName="guide">
    <div className="tabs">{guides.map(([title], i) =>
      <button key={title} aria-pressed={index === i} onClick={() => setIndex(i)}>{title}</button>)}</div>
    <div className="example" aria-hidden="true">
      <span><Face face={4}/></span><i/><span><Face face={4}/></span>
    </div>
    <p>Chọn hai hình giống nhau. Đường nối đi ngang hoặc dọc, qua ô trống và rẽ tối đa hai lần. Có thể vòng ngoài mép bàn. Chạm lại để bỏ chọn.</p>
    <section key={index}><Art id={index}/>{guides[index][1].map(([title, text]) =>
      <article key={title}><h3>{title}</h3><p>{text}</p></article>)}</section>
  </Panel>
}
