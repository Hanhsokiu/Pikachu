// Keep the return URL on this deployment, independent of query strings and fragments.
export function returnUrl(origin, base) {
  return new URL(base, origin).href
}

export function readAuthReturn(href) {
  const url = new URL(href)
  const hash = new URLSearchParams(url.hash.slice(1))
  const fields = ['error', 'error_code', 'error_description']
  const hasError = fields.some(key => url.searchParams.has(key) || hash.has(key))
  if (!hasError && !url.searchParams.has('code')) return null

  const code = url.searchParams.get('code')
  const cancelled = [url.searchParams, hash].some(params =>
    params.get('error') === 'access_denied' || params.get('error_code') === 'access_denied')
  for (const key of ['code', ...fields]) url.searchParams.delete(key)
  if (fields.some(key => hash.has(key))) url.hash = ''
  return { code: hasError ? null : code, cancelled, clean: url.href }
}

export function authErrorMessage(error) {
  switch (error?.code) {
    case 'name_taken': return 'Tên này đã có người sử dụng. Hãy chọn tên khác.'
    case 'invalid_name': return 'Tên chưa hợp lệ. Hãy chọn tên khác, tối đa 20 ký tự.'
    case 'invalid_credentials': return 'Email hoặc mật khẩu chưa đúng.'
    case 'email_not_confirmed': return 'Hãy mở thư xác nhận trong hộp thư của bạn trước khi đăng nhập.'
    case 'email_address_not_authorized': return 'Game chưa được cấu hình để gửi thư đến địa chỉ này.'
    case 'email_address_invalid': return 'Vui lòng kiểm tra lại địa chỉ email.'
    case 'weak_password': return 'Mật khẩu chưa đủ mạnh. Hãy chọn mật khẩu dài hơn.'
    case 'user_already_exists': return 'Email này đã có tài khoản. Hãy đăng nhập.'
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit': return 'Bạn đã thử quá nhiều lần. Vui lòng đợi rồi thử lại.'
    case 'signup_disabled': return 'Game đang tạm ngừng đăng ký tài khoản mới.'
    case 'provider_disabled': return 'Game chưa bật đăng nhập Google. Bạn vẫn có thể dùng email và mật khẩu.'
    case 'access_denied': return 'Đã hủy đăng nhập. Bạn có thể chọn lại tài khoản Google.'
    case 'bad_code_verifier':
    case 'flow_state_not_found':
    case 'flow_state_expired':
    case 'pkce_code_verifier_not_found':
    case 'invalid_return': return 'Liên kết không còn hiệu lực. Hãy thử lại trên cùng trình duyệt và thiết bị.'
    default: return 'Không thể kết nối dịch vụ tài khoản. Vui lòng thử lại sau.'
  }
}

export function accountName(user) {
  const meta = user?.user_metadata
  return [meta?.display_name, meta?.full_name, meta?.name].find(v =>
    typeof v === 'string' && v.trim()) || 'Người chơi'
}
