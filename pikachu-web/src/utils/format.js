export const clock = seconds => [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':')
export const number = value => value.toLocaleString('vi-VN')

export function buzz() {
  if (document.documentElement.dataset.haptic === 'on') navigator.vibrate?.(22)
}
