export const clock = seconds => [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2, '0')).join(':')
export const number = value => value.toLocaleString('vi-VN')

// LAN previews on phones may not expose randomUUID. IDs deduplicate local runs only.
export function runId() {
  return crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('')
}

export function buzz() {
  if (document.documentElement.dataset.haptic === 'on') navigator.vibrate?.(22)
}
