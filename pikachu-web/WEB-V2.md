# Bản web thử nghiệm

Nhánh `feature/web-v2-mobile` dành cho thử nghiệm trên trình duyệt. Giữ nhánh triển khai chính ở `main`. Không đổi tên miền sản xuất sang bản Preview. Không thêm manifest cài đặt hay service worker.

## Chơi thử

- Bấm vương miện để mở hồ sơ, xem lịch sử, điểm danh, đổi trang phục và kiểm tra trạng thái đồng bộ. Bản cũ được giữ ở khách. Tài khoản có thể xác nhận nhập kỷ lục Vượt ải từ khách trong hồ sơ.
- Dùng nút Vượt ải để tiếp tục ván gần nhất. Vào Bản đồ nếu muốn chọn màn khác. Khi hết giờ, có thể chơi lại với thêm 50% thời gian, tối đa 1 sao và không gửi xếp hạng. Ván khôi phục cũng không gửi xếp hạng.
- Giữ trên bàn khoảng 0,2 giây, rê rồi thả để chọn hình trên điện thoại. Tùy chọn kính phóng đại, rung, giảm chuyển động và chất lượng đồ họa nằm trong Cài đặt.
- Chọn Overload bản gốc hoặc Tiến hóa. Bản Tiến hóa dùng 10 × 10 ô và dừng đồng hồ mỗi phút để chọn một nâng cấp. Vào Zen · Blitz · PvP để chơi thư giãn, siêu tốc hoặc đấu đôi.
- Thử thách ngày đổi lúc 0 giờ Việt Nam. Cùng ngày có cùng bàn. Người chơi nhận thưởng tại Nhiệm vụ. Phần thưởng và vật phẩm chỉ dùng trong game, có thể lưu ngoại tuyến.
- Xếp hạng trực tuyến tách theo luật chơi. Một tài khoản có một thành tích tốt nhất trên mỗi bảng. Bấm sao để theo dõi người khác. Bộ lọc bạn bè dùng danh sách theo dõi một chiều. Mùa kéo dài 28 ngày từ thứ Hai 05/01/2026. Khung thưởng mở khi tài khoản đạt top 100 một bảng hợp lệ của mùa liền trước.

## Chạy cục bộ

Từ thư mục `pikachu-web`, dùng Node 24 và chạy lần lượt.

```sh
npm ci
npm run dev -- --configLoader native
```

Dùng cấu hình riêng của môi trường thử. Nếu thử trên thiết bị thật, ưu tiên URL HTTPS của Preview. Dữ liệu khách tách theo tên miền và trình duyệt. Khách có thể chơi khi không có Supabase sau khi game đã tải. Tải lại trang khi mất mạng có thể thất bại.

## Bật dịch vụ cho bản thử

Dùng dự án Supabase thử riêng và đặt hai biến Vercel chỉ ở môi trường Preview của nhánh thử. `VITE_SUPABASE_URL` là URL dự án thử và `VITE_SUPABASE_ANON_KEY` là khóa công khai tương ứng. Nếu không ghi đè, Vite có thể dùng cấu hình cũ trong `.env`. Tránh tạo người dùng thử trên dự án đang hoạt động.

1. Trong dự án mới, tạo bảng thành tựu và chính sách thành tựu theo phần 2 của `supabase_setup.sql`. Bảng xếp hạng cũ không dùng cho v2. Nếu dự án đã có bảng thành tựu, giữ nguyên.
2. Chạy `supabase/migrations/202612250001_web_game.sql` một lần trong SQL Editor của dự án thử. Migration tạo các bảng riêng và các hàm cho phòng đấu, xếp hạng và phần thưởng. Không sửa hoặc xóa điểm cũ.
3. Từ thư mục web có Supabase CLI đã đăng nhập, thay PROJECT_REF_THU bằng mã dự án thử và triển khai hàm. Hàm dùng chung bộ xử lý trong `src`, cần triển khai lại khi thay đổi luật hoặc bộ bàn. Khóa máy chủ chỉ ở môi trường Edge, không đưa vào biến VITE hay Git.

   ```sh
   supabase functions deploy rank --project-ref PROJECT_REF_THU
   ```
4. Bật đăng nhập của dự án thử. Thêm chính xác địa chỉ Preview có dấu gạch cuối vào danh sách URL trả về được phép. Dùng callback của dự án thử trong OAuth. Khi đổi biến Vercel, tạo lại bản Preview.
5. Kiểm tra bằng hai tài khoản thử trên hai trình duyệt. Sau khi qua màn, mở hồ sơ và đợi trạng thái đã đồng bộ, rồi tải trên máy khác. Thử cùng lúc đổi trang phục, mở phòng, nhập mã 8 ký tự, so bàn và đợi kết quả xác thực. Kiểm tra đăng xuất trả về dữ liệu khách. Không thay thế production trước khi đã kiểm tra luồng thật.

## Thiết kế và giới hạn

- Hồ sơ lưu theo tài khoản hoặc khách. Khi có mạng, so sánh revision rồi hợp nhất kỷ lục từng màn, lịch sử theo ID, quà theo ngày và vật phẩm. Bản lưu ván mới nhất được ưu tiên. Ngoại hình và vàng dùng dữ liệu cá nhân có thể thay đổi trên thiết bị. Không dùng làm tiền thật. Dữ liệu một hồ sơ có giới hạn 4 MB trên máy chủ và cần thêm cơ chế lưu trữ lịch sử dài hạn trước khi đạt mốc này.
- Điểm trực tuyến nằm riêng. Hàm rank kiểm tra tài khoản, phiếu ván, luật, thời gian và phát lại các thao tác. Điểm khai báo từ trình duyệt không được dùng. Không có phòng chống bot toàn diện. Phiếu hết hạn sau một ngày. Giới hạn xác thực là 2.500 thao tác và một giờ chơi. Nên lên lịch dọn phiếu hết hạn chưa có điểm nếu lượng người chơi tăng.
- Đấu đôi dùng cùng seed, chờ 5 giây rồi chơi 120 giây. Tiến độ và biểu cảm được hỏi định kỳ khoảng hai giây. Người hoàn thành hợp lệ đến máy chủ trước thắng, nếu không ai hoàn thành thì hòa. Độ trễ mạng có thể ảnh hưởng kết quả. Chưa có chế độ khôi phục phòng sau tải lại.
- Nếu dịch vụ mới chưa triển khai, game vẫn dùng hồ sơ trên máy. Đồng bộ và xác thực báo trạng thái riêng. Việc build Vercel thành công không xác nhận các dịch vụ Supabase đã chạy.

## Kiểm thử

```sh
npm run lint
node --test --test-isolation=none tests/*.test.mjs
npm run balance -- --details
npm run balance -- --assist
npm ci --prefix supabase/tests
npm test --prefix supabase/tests
deno check --no-lock --node-modules-dir=none supabase/functions/rank/index.ts
npm run build -- --configLoader native
```

Bộ thử SQL dùng PGlite và tài khoản giả. Bộ mô phỏng chạy 5 kiểu chọn nước trên 488 bàn. Thời gian suy nghĩ là giả định, không phải tỷ lệ thắng của người chơi thật. Cần đo FPS, độ trễ chạm, bộ nhớ, âm thanh và đổi chiều trên iOS và Android thật trước khi phát hành.
