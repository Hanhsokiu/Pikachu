// Nicknames are public. Provider identity and email stay on the account screen.
export const playerNameLimit = 20

export function cleanPlayerName(value) {
  if (typeof value !== 'string') return ''
  return value.normalize('NFC').replace(/[\p{Cf}\uFE00-\uFE0F]/gu,'').replace(/[\s\p{Cc}]+/gu,' ').trim()
}

export function nameError(value) {
  const name = cleanPlayerName(value)
  if (!/[\p{L}\p{N}]/u.test(name)) return 'Tên cần có ít nhất một chữ cái hoặc chữ số.'
  if (/[@|]/u.test(name.normalize('NFKC'))) return 'Hãy dùng biệt danh, không dùng địa chỉ email hoặc ký tự |.'
  if ([...name].length > playerNameLimit) return 'Tên người chơi tối đa 20 ký tự.'
  return ''
}

export function playerName(user) {
  const value = cleanPlayerName(user?.user_metadata?.display_name)
  if (value && !/[@＠|]/u.test(value)) return [...value].slice(0, playerNameLimit).join('').trim()
  return user?.id ? 'Người chơi ' + user.id.slice(0,5) : 'Người chơi'
}
