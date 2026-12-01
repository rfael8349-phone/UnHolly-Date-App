import { useEffect, useMemo, useState } from 'react'
import {
  Heart, Compass, MapPin, MessageCircle, UserRound, ShieldCheck,
  Sparkles, SlidersHorizontal, Bell, Plus, Send, ChevronRight,
  Check, Crown, X, Menu, MoreHorizontal, LockKeyhole, Settings, LogOut, CircleHelp
} from 'lucide-react'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import { AccountSettings } from './AccountSettings'

type Tab = 'discover' | 'map' | 'likes' | 'chats' | 'profile'
type PublicPreferenceProfile = { user_id: string; display_name: string; interests: string[]; intentions: string[]; dating_style: string | null }
type DiscoverProfile = { id: string; display_name: string; age: number; city: string | null; bio: string | null; avatar_path?: string | null; social_links?: Record<string,string> | null; interests: string[]; intentions: string[]; dating_style: string | null }
type MatchProfile = { match_id: string; conversation_id: string; other_user_id: string; display_name: string; age: number | null; city: string | null }
type MessageRequest = { request_id: string; sender_id: string; recipient_id: string; sender_name: string; recipient_name: string; initial_message: string; status: 'pending'|'accepted'|'rejected'; created_at: string; direction: 'sent'|'received' }
type Person = { id: number; name: string; age: number; city: string; distance: string; bio: string; tags: string[]; lookingFor: string[]; photo: string }

const people: Person[] = [
  { id: 1, name: 'Lucía', age: 28, city: 'Málaga', distance: '2 km', bio: 'Me gustan los conciertos pequeños, los paseos junto al mar y descubrir cafeterías nuevas.', tags: ['Música', 'Playa', 'Café'], lookingFor: ['Citas románticas','Conocer gente y tener citas'], photo: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=900&auto=format&fit=crop' },
  { id: 2, name: 'Clara', age: 31, city: 'Málaga', distance: '4 km', bio: 'Un buen plan empieza con una conversación y termina con una historia que contar.', tags: ['Viajes', 'Cine', 'Arte'], lookingFor: ['Una relación seria y estable','Encontrar mi media naranja'], photo: 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=900&auto=format&fit=crop' },
  { id: 3, name: 'Nerea', age: 26, city: 'Torremolinos', distance: '7 km', bio: 'Naturaleza, animales y música en directo. Busco conocer gente sin prisas.', tags: ['Naturaleza', 'Música', 'Animales'], lookingFor: ['Ver qué pasa, sin expectativas','Amistad y nuevos vínculos'], photo: 'https://images.unsplash.com/photo-1529139574466-a303027c1d8b?w=900&auto=format&fit=crop' },
]

const miniGameQuestions = [
  {q:'¿Qué planeta es conocido como el planeta rojo?',options:['Venus','Marte','Júpiter','Mercurio'],answer:'Marte',topic:'Cultura general'},
  {q:'¿Qué instrumento tiene normalmente seis cuerdas?',options:['Violín','Flauta','Guitarra','Arpa'],answer:'Guitarra',topic:'Música'},
  {q:'¿En qué saga aparece la Tierra Media?',options:['Dune','Star Wars','El Señor de los Anillos','Matrix'],answer:'El Señor de los Anillos',topic:'Cine y libros'},
  {q:'¿Qué estudio creó Mario?',options:['Nintendo','Sega','Atari','Capcom'],answer:'Nintendo',topic:'Videojuegos'},
  {q:'¿Cuál es el océano más grande?',options:['Atlántico','Índico','Ártico','Pacífico'],answer:'Pacífico',topic:'Cultura general'},
  {q:'¿Qué género musical nació en Jamaica?',options:['Reggae','Tango','Flamenco','Samba'],answer:'Reggae',topic:'Música'}
]

const initialChats = [
  { id: 1, name: 'Lucía', preview: '¡Me encanta ese grupo!', time: '12:42', photo: people[0].photo, messages: ['¡Hola! ¿Qué música escuchas últimamente?', 'Mucho indie y rock. ¿Y tú?', '¡Me encanta ese grupo!'] },
  { id: 2, name: 'Clara', preview: '¿Te apetece un café?', time: 'Ayer', photo: people[1].photo, messages: ['Hola 😊', '¿Te apetece un café esta semana?'] },
]

export function DemoApp() {
  const [tab, setTab] = useState<Tab>('discover')
  const [index, setIndex] = useState(0)
  const [liked, setLiked] = useState<number[]>([])
  const [passed, setPassed] = useState<number[]>([])
  const [chats, setChats] = useState(initialChats)
  const [activeChat, setActiveChat] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [notice, setNotice] = useState('')
  const [showFilters, setShowFilters] = useState(false)
  const [profileName, setProfileName] = useState('Tu perfil')
  const [accountAvatarPath, setAccountAvatarPath] = useState<string|null>(null)
  const [mobileMenu, setMobileMenu] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [coins, setCoins] = useState(20)
  const [pendingIntro, setPendingIntro] = useState<number[]>([])
  const [coinStoreOpen, setCoinStoreOpen] = useState(false)
  const [reportTarget, setReportTarget] = useState<Person | null>(null)
  const [accountEmail, setAccountEmail] = useState('')
  const [gameOpen, setGameOpen] = useState(false)
  const [gameQuestionIndex, setGameQuestionIndex] = useState(0)
  const [gameAnswer, setGameAnswer] = useState('')
  const [gameResult, setGameResult] = useState('')
  const [premiumMinutes, setPremiumMinutes] = useState(0)
  const [gamesPlayed, setGamesPlayed] = useState(0)
  const [connectionToolsOpen, setConnectionToolsOpen] = useState(false)
  const [chatStatuses, setChatStatuses] = useState<Record<number,string>>({})
  const [publicPreferenceProfiles, setPublicPreferenceProfiles] = useState<PublicPreferenceProfile[]>([])
  const [loadingPublicProfiles, setLoadingPublicProfiles] = useState(false)
  const [discoverProfiles, setDiscoverProfiles] = useState<DiscoverProfile[]>([])
  const [loadingDiscoverProfiles, setLoadingDiscoverProfiles] = useState(true)
  const [discoverError, setDiscoverError] = useState('')
  const [realLikedIds, setRealLikedIds] = useState<string[]>([])
  const [realPassedIds, setRealPassedIds] = useState<string[]>([])
  const [realMatches, setRealMatches] = useState<MatchProfile[]>([])
  const [loadingMatches, setLoadingMatches] = useState(true)
  const [matchesError, setMatchesError] = useState('')
  const [selectedPublicProfile, setSelectedPublicProfile] = useState<DiscoverProfile | null>(null)
  const [messageRequests, setMessageRequests] = useState<MessageRequest[]>([])
  const [requestMessage, setRequestMessage] = useState('')
  const [sendingRequest, setSendingRequest] = useState(false)
  const [respondingRequestId, setRespondingRequestId] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    const loadAccount = async () => {
      const { data } = await supabase.auth.getUser()
      if (!alive) return
      setAccountEmail(data.user?.email || '')
      if (data.user) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('display_name,avatar_path')
          .eq('id', data.user.id)
          .maybeSingle()
        if (alive && profile?.display_name) setProfileName(profile.display_name)
        if (alive) setAccountAvatarPath(profile?.avatar_path || null)
      }
    }
    loadAccount()
    return () => { alive = false }
  }, [])

  useEffect(() => {
    let alive = true
    const loadPublicPreferences = async () => {
      setLoadingPublicProfiles(true)
      const { data, error } = await supabase.rpc('get_discoverable_profile_preferences')
      if (!alive) return
      if (error) {
        console.warn('No se pudieron cargar perfiles públicos', error.message)
        setPublicPreferenceProfiles([])
      } else {
        setPublicPreferenceProfiles((data || []) as PublicPreferenceProfile[])
      }
      setLoadingPublicProfiles(false)
    }
    loadPublicPreferences()
    return () => { alive = false }
  }, [])

  useEffect(() => {
    let alive = true
    const loadDiscoverProfiles = async () => {
      setLoadingDiscoverProfiles(true)
      setDiscoverError('')
      const { data: authData, error: authError } = await supabase.auth.getUser()
      if (authError || !authData.user) {
        if (alive) { setDiscoverError('Inicia sesión para descubrir perfiles.'); setLoadingDiscoverProfiles(false) }
        return
      }
      const userId = authData.user.id
      const [{ data, error }, { data: likesData, error: likesError }] = await Promise.all([
        supabase.rpc('get_discoverable_profiles'),
        supabase.from('likes').select('receiver_id').eq('sender_id', userId)
      ])
      if (!alive) return
      if (error) {
        console.warn('No se pudieron cargar perfiles reales', error.message)
        setDiscoverError(error.message.includes('get_discoverable_profiles') ? 'Falta aplicar la migración de perfiles públicos en Supabase.' : 'No se pudieron cargar los perfiles. Revisa la configuración de Supabase.')
        setDiscoverProfiles([])
      } else { setDiscoverProfiles((data || []) as DiscoverProfile[]) }
      if (likesError) console.warn('No se pudieron cargar tus likes', likesError.message)
      else setRealLikedIds((likesData || []).map((item: { receiver_id: string }) => item.receiver_id))
      setLoadingDiscoverProfiles(false)
    }
    void loadDiscoverProfiles()
    return () => { alive = false }
  }, [tab])

  async function refreshMatches() {
    setMatchesError('')
    const { data, error } = await supabase.rpc('get_my_matches')
    if (error) {
      console.warn('No se pudieron cargar los Matches', error.message)
      setMatchesError('No se pudieron cargar tus Matches. Comprueba que has aplicado la migración.')
      return
    }
    setRealMatches((data || []) as MatchProfile[])
  }

  useEffect(() => {
    let alive = true
    const loadMatches = async () => {
      setLoadingMatches(true)
      const { data, error } = await supabase.rpc('get_my_matches')
      if (!alive) return
      if (error) {
        console.warn('No se pudieron cargar los Matches', error.message)
        setMatchesError('Activa el sistema de Matches ejecutando la nueva migración SQL.')
      } else {
        setRealMatches((data || []) as MatchProfile[])
        setMatchesError('')
      }
      setLoadingMatches(false)
    }
    void loadMatches()
    return () => { alive = false }
  }, [tab])

  async function refreshMessageRequests() {
    const { data, error } = await supabase.rpc('get_my_message_requests')
    if (error) { console.warn('No se pudieron cargar solicitudes', error.message); return }
    setMessageRequests((data || []) as MessageRequest[])
  }

  useEffect(() => {
    if (tab === 'chats') void refreshMessageRequests()
  }, [tab])

  // Cerrar ventanas con Escape y bloquear el desplazamiento del fondo.
  useEffect(() => {
    const modalOpen = Boolean(selectedPublicProfile || accountOpen || connectionToolsOpen || gameOpen || coinStoreOpen || reportTarget)
    if (!modalOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      if (selectedPublicProfile) setSelectedPublicProfile(null)
      else if (accountOpen) setAccountOpen(false)
      else if (connectionToolsOpen) setConnectionToolsOpen(false)
      else if (gameOpen) setGameOpen(false)
      else if (coinStoreOpen) setCoinStoreOpen(false)
      else if (reportTarget) setReportTarget(null)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [selectedPublicProfile, accountOpen, connectionToolsOpen, gameOpen, coinStoreOpen, reportTarget])

  async function openMatchProfile(match: MatchProfile) {
    const cached = discoverProfiles.find(profile => profile.id === match.other_user_id)
    if (cached) { setSelectedPublicProfile(cached); setRequestMessage(''); return }
    const { data, error } = await supabase.rpc('get_discoverable_profiles')
    if (error) { console.error('No se pudo cargar el perfil del Match:', error); flash('No se pudo cargar el perfil completo. Inténtalo de nuevo.'); return }
    const profiles = (data || []) as DiscoverProfile[]
    setDiscoverProfiles(current => {
      const merged = [...current]
      for (const profile of profiles) if (!merged.some(item => item.id === profile.id)) merged.push(profile)
      return merged
    })
    const profile = profiles.find(item => item.id === match.other_user_id)
    if (!profile) { flash('Este perfil ya no está disponible o ha dejado de ser público.'); return }
    setSelectedPublicProfile(profile)
    setRequestMessage('')
  }

  async function sendProfileRequest() {
    const profile = selectedPublicProfile
    const cleanMessage = requestMessage.trim()
    if (!profile) { flash('No se ha podido identificar este perfil. Ciérralo y vuelve a abrirlo.'); return }
    if (!cleanMessage) { flash('Escribe un mensaje antes de enviarlo.'); return }
    if (cleanMessage.length > 500) { flash('El mensaje no puede superar los 500 caracteres.'); return }
    if (sendingRequest) return
    setSendingRequest(true)
    try {
      const { data: authData, error: authError } = await supabase.auth.getUser()
      if (authError || !authData.user) throw new Error('Tu sesión ha caducado. Inicia sesión de nuevo.')
      const { data, error } = await supabase.rpc('send_message_request', {
        p_recipient_id: profile.id,
        p_initial_message: cleanMessage
      })
      if (error) throw error
      if (!data) throw new Error('La solicitud no se confirmó. Inténtalo otra vez.')
      setRequestMessage('')
      setSelectedPublicProfile(null)
      flash('Solicitud enviada. La otra persona decidirá si acepta. 💜')
      await refreshMessageRequests()
    } catch (error) {
      console.error('Error enviando solicitud de conversación:', error)
      flash(error instanceof Error ? error.message : 'No se pudo enviar la solicitud. Comprueba tu conexión e inténtalo de nuevo.')
    } finally {
      setSendingRequest(false)
    }
  }

  async function respondToRequest(request: MessageRequest, accept: boolean) {
    setRespondingRequestId(request.request_id)
    const { error } = await supabase.rpc('respond_to_message_request', { p_request_id: request.request_id, p_accept: accept })
    setRespondingRequestId(null)
    if (error) { flash(error.message || 'No se pudo responder a la solicitud.'); return }
    await refreshMessageRequests()
    if (accept) { await refreshMatches(); setTab('likes'); flash('¡Solicitud aceptada! Ya tenéis un Match. 💜') }
    else flash('Solicitud rechazada. No se ha creado ningún Match.')
  }

  async function likeDiscoverProfile(profile: DiscoverProfile) {
    const { data: authData, error: authError } = await supabase.auth.getUser()
    if (authError || !authData.user) { flash('Inicia sesión para enviar un like.'); return }
    const { error } = await supabase.from('likes').insert({ sender_id: authData.user.id, receiver_id: profile.id })
    if (error && error.code !== '23505') { console.error('No se pudo guardar el like', error); flash('No se pudo enviar el like. Inténtalo de nuevo.'); return }
    setRealLikedIds(old => old.includes(profile.id) ? old : [...old, profile.id])
    await refreshMatches()
    const { data: currentMatches } = await supabase.rpc('get_my_matches')
    const becameMatch = (currentMatches || []).some((item: MatchProfile) => item.other_user_id === profile.id)
    if (becameMatch) {
      setRealMatches((currentMatches || []) as MatchProfile[])
      flash('¡Es un Match! 💜 Los dos os habéis gustado.')
    } else {
      flash(error?.code === '23505' ? 'Ya habías enviado un like a este perfil.' : 'Like enviado 💜')
    }
  }

  async function signOut() {
    if (!supabase) { flash('La sesión de demostración no está conectada.'); return }
    const { error } = await supabase.auth.signOut()
    if (error) flash('No se pudo cerrar sesión: ' + error.message)
    else { setAccountOpen(false); flash('Has cerrado sesión correctamente.') }
  }

  const current = people[index % people.length]
  const active = chats.find(c => c.id === activeChat)
  const remaining = useMemo(() => people.filter(p => !liked.includes(p.id) && !passed.includes(p.id)), [liked, passed])

  function flash(text: string) { setNotice(text); window.setTimeout(() => setNotice(''), 2600) }
  function profilePhotoUrl(path?: string | null) { return path ? supabase.storage.from('profile-photos').getPublicUrl(path).data.publicUrl : '' }
  function likePerson() {
    if (!current) return
    setLiked(old => old.includes(current.id) ? old : [...old, current.id])
    flash('Like guardado en esta demostración')
    setIndex(i => i + 1)
  }
  function passPerson() { setPassed(old => [...old, current.id]); setIndex(i => i + 1) }
  function openIntro(p: Person) {
    if (coins < 5) { flash('Necesitas 5 monedas para enviar un primer saludo.'); return }
    setCoins(v => v - 5)
    setPendingIntro(old => old.includes(p.id) ? old : [...old, p.id])
    setChats(old => old.some(c => c.id === p.id) ? old : [...old, { id: p.id, name: p.name, preview: 'Tu primer saludo', time: 'Ahora', photo: p.photo, messages: ['Tu primer saludo está enviado.'] }])
    setActiveChat(p.id); setTab('chats')
    flash('Primer saludo enviado · 5 monedas reservadas hasta recibir respuesta')
  }
  function markIntroAnswered() {
    if (!activeChat || !pendingIntro.includes(activeChat)) return
    setPendingIntro(old => old.filter(id => id !== activeChat))
    setCoins(v => v + 5)
    flash('Te han respondido: las 5 monedas se han devuelto')
  }
  function reportPerson(p: Person, reason: string) {
    setReportTarget(null)
    flash('Denuncia recibida. El equipo de seguridad revisará el caso.')
  }
  function sendMessage() {
    if (!message.trim() || !activeChat) return
    if (chatStatuses[activeChat] === 'Cerrada con respeto') { flash('Esta conversación está cerrada en esta demostración.'); return }
    setChats(old => old.map(c => c.id === activeChat ? { ...c, preview: message, time: 'Ahora', messages: [...c.messages, message] } : c))
    setMessage('')
  }
  function startMiniGame() {
    if (gamesPlayed >= 3) { flash('Has alcanzado el límite de 3 partidas de recompensa de esta demo.'); return }
    setGameQuestionIndex(Math.floor(Math.random() * miniGameQuestions.length))
    setGameAnswer('')
    setGameResult('')
    setGameOpen(true)
  }
  function answerMiniGame(option: string) {
    if (gameAnswer) return
    setGameAnswer(option)
    setGamesPlayed(v => v + 1)
    if (option === miniGameQuestions[gameQuestionIndex].answer) {
      setPremiumMinutes(v => Math.min(30, v + 10))
      setGameResult('¡Correcto! Has ganado 10 minutos de Premium de prueba.')
      flash('¡Has ganado 10 minutos Premium de prueba!')
    } else {
      setPremiumMinutes(v => Math.min(30, v + 2))
      setGameResult('¡Buen intento! Te llevas 2 minutos de cortesía. La respuesta era: ' + miniGameQuestions[gameQuestionIndex].answer)
      flash('Has ganado 2 minutos Premium de prueba por participar.')
    }
    if (activeChat) {
      const resultText = option === miniGameQuestions[gameQuestionIndex].answer ? '🎮 Ha ganado el reto de trivia' : '🎮 Ha jugado un reto de trivia'
      setChats(old => old.map(chat => chat.id === activeChat ? {...chat,preview:resultText,time:'Ahora',messages:[...chat.messages,resultText]} : chat))
    }
  }
  function sendConnectionNote(text: string, close = false) {
    if (!activeChat) return
    setChats(old => old.map(chat => chat.id === activeChat ? {...chat,preview:text,time:'Ahora',messages:[...chat.messages,'💬 ' + text]} : chat))
    if (close) setChatStatuses(old => ({...old,[activeChat]:'Cerrada con respeto'}))
    flash(close ? 'Has cerrado esta conversación con respeto.' : 'Mensaje de claridad añadido al chat.')
    setConnectionToolsOpen(false)
  }
  function askToContinue() {
    sendConnectionNote('¿Te apetece que sigamos hablando o prefieres dejarlo aquí? No pasa nada; agradezco la sinceridad. 😊')
  }
  function addDemoAttachment(label: string) {
    if (!activeChat) return
    setChats(old => old.map(c => c.id === activeChat ? { ...c, preview: label, time: 'Ahora', messages: [...c.messages, label] } : c))
    flash(label + ' añadido a la conversación de demostración')
  }

  const nav = [
    { id: 'discover' as Tab, label: 'Descubrir', icon: Compass },
    { id: 'map' as Tab, label: 'Mapa', icon: MapPin },
    { id: 'likes' as Tab, label: 'Likes', icon: Heart },
    { id: 'chats' as Tab, label: 'Chats', icon: MessageCircle },
    { id: 'profile' as Tab, label: 'Perfil', icon: UserRound },
  ]

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`}>
        <a className="brand" href="#" onClick={e => { e.preventDefault(); setTab('discover') }}>
          <span className="brand-mark"><Heart size={20} fill="currentColor" /></span>
          <span>unholly<span className="brand-dot">.</span></span>
        </a>
        <div className="side-caption">TU ESPACIO</div>
        <nav className="side-nav">
          {nav.map(item => <button key={item.id} className={`nav-item ${tab === item.id ? 'active' : ''}`} onClick={() => { setTab(item.id); setActiveChat(null); setMobileMenu(false) }}><item.icon size={19} /><span>{item.label}</span>{item.id === 'likes' && liked.length > 0 && <b className="nav-count">{liked.length}</b>}</button>)}
        </nav>
        <div className="sidebar-bottom">
          <div className="plus-card"><div className="plus-icon"><Crown size={18}/></div><strong>UnHolly Plus</strong><p>Descubre más posibilidades.</p><button onClick={() => flash('Los planes Premium se activarán más adelante')}>Conocer Plus <ChevronRight size={14}/></button></div>
          <button className="safety-link" onClick={() => flash('Centro de seguridad: versión inicial')}><ShieldCheck size={18}/> Centro de seguridad</button>
          <div className="mini-user"><div className="avatar-placeholder">{accountAvatarPath?<img src={profilePhotoUrl(accountAvatarPath)} alt={profileName}/>:profileName.slice(0,1).toUpperCase()}</div><div><strong>{profileName}</strong><small>Cuenta personal</small></div><MoreHorizontal size={19}/></div>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-btn mobile-menu-btn" onClick={() => setMobileMenu(!mobileMenu)}><Menu size={21}/></button>
          <div className="breadcrumb">UnHolly <span>/</span> <strong>{nav.find(n => n.id === tab)?.label}</strong></div>
          <div className="top-actions"><span className="location-pill"><MapPin size={14}/> Málaga</span><button className="icon-btn" aria-label="Notificaciones" onClick={() => flash('No tienes notificaciones nuevas')}><Bell size={19}/></button><button className="icon-btn" aria-label="Configuración" onClick={() => setAccountOpen(true)}><Settings size={18}/></button><button className="avatar-placeholder small account-avatar" aria-label="Abrir cuenta" onClick={() => setAccountOpen(true)}>{accountAvatarPath?<img src={profilePhotoUrl(accountAvatarPath)} alt={profileName}/>:profileName.slice(0,1).toUpperCase()}</button></div>
        </header>

        <div className="content tab-transition" key={tab}>
          {tab === 'discover' && <section className="discover-view">
            <div className="section-heading"><div><div className="eyebrow">CONEXIONES CON SENTIDO</div><h1>Hay personas por <em>descubrir.</em></h1><p>Conoce gente nueva, a tu ritmo y sin presiones.</p></div><button className="outline-btn" onClick={() => setShowFilters(!showFilters)}><SlidersHorizontal size={17}/> Filtros</button></div>
            {showFilters && <div className="filter-panel"><strong>Preferencias de descubrimiento</strong><div className="filter-chips"><button className="chip selected">Cerca de mí</button><button className="chip">Relación</button><button className="chip">Amistad</button><button className="chip">Conocer gente</button></div><small>Los filtros avanzados estarán disponibles cuando conectemos tu cuenta.</small></div>}
            <div className="discover-layout">
              <div className="discover-main">
                {loadingDiscoverProfiles ? <div className="public-profile-empty">Buscando personas reales…</div>
                : discoverError ? <div className="public-profile-empty">{discoverError}</div>
                : discoverProfiles.filter(profile => !realLikedIds.includes(profile.id) && !realPassedIds.includes(profile.id)).length === 0
                  ? <div className="public-profile-empty"><strong>Por ahora no hay más perfiles disponibles.</strong><p>Cuando otras personas mayores de 18 años completen su perfil y activen «Mostrar mi perfil en Descubrir», aparecerán aquí.</p></div>
                  : (() => {
                    const profile = discoverProfiles.find(item => !realLikedIds.includes(item.id) && !realPassedIds.includes(item.id))!
                    const initials = profile.display_name.trim().slice(0, 1).toUpperCase()
                    return <article className="profile-card">
                      <div className="profile-photo" style={{ backgroundImage: "linear-gradient(180deg, rgba(20,12,30,.08) 20%, rgba(12,8,19,.94) 100%)" }}>
                        {profile.avatar_path ? <img className="real-profile-photo" src={profilePhotoUrl(profile.avatar_path)} alt={'Foto de '+profile.display_name}/> : <div className="real-profile-placeholder">{initials}</div>}
                        <span className="online-tag"><span/> Perfil real</span>
                        <div className="photo-info"><div className="profile-name">{profile.display_name}, {profile.age}</div><div className="profile-location"><MapPin size={14}/>{profile.city || "Ubicación no indicada"}</div></div>
                      </div>
                      <div className="profile-details"><p>{profile.bio || "Todavía no ha añadido una presentación."}</p>
                        {profile.interests?.length > 0 && <div className="tag-row">{profile.interests.map(tag => <span className="tag" key={tag}>{tag}</span>)}</div>}
                        {profile.intentions?.length > 0 && <div className="looking-for-row"><small>QUÉ BUSCA</small><div>{profile.intentions.map(item => <span className="looking-for-tag" key={item}>{item}</span>)}</div></div>}
                        {profile.dating_style && <p className="profile-dating-style">{profile.dating_style}</p>}
                        <div className="card-actions"><button className="match-view-profile" onClick={() => { setSelectedPublicProfile(profile); setRequestMessage('') }}>Ver perfil</button><button className="pass-action" onClick={() => setRealPassedIds(old => [...old, profile.id])} aria-label="Pasar este perfil"><X size={23}/></button><button className="like-action" onClick={() => void likeDiscoverProfile(profile)} aria-label="Me gusta"><Heart size={24} fill="currentColor"/></button></div>
                      </div>
                    </article>
                  })()}
              </div>
              <aside className="discover-aside"><div className="aside-title"><Sparkles size={17}/> Una conexión empieza aquí</div><h3>No se trata de deslizar sin parar.</h3><p>Ahora verás perfiles reales que han decidido participar y compartir su información.</p><div className="aside-stat"><div><strong>{realLikedIds.length}</strong><span>Likes enviados</span></div><div><strong>{discoverProfiles.filter(profile => !realLikedIds.includes(profile.id) && !realPassedIds.includes(profile.id)).length}</strong><span>Perfiles disponibles</span></div></div><div className="privacy-note"><LockKeyhole size={17}/><span>Solo mostramos datos de perfil autorizados. Nunca publicamos correo ni fecha de nacimiento completa.</span></div></aside>
            </div>
            <div className="public-preferences-section"><div className="eyebrow">PERSONAS REALES · PREFERENCIAS COMPARTIDAS</div><h2>Qué buscan otras personas</h2><p>Solo mostramos perfiles que han decidido ser visibles y compartir sus gustos o intenciones.</p>{loadingPublicProfiles?<div className="public-profile-empty">Cargando perfiles…</div>:publicPreferenceProfiles.length===0?<div className="public-profile-empty">Todavía no hay perfiles visibles con preferencias compartidas. Cuando otras personas completen su perfil y activen su visibilidad, aparecerán aquí.</div>:<div className="public-preferences-grid">{publicPreferenceProfiles.map(profile=><article className="public-preference-card" key={profile.user_id}><strong>{profile.display_name}</strong>{profile.intentions.length>0&&<div><small>QUÉ BUSCA</small><div className="public-tag-list">{profile.intentions.map(item=><span key={item}>{item}</span>)}</div></div>}{profile.interests.length>0&&<div><small>LE GUSTA</small><div className="public-tag-list">{profile.interests.map(item=><span key={item}>{item}</span>)}</div></div>}{profile.dating_style&&<p>{profile.dating_style}</p>}</article>)}</div>}</div>
          </section>}

          {tab === 'map' && <section><div className="section-heading"><div><div className="eyebrow">CERCA DE TI</div><h1>La ciudad también <em>conecta.</em></h1><p>Explora planes y encuentros compartidos.</p></div><button className="primary-btn" onClick={() => flash('La creación de quedadas llegará en una próxima etapa')}><Plus size={17}/> Crear quedada</button></div><div className="map-placeholder"><div className="map-grid"></div><div className="map-center"><MapPin size={28}/><strong>Málaga</strong><span>Vista de mapa de demostración</span></div><div className="map-pin pin-one"><MapPin/></div><div className="map-pin pin-two"><MapPin/></div><div className="map-pin pin-three"><MapPin/></div><div className="map-disclaimer">Ubicaciones ilustrativas · No representa personas reales</div></div><div className="event-row"><div className="event-icon"><Sparkles/></div><div><strong>Planes por descubrir</strong><p>Próximamente podrás encontrar quedadas públicas y proponer tus propios planes.</p></div></div></section>}

          {tab === 'likes' && <section><div className="section-heading"><div><div className="eyebrow">INTERÉS MUTUO</div><h1>Tus <em>Matches.</em></h1><p>Cuando os gustáis mutuamente, la conexión aparece aquí y queda guardada en tu cuenta.</p></div></div>{loadingMatches ? <div className="public-profile-empty">Cargando tus Matches…</div> : matchesError ? <div className="public-profile-empty">{matchesError}</div> : realMatches.length ? <div className="real-matches-grid">{realMatches.map(match => <article className="real-match-card" key={match.match_id}><div className="real-match-avatar">{discoverProfiles.find(item => item.id === match.other_user_id)?.avatar_path ? <img src={profilePhotoUrl(discoverProfiles.find(item => item.id === match.other_user_id)?.avatar_path)} alt={match.display_name}/> : (match.display_name || '?').slice(0,1).toUpperCase()}</div><div className="real-match-info"><strong>{match.display_name}{match.age ? `, ${match.age}` : ''}</strong><small>{match.city || 'Un nuevo encuentro'}</small><span><Heart size={13} fill="currentColor"/> ¡Os habéis gustado!</span><button className="match-view-profile" onClick={() => void openMatchProfile(match)}>Ver perfil <ChevronRight size={14}/></button></div><div className="real-match-status">Match</div></article>)}</div> : <div className="empty-state"><Heart size={28}/><h3>Aún no tienes Matches</h3><p>Cuando alguien a quien has dado like también te lo dé, aparecerá aquí automáticamente.</p><button className="primary-btn" onClick={() => setTab('discover')}>Seguir descubriendo</button></div>}<div className="sent-likes-note">Likes enviados: <strong>{realLikedIds.length}</strong></div></section>}

          {tab === 'chats' && <section><div className="section-heading"><div><div className="eyebrow">CONVERSACIONES</div><h1>Un hola puede ser <em>el comienzo.</em></h1><p>Tus conversaciones, en un solo lugar.</p></div><div className="coin-balance"><span>🪙 {coins} monedas</span><button onClick={() => setCoinStoreOpen(true)}>Conseguir monedas</button></div></div><div className="request-inbox"><div className="eyebrow">SOLICITUDES DE CONVERSACIÓN</div>{messageRequests.filter(r=>r.status==='pending').length===0?<p className="request-empty">No tienes solicitudes pendientes.</p>:messageRequests.filter(r=>r.status==='pending').map(r=><article className="request-card" key={r.request_id}><div><strong>{r.direction==='received'?r.sender_name:r.recipient_name}</strong><p>{r.initial_message}</p><small>{r.direction==='received'?'Quiere iniciar una conversación contigo':'Esperando respuesta'}</small></div>{r.direction==='received'&&<div className="request-actions"><button disabled={respondingRequestId===r.request_id} onClick={()=>void respondToRequest(r,true)}>Aceptar</button><button disabled={respondingRequestId===r.request_id} onClick={()=>void respondToRequest(r,false)}>Rechazar</button></div>}</article>)}</div><div className="chat-layout"><div className="chat-list">{chats.map(c => <button className={`chat-list-item ${activeChat === c.id ? 'selected' : ''}`} key={c.id} onClick={() => setActiveChat(c.id)}><img src={c.photo} alt=""/><div><strong>{c.name}</strong><small>{c.preview}</small></div><time>{c.time}</time></button>)}</div><div className="chat-window">{active ? <><div className="chat-head"><img src={active.photo} alt=""/><div><strong>{active.name}</strong><small>{chatStatuses[active.id] || 'Conversación de demostración'}</small></div><button className="connection-tools-btn" onClick={() => setConnectionToolsOpen(true)}>Conexión <ChevronRight size={14}/></button>{pendingIntro.includes(active.id) && <button className="reply-demo" onClick={markIntroAnswered}>Simular respuesta · devolver monedas</button>}</div><div className="messages">{active.messages.map((m, i) => <div className={`bubble ${i === active.messages.length - 1 ? 'mine' : ''}`} key={i}>{m}</div>)}</div><div className="inbox-tools"><button onClick={() => addDemoAttachment('😊 Sticker')}>☺️ Sticker</button><button onClick={() => addDemoAttachment('GIF divertido')}>GIF</button><button onClick={() => addDemoAttachment('🎙️ Audio de prueba')}>🎙️ Audio</button><button onClick={startMiniGame}>🎮 Jugar juntos</button><label className="attach-file">＋ Archivo<input type="file" onChange={e => { if (e.target.files?.[0]) addDemoAttachment('📎 ' + e.target.files[0].name) }}/></label></div><form className="message-form" onSubmit={e => { e.preventDefault(); sendMessage() }}><input value={message} onChange={e => setMessage(e.target.value)} disabled={chatStatuses[active.id] === 'Cerrada con respeto'} placeholder={chatStatuses[active.id] === 'Cerrada con respeto' ? 'Conversación cerrada con respeto' : 'Escribe un mensaje…'}/><button className="send-btn" type="submit" disabled={chatStatuses[active.id] === 'Cerrada con respeto'}><Send size={17}/></button></form></> : <div className="chat-empty"><MessageCircle size={30}/><strong>Elige una conversación</strong><span>Selecciona un chat para ver los mensajes.</span></div>}</div></div></section>}

          {tab === 'profile' && <section><div className="section-heading"><div><div className="eyebrow">TU IDENTIDAD</div><h1>Este espacio es <em>tuyo.</em></h1><p>Más adelante podrás completar tu perfil y tus preferencias.</p></div></div><div className="settings-card"><div className="profile-edit-avatar">T</div><div className="profile-edit-fields"><label>Nombre visible<input value={profileName} onChange={e => setProfileName(e.target.value)} maxLength={30}/></label><div className="profile-progress"><span>Perfil de demostración</span><span>Vista previa</span></div><div className="progress-track"><span/></div><p>Los cambios de esta pantalla solo se guardan temporalmente en este navegador.</p></div></div><div className="settings-row"><ShieldCheck/><div><strong>Privacidad y seguridad</strong><small>Controles de cuenta, bloqueo y denuncias.</small></div><ChevronRight/></div><div className="settings-row"><LockKeyhole/><div><strong>Datos y permisos</strong><small>Gestiona la información que compartes.</small></div><ChevronRight/></div></section>}
        </div>
        <footer className="app-footer"><span>UnHolly © 2026</span><span>{isSupabaseConfigured ? 'Servicios conectados' : 'Entorno de demostración · Backend pendiente'}</span><span>Hecho para conectar 💜</span></footer>
      </main>
      {selectedPublicProfile && <div className="settings-backdrop" onClick={() => setSelectedPublicProfile(null)}><section className="report-dialog public-profile-dialog" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}><button type="button" className="icon-btn report-close public-profile-close" aria-label="Cerrar perfil" title="Cerrar" onClick={() => setSelectedPublicProfile(null)}><X size={18}/></button><div className="public-profile-hero">{selectedPublicProfile.avatar_path ? <img className="real-profile-photo" src={profilePhotoUrl(selectedPublicProfile.avatar_path)} alt={'Foto de '+selectedPublicProfile.display_name}/> : <div className="real-profile-placeholder">{selectedPublicProfile.display_name.trim().slice(0,1).toUpperCase()}</div>}<span className="eyebrow">PERFIL · UNHOLLY</span><h2>{selectedPublicProfile.display_name}{selectedPublicProfile.age ? `, ${selectedPublicProfile.age}` : ''}</h2><p><MapPin size={14}/> {selectedPublicProfile.city || 'Ubicación no indicada'}</p></div><div className="public-profile-body"><h3>Sobre mí</h3><p>{selectedPublicProfile.bio || 'Esta persona todavía no ha añadido una presentación.'}</p>{selectedPublicProfile.interests?.length > 0 && <><h3>Mis gustos</h3><div className="tag-row">{selectedPublicProfile.interests.map(tag => <span className="tag" key={tag}>{tag}</span>)}</div></>}{selectedPublicProfile.intentions?.length > 0 && <><h3>Qué estoy buscando</h3><div className="looking-for-row"><div>{selectedPublicProfile.intentions.map(item => <span className="looking-for-tag" key={item}>{item}</span>)}</div></div></>}{selectedPublicProfile.dating_style && <><h3>Mi estilo de cita</h3><p>{selectedPublicProfile.dating_style}</p></>}<section className="public-social-section"><h3>Redes y contenido</h3><div className="public-social-links">{Object.entries(selectedPublicProfile.social_links||{}).filter(([,url])=>!!url).map(([key,url])=><a key={key} href={url} target="_blank" rel="noopener noreferrer">{({instagram:"Instagram",tiktok:"TikTok",youtube:"YouTube",twitch:"Twitch",stream:"Directo / canal",website:"Web"} as Record<string,string>)[key]||key}</a>)}</div>{!Object.values(selectedPublicProfile.social_links||{}).some(Boolean)&&<p className="public-profile-muted">Esta persona todavía no ha compartido enlaces sociales.</p>}</section><div className="request-compose"><h3>Enviar un primer mensaje</h3><p>Tu mensaje llegará como solicitud. Solo habrá Match si esta persona lo acepta.</p><textarea value={requestMessage} onChange={e=>setRequestMessage(e.target.value)} maxLength={500} placeholder="Preséntate con respeto…"/><small>{requestMessage.length}/500 caracteres</small><button type="button" className="primary-btn request-send-button" disabled={sendingRequest||!requestMessage.trim()} onClick={()=>void sendProfileRequest()}>{sendingRequest?'Enviando…':'Enviar solicitud'}</button></div><div className="settings-note"><ShieldCheck size={15}/> Solo se muestra la información que esta persona ha elegido compartir.</div></div></section></div>}
      {connectionToolsOpen && <div className="settings-backdrop" onClick={() => setConnectionToolsOpen(false)}><section className="report-dialog connection-dialog" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}><button className="icon-btn report-close" onClick={() => setConnectionToolsOpen(false)}><X size={18}/></button><span className="eyebrow">UNHOLLY · COMUNICACIÓN CLARA</span><h2>¿Cómo va esta conexión?</h2><p>No siempre surge química, y está bien. Puedes pedir claridad, tomarte un tiempo o despedirte con amabilidad.</p><button className="connection-choice" onClick={askToContinue}><strong>💬 Preguntar si seguimos hablando</strong><small>Envía un mensaje amable, sin presión.</small></button><button className="connection-choice" onClick={() => sendConnectionNote('Me caíste bien, pero ahora necesito tomarme un tiempo. Si me apetece retomar la conversación, te escribiré. Gracias por entenderlo.')}><strong>🌙 Necesito una pausa</strong><small>Deja claro que necesitas espacio.</small></button><div className="connection-divider">O cerrar la conversación con respeto</div><button className="connection-choice" onClick={() => sendConnectionNote('Gracias por la charla y por tu tiempo. No he sentido la conexión que busco, así que prefiero dejarlo aquí. Te deseo lo mejor. 💜',true)}><strong>💜 No siento conexión</strong><small>Despedida breve, sincera y respetuosa.</small></button><button className="connection-choice" onClick={() => sendConnectionNote('Ha sido un gusto conocerte, pero no estoy en un momento para seguir conociendo a alguien. Prefiero ser sincero/a. Cuídate.',true)}><strong>🌱 No estoy disponible ahora</strong><small>Una forma honesta de cerrar sin desaparecer.</small></button><div className="settings-note"><ShieldCheck size={15}/> Nadie está obligado a responder ni a continuar. Si alguien pide espacio, respétalo; si te incomoda, puedes silenciar, bloquear o denunciar.</div></section></div>}{gameOpen && <div className="settings-backdrop" onClick={() => setGameOpen(false)}><section className="report-dialog mini-game-dialog" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}><button className="icon-btn report-close" onClick={() => setGameOpen(false)}><X size={18}/></button><span className="eyebrow">UNHOLLY PLAY · {miniGameQuestions[gameQuestionIndex].topic.toUpperCase()}</span><h2>Reto rompehielos 🎮</h2><p>Una pregunta rápida para conoceros y divertiros. En esta versión de prueba responde tu perfil; el rival es simulado.</p><div className="game-progress">Partida {gamesPlayed + (gameAnswer ? 0 : 1)} de 3 · Recompensas máximas: 30 min por sesión</div><h3 className="game-question">{miniGameQuestions[gameQuestionIndex].q}</h3><div className="game-options">{miniGameQuestions[gameQuestionIndex].options.map(option => <button key={option} disabled={!!gameAnswer} className={gameAnswer===option?'chosen':''} onClick={() => answerMiniGame(option)}>{option}</button>)}</div>{gameResult && <div className="game-result"><strong>{gameResult}</strong><span>Saldo de Premium de prueba: {premiumMinutes} minutos</span><button className="settings-save" onClick={() => setGameOpen(false)}>Volver al chat</button></div>}<div className="settings-note"><Crown size={15}/> Los minutos son una recompensa de demostración, no activan una suscripción real. A futuro, los retos patrocinados y anuncios voluntarios pueden financiar estos premios sin cobrar por jugar.</div></section></div>}{coinStoreOpen && <div className="settings-backdrop" onClick={() => setCoinStoreOpen(false)}><section className="report-dialog coin-store" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}><button className="icon-btn report-close" onClick={() => setCoinStoreOpen(false)}><X size={18}/></button><span className="eyebrow">MONEDERO UNHOLLY</span><h2>Monedas para primeros saludos</h2><p>Los paquetes son una propuesta de precios. Los pagos todavía no están conectados.</p>{[{n:30,p:'0,99 €'},{n:80,p:'1,99 €'},{n:200,p:'3,99 €'}].map(pack => <div className="coin-pack" key={pack.n}><strong>🪙 {pack.n} monedas</strong><span>{pack.p}</span><button onClick={() => flash('Las compras estarán disponibles cuando conectemos pagos seguros.')}>Elegir</button></div>)}<small>Solo se descuentan 5 monedas al enviar un primer saludo. Si la otra persona responde, se devuelven automáticamente cuando el sistema de mensajería esté conectado.</small></section></div>}{reportTarget && <div className="settings-backdrop" onClick={() => setReportTarget(null)}><section className="report-dialog" role="dialog" aria-modal="true" onClick={e => e.stopPropagation()}><button className="icon-btn report-close" onClick={() => setReportTarget(null)}><X size={18}/></button><span className="eyebrow">CENTRO DE SEGURIDAD</span><h2>Denunciar a {reportTarget.name}</h2><p>Elige el motivo. La denuncia es privada y será revisada por moderación.</p>{['Spam o mensajes repetidos','Acoso o intimidación','Contenido sexual no solicitado','Perfil falso o suplantación','Amenazas o comportamiento peligroso','Otro motivo'].map(reason => <button className="report-reason" key={reason} onClick={() => reportPerson(reportTarget, reason)}>{reason}<ChevronRight size={16}/></button>)}<small>No se suspende una cuenta solo por acumular denuncias: se revisan pruebas, gravedad y reincidencia. Los casos graves pueden implicar suspensión o baneo.</small></section></div>}{notice && <div className="toast"><Check size={17}/>{notice}</div>}
      {accountOpen && <AccountSettings onClose={() => setAccountOpen(false)} profileName={profileName} setProfileName={setProfileName} flash={flash} onAvatarChanged={setAccountAvatarPath}/>} 
      <nav className="mobile-nav">{nav.map(item => <button key={item.id} className={tab === item.id ? 'active' : ''} onClick={() => { setTab(item.id); setActiveChat(null) }}><item.icon size={20}/><span>{item.label}</span></button>)}</nav>
    </div>
  )
}

import { AuthGate } from './AuthGate'

export default function App() {
  return <AuthGate><DemoApp /></AuthGate>
}
