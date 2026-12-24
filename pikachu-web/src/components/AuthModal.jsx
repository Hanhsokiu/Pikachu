import { useEffect, useState } from 'react'
import { pikachuAudio } from '../utils/pikachuAudio'
import { accountName, authErrorMessage } from '../utils/authFlow'
import {
  isOnline, signUpUser, signInUser, signOutUser, signInWithGoogle, googleEnabled,
  sendSignInLink, getLocalAchievements,
} from '../utils/supabaseClient'

import { Collection } from './Collection'
import { Panel } from './Ui'
import { Face } from '../adventure/Parts'

function GoogleMark() {
  return <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#4285F4" d="M45.12 24.5c0-1.56-.14-3.06-.4-4.5H24v8.51h11.84a10.12 10.12 0 0 1-4.4 6.64v5.52h7.13c4.17-3.84 6.55-9.5 6.55-16.17Z"/>
    <path fill="#34A853" d="M24 46c5.94 0 10.92-1.97 14.56-5.33l-7.13-5.52c-1.97 1.32-4.49 2.1-7.43 2.1-5.73 0-10.58-3.87-12.31-9.07H4.32v5.7A22 22 0 0 0 24 46Z"/>
    <path fill="#FBBC05" d="M11.69 28.18a13.23 13.23 0 0 1 0-8.36v-5.7H4.32a22.04 22.04 0 0 0 0 19.76Z"/>
    <path fill="#EA4335" d="M24 10.75c3.23 0 6.13 1.11 8.41 3.29l6.31-6.31C34.91 4.18 29.93 2 24 2A22 22 0 0 0 4.32 14.12l7.37 5.7C13.42 14.62 18.27 10.75 24 10.75Z"/>
  </svg>
}

function Login({ initialError }) {
  const [mode, setMode] = useState('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [error, setError] = useState(initialError ? authErrorMessage(initialError) : '')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState('')
  const [google, setGoogle] = useState(null)
  const register = mode === 'register'
  const link = mode === 'link'

  useEffect(() => {
    let active = true
    googleEnabled().then(enabled => {
      if (active) setGoogle(enabled)
    }).catch(() => { if (active) setGoogle('retry') })
    // Navigating back from Google's chooser can restore this page from bfcache.
    const restore = () => setBusy('')
    window.addEventListener('pageshow', restore)
    return () => { active = false; window.removeEventListener('pageshow', restore) }
  }, [])

  function switchMode(next) {
    setMode(next)
    setPassword('')
    setError('')
    setNotice('')
  }

  async function submit(method) {
    if (busy) return
    setError('')
    setNotice('')
    setBusy(method)
    pikachuAudio.playSound('click')
    try {
      if (method === 'google') {
        if (google !== true && !(await googleEnabled())) {
          setGoogle(false)
          setError(authErrorMessage({ code: 'provider_disabled' }))
          return
        }
        await signInWithGoogle()
        return
      }
      const address = email.trim()
      if (link) {
        await sendSignInLink(address)
      } else if (register) {
        if (!name.trim()) {
          setError('Vui lòng nhập tên hiển thị.')
          return
        }
        const data = await signUpUser(address, password, name.trim())
        if (data.session) return
      } else {
        await signInUser(address, password)
        return
      }
      setPassword('')
      setNotice('Hãy kiểm tra hộp thư và thư rác của ' + address +
        '. Mở liên kết mới nhất trên cùng trình duyệt và thiết bị này.')
    } catch (err) {
      setError(authErrorMessage(err))
    } finally {
      setBusy('')
    }
  }

  return <>
    <div className="auth-tabs">
      {['login', 'register'].map(tab => <button key={tab} disabled={!!busy}
        className={'auth-tab-btn ' + (mode === tab || (link && tab === 'login') ? 'active' : '')}
        onClick={() => switchMode(tab)}>{tab === 'login' ? 'Đăng nhập' : 'Đăng ký'}</button>)}
    </div>
    <button className="auth-google" disabled={!!busy || google === null || google === false}
      onClick={() => submit('google')}>
      <GoogleMark />{busy === 'google' ? 'Đang mở Google…' : 'Tiếp tục với Google'}
    </button>
    <p className="auth-method-note">
      {google === null ? 'Đang kiểm tra kết nối Google…'
        : google === false ? 'Google chưa được bật. Bạn có thể dùng email bên dưới.'
        : google === 'retry' ? 'Chưa kiểm tra được kết nối Google. Bạn có thể thử lại hoặc dùng email.'
        : 'Dùng tài khoản Google của bạn. Lần đầu đăng nhập sẽ tạo tài khoản game.'}
    </p>
    <div className="auth-divider">hoặc dùng email</div>
    <form onSubmit={e => { e.preventDefault(); submit(mode) }}>
      {register && <input className="auth-input" type="text" name="nickname" autoComplete="nickname"
        required maxLength={40} placeholder="Tên hiển thị" aria-label="Tên hiển thị"
        value={name} onChange={e => setName(e.target.value)} />}
      <input type="email" name="email" autoComplete="email" required className="auth-input"
        placeholder="Địa chỉ email" aria-label="Địa chỉ email" value={email} onChange={e => setEmail(e.target.value)} />
      {!link && <input type="password" name="password" required minLength={register ? 6 : undefined}
        autoComplete={register ? 'new-password' : 'current-password'} className="auth-input"
        placeholder={register ? 'Mật khẩu game (ít nhất 6 ký tự)' : 'Mật khẩu game'} aria-label="Mật khẩu game"
        value={password} onChange={e => setPassword(e.target.value)} />}
      {link && <p className="auth-method-note">Mở liên kết trong email để đăng nhập. Nếu chưa có tài khoản, game sẽ tạo cho bạn.</p>}
      {error && <div className="auth-error" role="alert">{error}</div>}
      {notice && <p className="auth-notice" role="status">{notice}</p>}
      <button type="submit" className="auth-btn-primary" disabled={!!busy}>
        {busy ? 'Đang kết nối…' : link ? 'Gửi liên kết đăng nhập' : register ? 'Đăng ký tài khoản' : 'Đăng nhập'}
      </button>
    </form>
    <button className="auth-link" disabled={!!busy} onClick={() => switchMode(link ? 'login' : 'link')}>
      {link ? 'Dùng mật khẩu game' : 'Nhận liên kết qua email, không cần mật khẩu'}
    </button>
  </>
}

export default function AuthModal({ account, pending, initialError, onClose }) {
  const [loggingOut, setLoggingOut] = useState(false)
  const [error, setError] = useState('')
  async function logout() {
    setLoggingOut(true)
    try {
      await signOutUser()
    } catch {
      setError('Đăng xuất chưa thành công. Vui lòng thử lại.')
    } finally {
      setLoggingOut(false)
    }
  }
  const title = !isOnline() ? 'Bộ sưu tập' : account ? 'Hồ sơ của bạn' : 'Tài khoản'
  return <Panel title={title} close={onClose} styleName="auth-modal">
    {!isOnline() ? <Collection /> : pending ? <p role="status">Đang xác nhận…</p> : account ? <>
      <div className="identity"><span><Face face={4} /></span>
        <p><strong>{accountName(account)}</strong><br />{account.email}</p></div>
      <Collection key={account.id} account={account} />
      {error && <div className="auth-error" role="alert">{error}</div>}
      <button className="auth-btn-primary auth-logout" onClick={logout} disabled={loggingOut}>Đăng xuất</button>
    </> : <Login initialError={initialError} />}
    {isOnline() && !pending && !account && getLocalAchievements().length > 0 &&
      <details className="auth-guest">
        <summary>Thành tựu khách trên thiết bị này</summary>
        <Collection />
      </details>}
  </Panel>
}
