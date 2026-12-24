import { lazy, Suspense, useState, useEffect } from 'react';
import '@fontsource-variable/nunito';
import './adventure/adventure.css';
import './App.css';
import './play.css';
import { Panel, Settings } from './components/Ui';
import { Collection } from './components/Collection';
import { pikachuAudio } from './utils/pikachuAudio';
import Instructions from './components/Instructions';
import Leaderboard from './components/Leaderboard';
import ClassicGame from './components/ClassicGame';
import OverloadGame from './components/OverloadGame';
import AuthModal from './components/AuthModal';
import HomeScreen from './components/HomeScreen';
import { authResult, onAuthChange } from './utils/supabaseClient';

const Adventure = lazy(() => import('./adventure/Adventure'));

export default function App() {
  const [screen, setScreen] = useState('HOME');
  const [difficulty, setDifficulty] = useState(0);
  const [popup, setPopup] = useState('');
  const [notice, notify] = useState('')
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => notify(''), 3500)
    return () => clearTimeout(timer)
  }, [notice])

  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(Boolean(authResult));
  const [authPending, setAuthPending] = useState(Boolean(authResult));
  const [authError, setAuthError] = useState(null);
  const [account, setAccount] = useState(null);
  useEffect(() => onAuthChange(setAccount), []);
  useEffect(() => {
    if (!authResult) return;
    let active = true;
    authResult.then(({ error }) => {
      if (!active) return;
      setAuthError(error);
      setAuthPending(false);
    });
    return () => { active = false; };
  }, []);
  const [isMuted, setIsMuted] = useState(pikachuAudio.isMuted());

  const [prefs, setPrefs] = useState(() => {
    const defaults = { quality: 'auto', reduce: false, haptic: false }
    try { return { ...defaults, ...JSON.parse(localStorage.getItem('noicap_display')) } }
    catch { return defaults }
  })
  useEffect(() => {
    const low = prefs.quality === 'low' || (prefs.quality === 'auto' &&
      (navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4))
    const root = document.documentElement.dataset
    root.quality = low ? 'low' : 'high'
    root.motion = prefs.reduce ? 'off' : 'on'
    root.haptic = prefs.haptic ? 'on' : 'off'
    try { localStorage.setItem('noicap_display', JSON.stringify(prefs)) } catch { /* session only */ }
  }, [prefs])
  useEffect(() => pikachuAudio.bind(), [])
  useEffect(() => {
    if (screen === 'ADVENTURE') return
    if (screen === 'HOME' || screen === 'DIFFICULTY') pikachuAudio.setPhase('menu')
    pikachuAudio.setScene(screen === 'HOME' ? 'home' : screen === 'GAME_OVERLOAD' ? 'reactor' : 'garden')
  }, [screen])
  useEffect(() => {
    pikachuAudio.setOverlay(Boolean(popup || showAuthModal || showSettingsModal))
  }, [popup, showAuthModal, showSettingsModal])
  const onMute = () => setIsMuted(pikachuAudio.toggleMute())
  function go(to) {
    setPopup('')
    setScreen(to)
  }
  const onHome = () => go('HOME')
  const onSettings = () => { pikachuAudio.playSound('click'); setShowSettingsModal(true) }
  const close = () => { pikachuAudio.playSound('back'); setPopup('') }
  const controls = { onHome, onSettings, account, notify }
  return <div className="app-container">
    <div key={screen} className={'screen ' + screen}>
      {screen === 'HOME' && <HomeScreen go={go} account={account} muted={isMuted} onMute={onMute}
        open={setPopup} onSettings={onSettings} onAccount={() => setShowAuthModal(true)} />}
      {screen === 'DIFFICULTY' && <ClassicGame choose onHome={onHome} start={id => {
        setDifficulty(id)
        go('GAME_CLASSIC')
      }} />}
      {screen === 'GAME_CLASSIC' && <ClassicGame {...controls} difficulty={difficulty} />}
      {screen === 'GAME_OVERLOAD' && <OverloadGame {...controls} />}
      {screen === 'ADVENTURE' && <Suspense fallback={<div className="loading" role="status">Đang mở bản đồ…</div>}>
        <Adventure onHome={onHome} onSettings={onSettings} />
      </Suspense>}
    </div>
    {screen === 'HOME' && notice && <div className="save-note" role="status">{notice}</div>}
    {popup === 'RANK' && <Leaderboard onBack={close} account={account} />}
    {popup === 'HELP' && <Instructions onBack={close} />}
    {popup === 'MEDALS' && <Panel title="Bộ sưu tập" close={close}><Collection account={account} /></Panel>}
    {showAuthModal && <AuthModal account={account} pending={authPending} initialError={authError}
      onClose={() => { setShowAuthModal(false); setAuthError(null) }} />}
    {showSettingsModal && <Settings muted={isMuted} onMute={onMute}
      close={() => setShowSettingsModal(false)} prefs={prefs}
      update={(key, value) => setPrefs(p => ({ ...p, [key]: value }))} />}
  </div>
}
