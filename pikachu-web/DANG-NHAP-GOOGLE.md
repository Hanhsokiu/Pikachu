# Bật đăng nhập Google cho game

Chỉ cần cấu hình một lần cho dự án. Người chơi bấm **Tiếp tục với Google** ở thẻ đăng ký hoặc đăng nhập, chọn tài khoản rồi quay lại game. Google xử lý mật khẩu. Game chỉ dùng thông tin định danh, email và hồ sơ cơ bản.

## Khi bản Vercel chuyển về localhost:3000

1. Mở [Authentication → URL Configuration](https://supabase.com/dashboard/project/ukmqajnrdutqdaguqxxu/auth/url-configuration) trong dự án Supabase của game.
2. Đặt **Site URL** thành `https://pikachu-improvements.vercel.app/` và bấm **Save changes**.
3. Trong **Redirect URLs**, chọn **Add URL** và lưu `https://pikachu-improvements.vercel.app/` nếu chưa có. Giữ các địa chỉ phát triển riêng nếu vẫn dùng. Tránh cho phép toàn bộ `*.vercel.app`.
4. Mở [game trên Vercel](https://pikachu-improvements.vercel.app/) và bắt đầu đăng nhập lại. Nếu dùng email, hãy yêu cầu thư mới và mở trong cùng trình duyệt, thiết bị. Không dùng lại URL chứa mã cũ.

Game gửi địa chỉ trang đang mở cho cả Google, đăng ký email và liên kết đăng nhập. [Supabase dùng Site URL dự phòng](https://supabase.com/docs/guides/auth/redirect-urls) khi địa chỉ yêu cầu không được chấp nhận. Cấu hình này nằm trên Supabase, có hiệu lực độc lập với các lần triển khai Vercel. Giữ nguyên callback của Google ở bước 2.

Để kiểm tra, chạy `npm run check:auth` trong thư mục `pikachu-web`. Lệnh bắt đầu một lượt đăng nhập Google rồi mô phỏng hủy trước khi chọn tài khoản. Lệnh kiểm tra địa chỉ trả về của Supabase, không tạo tài khoản và không gửi email. Vẫn cần đăng nhập thật để xác nhận phiên.

## 1. Tạo dự án và màn hình xác nhận

1. Đăng nhập [Google Cloud](https://console.cloud.google.com/projectcreate) bằng tài khoản quản lý game. Đặt tên dự án, ví dụ **Noi Cap Adventure**, rồi chọn **Create**. Chọn đúng dự án đó ở thanh trên cùng.
2. Mở [Google Auth Platform → Branding](https://console.cloud.google.com/auth/branding). Nếu có nút **Get started**, bấm nút đó.
3. Điền tên game vào **App name** và chọn Gmail hỗ trợ vào **User support email**. Chọn **External** ở mục **Audience** để dùng tài khoản Gmail cá nhân. Điền email liên hệ, đọc điều khoản rồi hoàn tất nếu đồng ý.
4. Mở [Audience](https://console.cloud.google.com/auth/audience). Trong giai đoạn thử nghiệm, thêm Gmail của bạn ở **Test users → Add users**, lưu lại.
5. Mở [Data Access](https://console.cloud.google.com/auth/scopes). Kiểm tra ba quyền `openid`, `…/auth/userinfo.email`, `…/auth/userinfo.profile`. Nếu thiếu, chọn **Add or remove scopes**, thêm quyền còn thiếu và lưu. Không cần quyền đọc thư hay gửi thư Gmail.

Xem [hướng dẫn thiết lập màn hình đồng ý của Google](https://developers.google.com/workspace/guides/configure-oauth-consent).

## 2. Tạo OAuth client

Mở [Clients](https://console.cloud.google.com/auth/clients) → **Create client** → **Web application**. Đặt tên, ví dụ **Noi Cap Web**. Bấm **Add URI** cho từng dòng. Sao chép chính xác các giá trị sau cho bản chạy trên máy này.

| Mục trong Google Cloud | Giá trị |
| --- | --- |
| Authorized JavaScript origins cho Vercel | `https://pikachu-improvements.vercel.app` |
| Authorized JavaScript origins | `http://127.0.0.1:5173` |
| Authorized JavaScript origins nếu dùng localhost | `http://localhost:5173` |
| Authorized redirect URIs | `https://ukmqajnrdutqdaguqxxu.supabase.co/auth/v1/callback` |

Google chuyển về Supabase trước. Supabase mới chuyển về game. Đường dẫn callback bên trên dành cho dự án Supabase đang được game sử dụng.

Chọn **Create**. Lưu **Client ID** và **Client Secret** ở nơi an toàn. Chỉ dán hai giá trị này vào phần quản trị ở bước 3. Không gửi khóa vào chat, đặt trong thư mục dự án, thêm vào biến `VITE_*` hoặc đưa lên Git. Tham khảo [Google OAuth client](https://developers.google.com/workspace/guides/create-credentials) và [tích hợp Google với Supabase](https://supabase.com/docs/guides/auth/social-sign-in/auth-google).

## 3. Kết nối Supabase

1. Mở [Authentication → Sign In / Providers của game](https://supabase.com/dashboard/project/ukmqajnrdutqdaguqxxu/auth/providers). Tìm **Google**, bật **Enable Sign in with Google**.
2. Dán **Client ID** vào **Client IDs** và **Client Secret** vào **Client Secret**. Đối chiếu **Callback URL** với bước 2. Giữ yêu cầu email và các kiểm tra bảo mật mặc định. Bấm **Save**.
3. Mở [URL Configuration](https://supabase.com/dashboard/project/ukmqajnrdutqdaguqxxu/auth/url-configuration) → **Redirect URLs → Add URL**. Thêm từng địa chỉ game cần dùng, có dấu gạch chéo cuối.

   - `https://pikachu-improvements.vercel.app/`
   - `http://127.0.0.1:5173/` nếu chạy trên máy phát triển
   - `http://localhost:5173/` nếu cũng chạy bằng địa chỉ này

4. Với dự án này, giữ **Site URL** là `https://pikachu-improvements.vercel.app/` ngay cả khi thử trên máy cá nhân.

## 4. Kiểm tra bằng Gmail thật

1. Mở [game](https://pikachu-improvements.vercel.app/) và tải lại trang. Chọn **Đăng nhập / Đăng ký → Tiếp tục với Google**. Không cần nhập email hoặc mật khẩu trong game.
2. Chọn Gmail thử nghiệm, đồng ý nếu Google yêu cầu. Kiểm tra tên và email trong game. Tải lại trang để kiểm tra phiên đăng nhập.
3. Trong [Supabase → Users](https://supabase.com/dashboard/project/ukmqajnrdutqdaguqxxu/auth/users), kiểm tra tài khoản. Đăng xuất rồi đăng nhập lại cùng Gmail để kiểm tra tài khoản cũ.

## Xử lý sự cố

| Hiện tượng | Cách kiểm tra |
| --- | --- |
| Nút Google bị mờ | Kiểm tra provider đã bật và lưu đúng dự án. Đóng rồi mở lại cửa sổ đăng nhập. |
| Google báo `redirect_uri_mismatch` | Kiểm tra **Authorized redirect URIs** phải trùng callback Supabase ở bước 2, không có dấu / sau callback. |
| Google báo `access_denied` | Kiểm tra Gmail thử nghiệm, loại đối tượng External và chính sách của tài khoản trường học hoặc doanh nghiệp. |
| Quay về sai trang hoặc không tạo được phiên | Kiểm tra Redirect URLs, đúng cổng và cùng địa chỉ từ đầu đến cuối. Mở trên cùng trình duyệt, thiết bị. Dùng liên kết mới nhất vì [PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow) lưu thông tin đối chiếu tại nơi bắt đầu đăng nhập. |
| Không nhận thư khi chọn đăng nhập bằng liên kết | Kiểm tra thư rác, mẫu thư có liên kết xác nhận và cấu hình [SMTP](https://supabase.com/docs/guides/auth/auth-smtp). Dịch vụ gửi thư mặc định của Supabase chỉ gửi đến thành viên dự án. Cần cấu hình dịch vụ gửi thư riêng để phục vụ người chơi bên ngoài. Đăng nhập trực tiếp bằng Google không phụ thuộc dịch vụ gửi thư này. |

Các thành tựu tài khoản được lưu riêng theo người chơi. Bản web v2 có thêm bản lưu theo tài khoản khi đã thiết lập [máy chủ thử nghiệm](WEB-V2.md). Nếu dùng tên miền Preview, thêm chính xác URL của bản thử vào Redirect URLs của dự án thử. Giữ nguyên Site URL của bản chính.
