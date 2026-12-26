# Nối cặp V2 trên trình duyệt

[Trang chơi chính](https://pikachu-improvements.vercel.app/) triển khai từ nhánh `main`. Nhánh `feature/web-v2-mobile` dùng để thử trên Preview. Game chạy trên trình duyệt, chưa có chế độ cài đặt PWA.

Ngày 25/12/2026, dự án Supabase hiện tại đã áp dụng migration V2 và triển khai hàm `rank`. **Không chạy lại migration V2 trên dự án này.** Khi thay đổi luật chơi dùng chung, kiểm tra lại cả bản web và hàm `rank` trước khi phát hành.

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

Bản Preview và bản chính dùng chung Supabase **Pikachu-improvements** (`ukmqajnrdutqdaguqxxu`). Dữ liệu khách vẫn tách theo tên miền và trình duyệt. Sao và điểm cũ trên thiết bị có thể nhập ở Hồ sơ khi mở lại trang chính.

## Quy trình triển khai V2 lần đầu để đối chiếu

1. Kiểm tra `VITE_SUPABASE_URL` là `https://ukmqajnrdutqdaguqxxu.supabase.co` và giữ khóa công khai cùng dự án ở cả hai môi trường. Giữ nguyên tài khoản, Site URL, Google OAuth, bảng `leaderboard` và `user_achievements`. Không chạy lại `supabase_setup.sql`.
2. Đăng nhập Supabase CLI trên máy quản trị. Kiểm tra bản sao lưu và xác nhận bốn tên bảng cùng ba tên hàm V2 chưa tồn tại. Chạy đúng một lần [migration V2](supabase/migrations/202612250001_web_game.sql) trong [SQL Editor](https://supabase.com/dashboard/project/ukmqajnrdutqdaguqxxu/sql/new). Nếu có đối tượng trùng tên, dừng để đối chiếu cấu trúc. Toàn bộ migration dùng chung một giao dịch.
3. Từ thư mục web, triển khai đúng hàm `rank` bằng Supabase CLI 3.2. Hàm dùng chung luật chơi trong `src`. Khóa máy chủ chỉ nằm trong môi trường Edge.

   ```sh
   npx supabase@3.2.0 functions deploy rank --remote=ukmqajnrdutqdaguqxxu --use-api
   ```

4. Nếu thử OAuth ở bản Preview, cho phép chính xác URL Preview có dấu gạch cuối trong Redirect URLs. Giữ Site URL là `https://pikachu-improvements.vercel.app/`. Không cấp quyền cho toàn bộ tên miền Vercel.
5. Kiểm tra đồng bộ giữa hai thiết bị, phòng đấu bằng hai tài khoản, điểm xác thực và đăng xuất. Dữ liệu V2 thử nghiệm cũng được lưu trên dự án thật. Mở **Xếp hạng → Điểm cũ** để xem tối đa 100 kỷ lục mỗi bảng cũ, tách khỏi kết quả V2 đã xác thực. Nếu phải quay về giao diện cũ, dùng bản triển khai Vercel trước đó và giữ dữ liệu V2.

## Thiết kế và giới hạn

### Nhân vật và điều khiển cảm ứng

- Nhân vật dùng vân lông và vải tạo tại chỗ. Màn kết quả tính thời gian từ khung hình 3D đầu tiên để không bỏ qua động tác lấy đà khi tải lần đầu. Sau 1,6 giây, nhân vật hạ tay, mở mắt và trở về dáng đứng trong tủ đồ. Cúp tan thành các đốm sáng khi hạ xuống. Người chơi có thể chơi tiếp ngay.
- Khi thiết bị đủ nhanh, nhân vật thở, chớp mắt và vẫy đuôi nhẹ sau động tác chính. Máy yếu dừng ở dáng đứng mặc định. Tùy chọn giảm chuyển động hiển thị ngay dáng đứng đó. Chế độ đồ họa thấp dùng hình minh họa ở màn kết quả và bảng điểm.
- Màn kết quả dùng một cảnh 3D chung cho cả hai người khi đấu đôi. Bục Top 3 dựng một khung hình tĩnh. Chạm vào nhân vật hoặc tên để xem đồ, xoay và phóng to. Bảng điểm cũ thiếu thông tin trang phục hiện dấu hỏi. Khi đang chơi và đếm ngược, game không khởi tạo cảnh 3D.
- Điểm Overload, Tiến hóa và Blitz được so với lịch sử cá nhân cùng chế độ trước khi lưu. Kỷ lục cần điểm dương và cao hơn mọi lần trước. Hòa, mất kết nối và bỏ cuộc dùng cử chỉ trung tính. Khung Quán quân mùa đang trang bị thêm ánh sáng vàng quanh bục.
- Trên Supabase hiện tại, [migration ngoại hình](supabase/migrations/202612260001_player_cards.sql) đã được áp dụng riêng ngày 26/12/2026. Tránh chạy lại các migration cũ khi lịch sử CLI trống. Hàm `player_cards` đọc tối đa 101 ID, chỉ cho phép xem chính mình, người đã có điểm xác thực hoặc đối thủ chung phòng. Dữ liệu công khai gồm ID, biệt danh, sáu mã ngoại hình và dấu hiệu đang dùng khung mùa. Khi bổ sung trang phục, cập nhật cả danh sách cho phép trong `card_look` bằng migration mới. Thông tin này chỉ dùng để hiển thị, không làm bằng chứng sở hữu hay căn cứ tính điểm.

- Vào **Hồ sơ → Mở tủ đồ** để thử nhân vật và trang phục. Chạm để vẫy tay, kéo để xoay và dùng hai ngón tay để phóng to. Thiết bị thiếu WebGL có bản xem 2D đơn giản. Ảnh đại diện cũ vẫn được giữ riêng. Mô hình Three.js chỉ tải khi mở phần xem nhân vật, dừng khi ẩn và giải phóng khi đóng.
- Danh mục nằm ở `src/player/wardrobe.js`. Thử đồ chỉ thay bản xem trước. Lúc xác nhận, bộ xử lý hồ sơ kiểm tra lại tổng giá của món chưa sở hữu và số vàng khả dụng. Trang phục và ba bộ lưu sẵn dùng chung hệ thống lưu hồ sơ, không có giá trị tiền thật. Vàng và quyền sở hữu hiện vẫn do trình duyệt tính, không dùng cho giao dịch trả tiền.
- Trên điện thoại, chạm lần lượt hoặc vuốt nhanh giữa hai ô giống nhau liền cạnh. Giữ 200 ms để soi, kéo đến ô rồi thả để chọn. Trong Overload, hiệu ứng trên thiết bị cấu hình thấp được giảm và mỗi hàng chỉ cập nhật khi các ô, vùng chọn hoặc trạng thái báo lỗi trong hàng thay đổi.

### Tài khoản và thi đấu

- Nhiệm vụ có 8 mục mỗi ngày (một mục luân phiên theo thứ trong tuần), 9 mục mỗi tuần và 8 hành trình dài hạn với 4 mốc mỗi hành trình. Mốc tuần tính từ 0 giờ thứ Hai theo giờ Việt Nam. Ngày và tuần đều có rương riêng khi đạt 5 mục bất kỳ. Điểm danh không tính vào rương. Nhiệm vụ sinh tồn cần nối ít nhất 10 cặp cùng ván. Các trận PvP bỏ cuộc và mất kết nối không tính vào nhiệm vụ thắng PvP.
- Nút nhận tất cả chỉ nhận các phần thưởng đã đủ điều kiện trong thẻ hiện tại. Mã thưởng ngày cũ vẫn giữ nguyên. Các mốc dài hạn tính cả lịch sử đã lưu, mỗi mốc nhận một lần. Giống các nhiệm vụ trước đây, việc tính xu diễn ra trên máy người chơi và đồng bộ qua hồ sơ hiện có.

- [Tên người chơi duy nhất](supabase/migrations/202612250004_unique_player_names.sql) được quản lý trong bảng riêng theo ID tài khoản. Đăng ký kiểm tra tên trước khi gửi email. Máy chủ giữ tên khi tài khoản đăng nhập lần đầu hoặc gửi điểm đã xác thực. Nếu hai tài khoản cùng xin một tên, chỉ một tài khoản giữ được tên đó. Khi khởi tạo, tài khoản bị trùng nhận hậu tố tạm và có thể đổi miễn phí. Ưu tiên giữ tên cho tài khoản có điểm xác thực, sau đó đến tài khoản tạo trước. Tên cũ có thể được người khác sử dụng sau khi đổi.

- Đổi tên công khai tại **Hồ sơ → Quản lý tài khoản → Đổi tên**. Tên dài tối đa 20 ký tự. Hàm `rank` lấy biệt danh đã lưu trong tài khoản. [Migration tên người chơi](supabase/migrations/202612250003_player_names.sql) đã áp dụng ngày 25/12/2026. Bảng trực tuyến hiển thị tên mới cho cả kỷ lục cũ đã xác thực, vẫn tính hạng theo tài khoản. Bảng trên máy và kho Điểm cũ giữ nguyên. Người chơi chưa đặt biệt danh có tên tạm, không tự công khai email hay tên thật từ Google.

- Mục **Hướng dẫn** có ba ví dụ đường nối tương tác, hình minh họa theo từng luật và thẻ Chơi nhanh cho Zen, Blitz, Thử thách ngày và Solo Online.

- Hồ sơ lưu theo tài khoản hoặc khách. Khi có mạng, so sánh revision rồi hợp nhất kỷ lục từng màn, lịch sử theo ID, quà theo ngày và vật phẩm. Bản lưu ván mới nhất được ưu tiên. Ngoại hình và vàng dùng dữ liệu cá nhân có thể thay đổi trên thiết bị. Không dùng làm tiền thật. Dữ liệu một hồ sơ có giới hạn 4 MB trên máy chủ và cần thêm cơ chế lưu trữ lịch sử dài hạn trước khi đạt mốc này.
- Điểm trực tuyến nằm riêng. Hàm rank kiểm tra tài khoản, phiếu ván, luật, thời gian và phát lại các thao tác. Điểm khai báo từ trình duyệt không được dùng. Không có phòng chống bot toàn diện. Phiếu hết hạn sau một ngày. Giới hạn xác thực là 2.500 thao tác và một giờ chơi. Nên lên lịch dọn phiếu hết hạn chưa có điểm nếu lượng người chơi tăng.
- Solo Online dùng [migration phòng đấu](supabase/migrations/202612250002_duels.sql) và hàm `rank` cập nhật cùng ngày 25/12/2026. Đã áp dụng trên dự án chính. Các phòng mới dùng bảng `duels` có Realtime, chỉ thành viên đọc được. Máy khách kiểm tra lại sau mỗi 2,4 giây nếu trận còn diễn ra.
- Trận đầu chờ 5 giây, tái đấu chờ 3 giây. Máy chủ tính thứ tự theo thời điểm nhận kết quả hợp lệ, hòa khi cách nhau dưới 300 ms. Độ trễ mạng có thể ảnh hưởng kết quả. Sau 120 giây có thêm tối đa 5 giây nhận thao tác để xác thực số cặp, thiếu bản ghi tính 0 cặp. Chỉ ván hoàn thành đủ 32 cặp hợp lệ mới vào bảng tốc độ.
- Bỏ cuộc hoặc ngắt kết nối quá 15 giây bị xử thua. Nếu cả hai cùng mất kết nối quá hạn, lần kiểm tra tiếp theo xử hòa. Tải lại trang chưa khôi phục phòng. Hai bên có 60 giây để đồng ý tái đấu. Trận bỏ cuộc, ngắt kết nối hoặc người chơi chưa ghép được cặp nào sẽ không nhận thưởng.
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

Bộ thử SQL dùng PGlite và tài khoản giả. Bộ mô phỏng chạy 5 kiểu chọn nước trên 488 bàn. Thời gian suy nghĩ là giả định. Cần đo thêm FPS, độ trễ chạm, bộ nhớ, âm thanh và đổi chiều trên thiết bị iOS và Android thật.
