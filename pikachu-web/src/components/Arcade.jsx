import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { Art, Panel } from './Ui'
import { usePlayer } from '../player/usePlayer'
import { FaceOff } from '../player/Showcase.jsx'
import { playerName } from '../utils/playerName'
import { lobby } from '../player/online'
import { clock } from '../utils/format'

export default function Arcade({ type, close, account, start }) {
  const { info, p } = usePlayer()
  const [room, setRoom] = useState(null)
  const [error, message] = useState('')
  const [code, enter] = useState('')
  const [busy, wait] = useState(false)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  async function join(action) {
    if (busy) return
    wait(true)
    message('')
    try {
      const result = await lobby(action, code.trim().toUpperCase())
      if (mounted.current) setRoom(result)
      else if (!result.guest) lobby('leave', result.code).catch(() => {})
    } catch {
      message('Chưa kết nối được phòng. Kiểm tra mã phòng và dịch vụ đấu đôi.')
    } finally {
      wait(false)
    }
  }
  const autoMatch = useEffectEvent(() => join('match'))
  useEffect(() => {
    if (type !== 'match') return
    const timer = setTimeout(autoMatch, 0)
    return () => clearTimeout(timer)
  }, [type])
  useEffect(() => {
    if (!room) return
    if (room.guest) {
      start('duel', room)
      return
    }
    let active = true
    const timer = setTimeout(() =>
      lobby('read', room.code).then((r) => {
        if (active) setRoom(r)
      })
        .catch(() => {
          if (active) {
            setRoom(null)
            message('Phòng đã đóng hoặc mất kết nối.')
          }
        }), 1800)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [room, start])
  function back() {
    if (room && !room.guest) lobby('leave', room.code).catch(() => {})
    close()
  }
  const daily = type === 'daily', survival = type === 'REACTOR'
  const best =
    info.history.filter((r) => r.mode === 'daily' && (r.boardDay ?? r.day) === info.day && r.win).sort((a, b) =>
      b.score - a.score || a.time - b.time
    )[0]
  const cards = daily
    ? [[
      'daily',
      'Thử thách ngày',
      '32 cặp · 120 giây · Không đảo tay. Cùng một bàn cho mọi người đến 0 giờ Việt Nam.',
    ]]
    : survival
    ? [['GAME_OVERLOAD', 'Nguyên bản', '14 × 14 · Giữ áp lực, xử lý lây nhiễm và sống sót.'], [
      'evolve',
      'Tiến hóa',
      '10 × 10 · Mỗi phút chọn một trong ba nâng cấp. Phù hợp màn hình nhỏ.',
    ]]
    : [[
      'zen',
      p.zen?.game ? 'Tiếp tục Zen' : 'Zen',
      'Thư giãn, không giới hạn giờ, không trừ điểm. Tự lưu ván.',
    ], [
      'blitz',
      'Blitz · 60 giây',
      'Nối cách nhau tối đa 3 giây. Mỗi chuỗi 5 cộng 2 giây, tối đa 90 giây. Fever nhân đôi điểm trong 7 giây.',
    ]]
  return (
    <Panel
      title={daily ? 'Thử thách ngày' : survival ? 'Overload' : 'Chơi nhanh'}
      close={back}
      styleName='arcade'
    >
      {cards.map(([id, name, desc], i) => (
        <button
          className='arc-card'
          key={id}
          disabled={!!room || busy}
          onClick={() => start(id)}
        >
          <Art id={survival ? 2 : daily ? 3 : i + 1} />
          <span>
            <strong>{name}</strong>
            {desc}
          </span>
          <b>›</b>
        </button>
      ))}
      {daily && (
        <>
          <p>
            {best
              ? 'Kỷ lục hôm nay · ' + best.score + ' điểm · ' + clock(best.time)
              : 'Thắng hôm nay để nhận 500 vàng trong Nhiệm vụ.'}
          </p>
          {best && (
            <button
              className='ui-action'
              onClick={async () => {
                const text = 'Nối Cặp Kỳ Diệu · Thử thách ngày ' + best.score + ' điểm trong ' +
                  clock(best.time)
                try {
                  if (navigator.share) await navigator.share({ text, url: location.origin })
                  else {
                    await navigator.clipboard.writeText(text + ' ' + location.origin)
                    message('Đã sao chép kết quả.')
                  }
                } catch {
                  message(text)
                }
              }}
            >
              Chia sẻ kết quả
            </button>
          )}
        </>
      )}
      {!survival && !daily && (
        <>
          <h3>Đấu đôi · 1 vs 1</h3>
          <p>Cùng 32 cặp trong 120 giây. Về đích trước sẽ thắng, cách nhau dưới 0,3 giây thì hòa. Hết giờ xét số cặp đã xác thực. Mất kết nối quá 15 giây sẽ xử thua.</p>
          {!account ? <p>Đăng nhập để tạo hoặc vào phòng.</p> : room
            ? (
              <article className='voyage'>
                <FaceOff name={playerName(account)}/>
                Mã phòng <h2>{room.code}</h2>Chờ người chơi thứ hai…
                {navigator.share && (
                  <button
                    className='ui-action'
                    onClick={() =>
                      navigator.share({
                        title: 'Đấu đôi',
                        text: 'Mở Zen · Blitz · PvP và nhập mã ' + room.code + ' để đấu cùng mình!',
                        url: location.origin,
                      }).catch(() => {})}
                  >
                    Mời bạn bè
                  </button>
                )}
                <button
                  className='ui-action subtle'
                  onClick={() =>
                    navigator.clipboard?.writeText(room.code).then(() => message('Đã sao chép mã.')).catch(
                      () => message(room.code),
                    )}
                >
                  Sao chép mã
                </button>
              </article>
            )
            : (
              <>
                <div className='stock'>
                  <button disabled={busy} onClick={() => join('create')}>Tạo phòng</button>
                  <button disabled={busy} onClick={() => join('match')}>Ghép ngẫu nhiên</button>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    join('join')
                  }}
                >
                  <input
                    placeholder='Mã phòng'
                    aria-label='Mã phòng'
                    maxLength={8}
                    minLength={8}
                    value={code}
                    onChange={(e) => enter(e.target.value)}
                    required
                  />
                  <button disabled={busy} className='ui-action'>Vào phòng</button>
                </form>
              </>
            )}
        </>
      )}
      {error && <p role='status'>{error}</p>}
    </Panel>
  )
}
