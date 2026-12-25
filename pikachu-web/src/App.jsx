import { lazy, Suspense, useState, useEffect, useMemo, useRef } from 'react';
import '@fontsource-variable/nunito';
import './adventure/adventure.css';
import './App.css';
import './play.css';
import './voyage.css'
import { sceneStyle } from './player/themes'
import './player/themes.css'
import { Player, useProfile } from './player/usePlayer'
import Arcade from './components/Arcade'
import MatchGame from './components/MatchGame'
import { installLens } from './components/lens'
import { Panel, Settings } from './components/Ui';
import { pikachuAudio } from './utils/pikachuAudio';
import ClassicGame from './components/ClassicGame';
import OverloadGame from './components/OverloadGame';
import AuthModal from './components/AuthModal';
import HomeScreen from './components/HomeScreen';
import { authResult, onAuthChange, isOnline, playerNickname } from './utils/supabaseClient';

const Adventure = lazy(() => import('./adventure/Adventure'));
const Hub = lazy(() => import('./player/Hub'))
const Instructions = lazy(() => import('./components/Instructions'))
const Leaderboard = lazy(() => import('./components/Leaderboard'))

export default function App() {
  const [account, setAccount] = useState(undefined)
  useEffect(() => {
    const cancel=onAuthChange(user=>setAccount(user))
    const timeout=setTimeout(()=>setAccount(v=>v??null),2000)
    return ()=>{cancel();clearTimeout(timeout)}
  }, [])
  if (account===undefined && isOnline()) return <div className="loading">Đang mở game…</div>
  return <Session key={account?.id||'guest'} account={account}/>
}

function Session({account:user}) {
  const [nickname,setNickname]=useState(null)
  const revision=useRef(0)
  const uid=user?.id
  useEffect(()=>{
    if(!uid) return
    let active=true
    async function refresh(){
      if(document.hidden) return
      const version=++revision.current
      try {
        const next=await playerNickname()
        if(active && version===revision.current) setNickname(prev=>
          prev?.name===next.name && prev?.temporary===next.temporary ? prev : next)
      } catch { /* Keep the game playable while disconnected. */ }
    }
    refresh()
    window.addEventListener('online',refresh)
    document.addEventListener('visibilitychange',refresh)
    return ()=>{
      active=false
      window.removeEventListener('online',refresh)
      document.removeEventListener('visibilitychange',refresh)
    }
  },[uid])
  const account=useMemo(()=>user && nickname ? {
    ...user, temporaryName:nickname.temporary,
    user_metadata:{...user.user_metadata,display_name:nickname.name},
  } : user,[user,nickname])
  function renamed(next){
    revision.current++
    setNickname(next)
  }
  const player=useProfile(account?.id)
  const {equipped}=player.info
  const [room,setRoom]=useState(null)
  useEffect(installLens,[])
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
      (navigator.hardwareConcurrency <= 4 || navigator.deviceMemory <= 4 || matchMedia('(pointer:coarse)').matches || navigator.connection?.saveData))
    const root = document.documentElement.dataset
    root.lens=prefs.lens===false?'off':'on'
    root.quality = low ? 'low' : 'high'
    // Keep automatic touch backgrounds inexpensive without dropping match highlights.
    root.matchDetail = prefs.quality
    root.motion = prefs.reduce ? 'off' : 'on'
    root.haptic = prefs.haptic ? 'on' : 'off'
    try { localStorage.setItem('noicap_display', JSON.stringify(prefs)) } catch { /* session only */ }
  }, [prefs])
  useEffect(() => pikachuAudio.bind(), [])
  useEffect(() => {
    if (screen === 'ADVENTURE') return
    if (screen === 'HOME' || screen === 'DIFFICULTY') pikachuAudio.setPhase('menu')
    pikachuAudio.setScene(equipped.music!=='auto'?equipped.music:screen==='HOME'?'home':
      ['GAME_OVERLOAD','evolve','blitz'].includes(screen)?'reactor':screen==='zen'?'reef':'garden')
  }, [screen,equipped.music])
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
  return <Player.Provider value={player}><div className="app-container" data-beam={equipped.beam} style={sceneStyle(equipped.skin)} data-skin={equipped.skin}>
    <div key={screen} className={'screen ' + screen}>
      {screen === 'HOME' && <HomeScreen go={to=>to==='REACTOR'?setPopup('REACTOR'):go(to)} account={account} muted={isMuted} onMute={onMute}
        open={setPopup} onSettings={onSettings} onAccount={() => account?setPopup('profile'):setShowAuthModal(true)} />}
      {screen === 'DIFFICULTY' && <ClassicGame choose onHome={onHome} start={id => {
        setDifficulty(id)
        go('GAME_CLASSIC')
      }} />}
      {screen === 'GAME_CLASSIC' && <ClassicGame {...controls} difficulty={difficulty} />}
      {screen === 'GAME_OVERLOAD' && <OverloadGame {...controls} />}
      {['zen','evolve','daily','blitz','duel'].includes(screen)&&<MatchGame key={room?.code} {...controls}
        difficulty={screen} room={screen==='duel'?room:null} rematch={setRoom}
        findOpponent={()=>{go('HOME');setPopup('match')}}/>}
      {screen === 'ADVENTURE' && <Suspense fallback={<div className="loading" role="status">Đang mở bản đồ…</div>}>
        <Adventure account={account} onHome={onHome} onSettings={onSettings} />
      </Suspense>}
    </div>
    {screen === 'HOME' && notice && <div className="save-note" role="status">{notice}</div>}
    {['profile','quests','shop','medals'].includes(popup)&&<Suspense fallback={<div role="status" className="save-note">Đang mở…</div>}>
      <Hub initial={popup} account={account} close={close} signIn={()=>{setPopup('');setShowAuthModal(true)}}/>
    </Suspense>}
    {['REACTOR','arcade','daily','match'].includes(popup)&&<Arcade type={popup} close={close} account={account} start={(mode,duel)=>{setRoom(duel);go(mode)}}/>}
    {['RANK','HELP'].includes(popup) && <Suspense fallback={<div className="save-note" role="status">Đang mở…</div>}>
      {popup === 'RANK' ? <Leaderboard onBack={close} account={account} /> : <Instructions onBack={close} />}
    </Suspense>}
    {showAuthModal && <AuthModal account={account} onRenamed={renamed} pending={authPending} initialError={authError}
      onClose={() => { setShowAuthModal(false); setAuthError(null) }} />}
    {showSettingsModal && <Settings muted={isMuted} onMute={onMute}
      close={() => setShowSettingsModal(false)} prefs={prefs}
      update={(key, value) => setPrefs(p => ({ ...p, [key]: value }))} />}
  </div></Player.Provider>
}
