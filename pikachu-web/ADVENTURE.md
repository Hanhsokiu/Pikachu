# Vượt ải

Từ thư mục `pikachu-web`, chạy `npm run dev`, mở địa chỉ Vite hiển thị và chọn **Vượt ải · Adventure**. Dự án dùng lại React, Vite và bộ âm thanh hiện có. Đã kiểm tra với Node 24.

## Cấu trúc

- `src/adventure/levels.js` chứa thông số và thứ tự 100 màn. Mỗi thế giới có 10 màn. `faces` ánh xạ chỉ số hình trong bàn sang ảnh trong bộ 36 hình.
- `src/adventure/board.js` quản lý ô, khóa, hướng dồn và đảo hình. Tọa độ lưu theo hàng từ trái sang phải, bắt đầu tại 0. Bộ tìm đường dùng chung với Classic có thêm một vành trống. Trên màn hình dọc hẹp, bàn từ 8 cột đổi trục khi hiển thị.
- `src/adventure/game.js` xử lý thao tác, thời gian, điểm và sao. Tất cả mốc thời gian dùng mili giây. Đồng hồ ngừng khi tạm dừng và trong 210 ms hiện đường nối thành công.
- `src/adventure/progress.js` đọc bản lưu cũ. `src/player/usePlayer.js` duy trì dữ liệu riêng của khách và từng tài khoản, lưu ván đang dở và đồng bộ khi máy chủ sẵn sàng. Điểm cao nhất và số sao cao nhất có thể đến từ hai lượt khác nhau. Xem [hướng dẫn thử bản mới](WEB-V2.md).
- `public/adventure` chứa mười cảnh WebP và một bảng hình 6 × 6 được tạo riêng cho chế độ này.

## Chỉnh màn

Mã hướng gồm S đứng yên, U lên, R phải, D xuống, L trái, C vào giữa và O ra biên. Số ở cuối chuỗi là số cặp trước khi đổi hướng. Ví dụ `URDL5` luân phiên bốn hướng sau mỗi năm cặp. `phases` thay chuỗi tại số cặp đã ghép. Khóa chặn hướng dồn. Kiểm tra gỡ khóa tại vị trí cũ trước khi dồn ô.

Sau khi thay đổi kích thước, số loại hình, chướng ngại, hướng dồn hoặc quy tắc di chuyển, chạy theo thứ tự sau.

1. `npm run adventure:generate` tái tạo `src/adventure/boards.json` và `tests/solutions.json` từ seed cố định. Màn 1, 3 và 10 dùng mẫu thủ công. Các màn khác có năm biến thể. Bộ sinh mô phỏng dồn ô với mã định danh ổn định, sau đó gán từng cặp hình vào vị trí gốc. Các màn đầu còn lọc theo số nước đi và thử lại bằng tìm kiếm có giới hạn.
2. `npm test` phát lại lời giải qua cùng bộ xử lý với màn chơi và kiểm tra cả lượt ghép ngoài lời giải. Chỉ dữ liệu bàn được đóng gói vào ứng dụng.
3. `npm run lint` và `npm run build` kiểm tra mã và tạo bản phát hành. Có thể dùng `npm run build -- --configLoader native` khi Windows chặn tiến trình nạp cấu hình của Vite.

Mỗi bàn có ít nhất một lời giải không dùng trợ giúp. Những lựa chọn khác có thể dẫn tới hết nước. Khi đó game tự đảo hình miễn phí, giữ nguyên vị trí trống. Nếu mọi đường đều bị khóa, game mở khóa ở đầu mút của một đường khả dụng. Cơ chế cứu bàn không trừ lượt và không giảm sao.

## Kiểm tra trước khi phát hành

Chơi thử các màn 1, 3, 10, 20, 30, 40, 50, 60, 70, 80, 90 và 100 trên điện thoại thật ở cả hai chiều. Kiểm tra đổi hướng khi đang chọn một ô, ẩn tab, tiếp tục, hết giờ và chơi lại. Đánh giá thời gian thực tế mỗi cặp, số lần cần gợi ý, số lần tự đảo và tỷ lệ qua màn theo nhóm người chơi trước khi chốt độ khó.
