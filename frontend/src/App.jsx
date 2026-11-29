import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import heroImage from './assets/hero.png'
import './App.css'

const API = import.meta.env.VITE_API_BASE_URL || '/api/v1'
const imageFallback = heroImage
const mediaUrl = (url) => {
  if (!url) return imageFallback
  if (/^https?:\/\//i.test(url) || url.startsWith('data:')) return url
  const apiOrigin = /^https?:\/\//i.test(API) ? new URL(API).origin : ''
  return `${apiOrigin}${url.startsWith('/') ? url : `/${url}`}`
}

async function api(path, { token, body, ...options } = {}) {
  const isForm = body instanceof FormData
  const response = await fetch(`${API}${path}`, {
    ...options,
    headers: {
      ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  })
  const result = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(result.message || 'Something went wrong. Please try again.')
  return result.data
}

const dateLabel = (value, options = { month: 'short', day: 'numeric', year: 'numeric' }) => value ? new Date(value).toLocaleDateString(undefined, options) : 'Date to be announced'
const fullDate = (value) => value ? new Date(value).toLocaleString(undefined, { month: 'long', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''
const moneylessCount = (value) => Number(value || 0).toLocaleString()

function Icon({ name, size = 18 }) {
  const paths = {
    grid: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,
    ticket: <><path d="M4 7V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a3 3 0 0 0 0 6v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a3 3 0 0 0 0-6Z"/><path d="M13 5v2m0 4v2m0 4v2"/></>,
    plus: <><path d="M12 5v14M5 12h14"/></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
    search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
    map: <><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    arrow: <><path d="M5 12h14m-7-7 7 7-7 7"/></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></>,
    check: <path d="m5 12 4 4L19 6"/>,
    menu: <><path d="M4 6h16M4 12h16M4 18h16"/></>,
    shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z"/><path d="m9 12 2 2 4-4"/></>,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function App() {
  const [now] = useState(() => new Date())
  const [token, setToken] = useState(() => localStorage.getItem('campussphere-token'))
  const [user, setUser] = useState(() => { try { return JSON.parse(localStorage.getItem('campussphere-user')) } catch { return null } })
  const [authMode, setAuthMode] = useState('login')
  const [authRole, setAuthRole] = useState('student')
  const [authBusy, setAuthBusy] = useState(false)
  const [view, setView] = useState('overview')
  const [menuOpen, setMenuOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState(null)
  const [events, setEvents] = useState([])
  const [registrations, setRegistrations] = useState([])
  const [dashboard, setDashboard] = useState({})
  const [users, setUsers] = useState([])
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All events')
  const [modal, setModal] = useState(null)
  const [attendees, setAttendees] = useState(null)
  const [ticketCode, setTicketCode] = useState('')
  const [checkInMessage, setCheckInMessage] = useState('')

  const flash = (message, kind = 'success') => {
    setNotice({ message, kind })
    window.setTimeout(() => setNotice(null), 3800)
  }

  const refresh = useCallback(async () => {
    if (!token || !user) return
    setLoading(true)
    try {
      const [summary, eventResult] = await Promise.all([
        api('/dashboard/summary', { token }),
        api(user.role === 'admin' ? '/events/admin/all' : user.role === 'organizer' ? '/events/mine' : `/events?limit=40${search ? `&search=${encodeURIComponent(search)}` : ''}`, { token }),
      ])
      setDashboard(summary || {})
      setEvents(eventResult.events || [])
      if (user.role === 'student') {
        const mine = await api('/registrations/mine', { token })
        setRegistrations(mine.registrations || [])
      } else if (user.role === 'admin') {
        const result = await api('/admin/users', { token })
        setUsers(result.users || [])
      }
    } catch (error) {
      flash(error.message, 'error')
    } finally { setLoading(false) }
  }, [token, user, search])

  useEffect(() => {
    const handle = window.setTimeout(() => refresh(), 0)
    return () => window.clearTimeout(handle)
  }, [refresh])
  useEffect(() => {
    if (!token || !user) return
    api('/auth/me', { token }).then(({ user: current }) => {
      setUser(current)
      localStorage.setItem('campussphere-user', JSON.stringify(current))
    }).catch(() => signOut())
  // Validate the saved session once when the app mounts.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const categories = useMemo(() => ['All events', ...new Set(events.map((event) => event.category).filter(Boolean))], [events])
  const visibleEvents = useMemo(() => events.filter((event) => (category === 'All events' || event.category === category)
    && (!search || `${event.title} ${event.description} ${event.category} ${event.venue}`.toLowerCase().includes(search.toLowerCase()))), [events, category, search])

  function saveSession(data) {
    setToken(data.token); setUser(data.user)
    localStorage.setItem('campussphere-token', data.token)
    localStorage.setItem('campussphere-user', JSON.stringify(data.user))
    setView('overview')
  }

  function signOut() {
    localStorage.removeItem('campussphere-token'); localStorage.removeItem('campussphere-user')
    setToken(null); setUser(null); setEvents([]); setRegistrations([]); setDashboard({}); setView('overview')
  }

  async function submitAuth(event) {
    event.preventDefault(); setAuthBusy(true)
    const form = new FormData(event.currentTarget)
    const body = Object.fromEntries(form.entries())
    if (authMode === 'register') body.role = authRole
    try {
      const result = await api(`/auth/${authMode === 'register' ? 'register' : 'login'}`, { method: 'POST', body })
      saveSession(result); flash(authMode === 'register' ? 'Your CampusSphere account is ready.' : 'Welcome back.')
    } catch (error) { flash(error.message, 'error') }
    finally { setAuthBusy(false) }
  }

  async function registerFor(eventItem) {
    if (!user) { flash('Sign in as a student to reserve your place.', 'error'); return }
    try { await api(`/registrations/${eventItem._id}`, { method: 'POST', token }); flash('You’re in! Your QR ticket is ready.'); await refresh() }
    catch (error) { flash(error.message, 'error') }
  }

  async function cancelRegistration(registration) {
    try { await api(`/registrations/${registration.event._id}`, { method: 'DELETE', token }); flash('Your registration was cancelled.'); await refresh() }
    catch (error) { flash(error.message, 'error') }
  }

  async function submitEvent(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const id = form.get('eventId'); form.delete('eventId')
    try {
      await api(id ? `/events/${id}` : '/events', { method: id ? 'PATCH' : 'POST', token, body: form })
      setModal(null); flash(id ? 'Event updated and sent for approval.' : 'Event submitted for admin approval.'); await refresh()
    } catch (error) { flash(error.message, 'error') }
  }

  async function deleteEvent(eventItem) {
    if (!window.confirm(`Delete “${eventItem.title}” and its registrations?`)) return
    try { await api(`/events/${eventItem._id}`, { method: 'DELETE', token }); flash('Event deleted.'); await refresh() }
    catch (error) { flash(error.message, 'error') }
  }

  async function reviewEvent(eventItem, decision) {
    try { await api(`/events/${eventItem._id}/review`, { method: 'PATCH', token, body: { decision } }); flash(`Event ${decision === 'approve' ? 'approved' : 'rejected'}.`); await refresh() }
    catch (error) { flash(error.message, 'error') }
  }

  async function showAttendees(eventItem) {
    try { const data = await api(`/events/${eventItem._id}/attendees`, { token }); setAttendees(data) }
    catch (error) { flash(error.message, 'error') }
  }

  async function updateUser(userItem, changes) {
    try { await api(`/admin/users/${userItem._id}`, { method: 'PATCH', token, body: changes }); flash('Account updated.'); await refresh() }
    catch (error) { flash(error.message, 'error') }
  }

  async function checkIn(event) {
    event.preventDefault(); setCheckInMessage('')
    try { const result = await api('/registrations/check-in', { method: 'POST', token, body: { ticketCode } }); setCheckInMessage(`Checked in ${result.attendee.name} for ${result.event.title}.`); setTicketCode('') }
    catch (error) { setCheckInMessage(error.message) }
  }

  const navItems = user?.role === 'admin'
    ? [['overview', 'Overview', 'grid'], ['events', 'Event review', 'calendar'], ['people', 'People', 'users']]
    : user?.role === 'organizer'
      ? [['overview', 'Overview', 'grid'], ['events', 'My events', 'calendar'], ['checkin', 'Ticket check-in', 'ticket']]
      : [['overview', 'Overview', 'grid'], ['events', 'Discover events', 'calendar'], ['tickets', 'My tickets', 'ticket']]

  if (!token || !user) return <AuthScreen now={now} mode={authMode} setMode={setAuthMode} role={authRole} setRole={setAuthRole} busy={authBusy} onSubmit={submitAuth} />

  const titleMap = { overview: 'Overview', events: user.role === 'admin' ? 'Event review' : user.role === 'organizer' ? 'My events' : 'Discover events', tickets: 'My tickets', people: 'People', checkin: 'Ticket check-in' }

  return <div className="app-shell">
    <aside className={`sidebar ${menuOpen ? 'sidebar-open' : ''}`}>
      <a className="brand" href="#home" onClick={(e) => { e.preventDefault(); setView('overview') }}><span className="brand-mark">C<span>•</span></span><span>campus<span className="brand-light">sphere</span><small>EVENTS, CONNECTED</small></span></a>
      <div className="workspace-label">WORKSPACE</div>
      <nav className="side-nav">{navItems.map(([key, label, icon]) => <button key={key} className={`nav-item ${view === key ? 'active' : ''}`} onClick={() => { setView(key); setMenuOpen(false) }}><Icon name={icon}/><span>{label}</span>{key === 'events' && user.role === 'admin' && dashboard.stats?.pendingEvents > 0 && <i className="nav-count">{dashboard.stats.pendingEvents}</i>}</button>)}</nav>
      {user.role === 'organizer' && <div className="sidebar-tip"><div className="tip-icon"><Icon name="plus"/></div><strong>Have something to share?</strong><p>Bring your campus community together with a new event.</p><button onClick={() => setModal({ type: 'event' })}>Create an event <Icon name="arrow" size={15}/></button></div>}
      <div className="sidebar-bottom"><div className="sidebar-help"><span className="help-dot"/> All systems operational</div><button className="profile-row" onClick={signOut}><span className="avatar">{user.name?.slice(0, 1).toUpperCase()}</span><span className="profile-copy"><strong>{user.name}</strong><small>{user.role}</small></span><Icon name="logout" size={17}/></button></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><button className="mobile-menu icon-button" onClick={() => setMenuOpen(!menuOpen)} aria-label="Toggle navigation"><Icon name="menu"/></button><div className="breadcrumb">CampusSphere <span>/</span> <strong>{titleMap[view]}</strong></div><div className="topbar-right"><span className="today-label">{now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</span><span className="top-avatar">{user.name?.slice(0, 1).toUpperCase()}</span></div></header>
      <section className="page-content">
        {view === 'overview' && <Overview now={now} user={user} dashboard={dashboard} events={events} registrations={registrations} setView={setView} openEvent={setModal} openAttendees={showAttendees} />}
        {view === 'events' && <EventsView user={user} events={visibleEvents} allEvents={events} registrationIds={registrations.map((item) => item.event?._id)} categories={categories} category={category} setCategory={setCategory} search={search} setSearch={setSearch} openEvent={setModal} register={registerFor} create={() => setModal({ type: 'event' })} edit={(eventItem) => setModal({ type: 'event', event: eventItem })} remove={deleteEvent} attendees={showAttendees} review={reviewEvent} loading={loading} />}
        {view === 'tickets' && <TicketsView registrations={registrations} cancel={cancelRegistration} />}
        {view === 'people' && <PeopleView users={users} updateUser={updateUser} />}
        {view === 'checkin' && <CheckInView ticketCode={ticketCode} setTicketCode={setTicketCode} onSubmit={checkIn} message={checkInMessage} />}
      </section>
    </main>
    {notice && <div className={`toast ${notice.kind}`}><span>{notice.kind === 'success' ? '✓' : '!'}</span>{notice.message}<button onClick={() => setNotice(null)}>×</button></div>}
    {modal?.type === 'event' && <EventModal event={modal.event} close={() => setModal(null)} onSubmit={submitEvent} />}
    {modal?.type === 'details' && <EventDetails event={modal.event} close={() => setModal(null)} register={registerFor} user={user} />}
    {attendees && <AttendeesModal data={attendees} close={() => setAttendees(null)} />}
  </div>
}

function AuthScreen({ now, mode, setMode, role, setRole, busy, onSubmit }) {
  return <main className="auth-page"><div className="auth-visual"><a className="brand auth-brand" href="#home"><span className="brand-mark">C<span>•</span></span><span>campus<span className="brand-light">sphere</span><small>EVENTS, CONNECTED</small></span></a><div className="visual-copy"><div className="eyebrow"><span/> YOUR CAMPUS, IN MOTION</div><h1>Make room for<br/>what <em>moves you.</em></h1><p>Discover the moments, people, and ideas that make campus life unforgettable.</p><div className="visual-event"><div className="visual-event-image"/><div><span>COMING TO CAMPUS</span><strong>Ideas worth sharing.</strong><small>Meet. Make. Belong.</small></div><b>✦</b></div><div className="visual-foot"><div className="avatar-stack"><i>J</i><i>M</i><i>A</i><i>+</i></div><span>Made for your campus community</span></div></div><div className="visual-glow glow-one"/><div className="visual-glow glow-two"/></div><div className="auth-panel"><div className="auth-top"><span>Already part of the community?</span><button onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'Create account' : 'Sign in'}</button></div><form className="auth-form" onSubmit={onSubmit}><span className="form-kicker">{mode === 'login' ? 'WELCOME BACK' : 'GET STARTED'}</span><h2>{mode === 'login' ? 'Sign in to CampusSphere' : 'Join your campus community'}</h2><p>{mode === 'login' ? 'Pick up where your campus life left off.' : 'Your next favorite campus moment starts here.'}</p>{mode === 'register' && <><label>I’m joining as</label><div className="role-picker"><button type="button" className={role === 'student' ? 'selected' : ''} onClick={() => setRole('student')}>🎓 <span>Student</span></button><button type="button" className={role === 'organizer' ? 'selected' : ''} onClick={() => setRole('organizer')}>✦ <span>Organizer</span></button></div><label htmlFor="name">Full name</label><input id="name" name="name" placeholder="Your name" minLength="2" required autoComplete="name"/> </>}<label htmlFor="email">Email address</label><input id="email" name="email" type="email" placeholder="you@university.edu" required autoComplete="email"/><label htmlFor="password">Password</label><input id="password" name="password" type="password" placeholder={mode === 'register' ? 'At least 8 characters' : 'Enter your password'} minLength={mode === 'register' ? 8 : undefined} required autoComplete={mode === 'login' ? 'current-password' : 'new-password'}/><button className="button-primary auth-submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Create account'} <Icon name="arrow" size={17}/></button><div className="secure-note"><Icon name="shield" size={15}/> Your information is securely protected</div><div className="auth-switch">{mode === 'login' ? 'New to CampusSphere?' : 'Already have an account?'} <button type="button" onClick={() => setMode(mode === 'login' ? 'register' : 'login')}>{mode === 'login' ? 'Create an account' : 'Sign in'}</button></div></form><div className="auth-copyright">© {now.getFullYear()} CampusSphere <span>•</span> A better kind of campus life</div></div></main>
}

function Overview({ now, user, dashboard, events, registrations, setView, openEvent, openAttendees }) {
  const stats = dashboard.stats || {}
  const greeting = now.getHours() < 12 ? 'Good morning' : now.getHours() < 18 ? 'Good afternoon' : 'Good evening'
  const statCards = user.role === 'student'
    ? [['Your registrations', stats.registeredEvents, 'ticket', 'purple'], ['Events to explore', stats.upcomingEvents, 'calendar', 'blue']]
    : user.role === 'organizer'
      ? [['Events created', stats.totalEvents, 'calendar', 'purple'], ['Total registrations', stats.totalRegistrations, 'users', 'blue'], ['Published events', stats.publishedEvents, 'check', 'green'], ['Awaiting review', stats.pendingEvents, 'clock', 'amber']]
      : [['Students', stats.students, 'users', 'purple'], ['Organizers', stats.organizers, 'shield', 'blue'], ['All events', stats.events, 'calendar', 'green'], ['Needs review', stats.pendingEvents, 'clock', 'amber']]
  const recentStudentEvents = registrations.filter((r) => r.event?.status === 'published').slice(0, 3)
  const featured = events.filter((event) => event.status === 'published').slice(0, 3)
  const studentRegisteredIds = new Set(registrations.map((item) => item.event?._id))
  return <>
    <div className="welcome-row"><div><div className="eyebrow muted">YOUR CAMPUS, YOUR COMMUNITY</div><h1>{greeting}, {user.name?.split(' ')[0]} <span className="wave">✦</span></h1><p>{user.role === 'student' ? 'There’s always something happening around you.' : user.role === 'organizer' ? 'Here’s what’s happening with your events.' : 'Here’s the pulse of your campus community.'}</p></div>{user.role === 'organizer' && <button className="button-primary" onClick={() => openEvent({ type: 'event' })}><Icon name="plus"/> Create event</button>}</div>
    <div className={`stats-grid count-${statCards.length}`}>{statCards.map(([label, value, icon, color]) => <div className="stat-card" key={label}><div className={`stat-icon ${color}`}><Icon name={icon}/></div><div className="stat-label">{label}</div><strong className="stat-value">{moneylessCount(value)}</strong><span className="stat-caption">{user.role === 'admin' && label === 'Needs review' && value ? 'Requires your attention' : 'Across CampusSphere'}</span></div>)}</div>
    {user.role === 'admin' ? <><div className="section-heading"><div><span className="eyebrow muted">KEEP THINGS MOVING</span><h2>Needs your attention</h2></div><button className="text-link" onClick={() => setView('events')}>Review events <Icon name="arrow" size={16}/></button></div><div className="attention-card"><div className="attention-icon"><Icon name="clock" size={22}/></div><div><strong>{stats.pendingEvents ? `${stats.pendingEvents} event${stats.pendingEvents === 1 ? '' : 's'} waiting for review` : 'You’re all caught up'}</strong><p>Review submissions to help students find great campus experiences.</p></div><button onClick={() => setView('events')}>Open review queue <Icon name="arrow" size={15}/></button></div><div className="section-heading"><div><span className="eyebrow muted">CAMPUSSPHERE</span><h2>Platform snapshot</h2></div></div><div className="snapshot-grid"><div><span>Registrations</span><strong>{moneylessCount(stats.registrations)}</strong></div><div><span>Events on platform</span><strong>{moneylessCount(stats.events)}</strong></div><div><span>Community members</span><strong>{moneylessCount(Number(stats.students || 0) + Number(stats.organizers || 0))}</strong></div></div></> : user.role === 'organizer' ? <><div className="section-heading"><div><span className="eyebrow muted">YOUR PROGRAMMING</span><h2>Event performance</h2></div><button className="text-link" onClick={() => setView('events')}>Manage events <Icon name="arrow" size={16}/></button></div><div className="performance-panel">{events.length ? events.slice(0, 5).map((event) => <div className="performance-row" key={event._id}><div className="performance-name"><span className={`status-dot ${event.status}`}/><strong>{event.title}</strong><small>{event.status}</small></div><div className="bar-track"><span style={{ width: `${Math.min(100, Math.max(4, (event.registrationCount / Math.max(event.capacity, 1)) * 100))}%` }}/></div><span className="performance-count">{event.registrationCount || 0}<small> / {event.capacity}</small></span><button className="mini-button" onClick={() => openAttendees(event)} aria-label={`View ${event.title} attendees`}><Icon name="users" size={16}/></button></div>) : <Empty title="Your next big event starts here" text="Create an event and invite your campus community."/>}</div><div className="section-heading"><div><span className="eyebrow muted">QUICK ACTION</span><h2>Check in attendees</h2></div><button className="text-link" onClick={() => setView('checkin')}>Open check-in <Icon name="arrow" size={16}/></button></div></> : <><div className="section-heading"><div><span className="eyebrow muted">YOUR NEXT UP</span><h2>Registered events</h2></div><button className="text-link" onClick={() => setView('tickets')}>View your tickets <Icon name="arrow" size={16}/></button></div>{recentStudentEvents.length ? <div className="registered-preview">{recentStudentEvents.map((reg) => <div className="registered-row" key={reg._id}><div className="date-tile"><b>{new Date(reg.event.startsAt).getDate()}</b><span>{new Date(reg.event.startsAt).toLocaleDateString(undefined, { month: 'short' })}</span></div><div className="registered-copy"><strong>{reg.event.title}</strong><span><Icon name="map" size={14}/> {reg.event.venue}</span></div><div className="ticket-ready"><span/> Ticket ready</div><button className="mini-button" onClick={() => setView('tickets')}><Icon name="arrow" size={16}/></button></div>)}</div> : <Empty title="Your calendar is wide open" text="Find something that sparks your curiosity and save your spot." action="Explore events" onAction={() => setView('events')}/>}<div className="section-heading"><div><span className="eyebrow muted">HAPPENING AROUND YOU</span><h2>Don’t miss these</h2></div><button className="text-link" onClick={() => setView('events')}>Explore all events <Icon name="arrow" size={16}/></button></div>{featured.length ? <div className="event-grid">{featured.map((event, index) => <EventCard key={event._id} event={event} index={index} onOpen={() => openEvent({ type: 'details', event })} registered={studentRegisteredIds.has(event._id)}/>)}</div> : <Empty title="The next campus moment is waiting" text="Check back soon for newly published events."/>}</>}
  </>
}

function EventsView({ user, events, allEvents, registrationIds = [], categories, category, setCategory, search, setSearch, openEvent, register, create, edit, remove, attendees, review, loading }) {
  const registeredIds = new Set(registrationIds)
  const admin = user.role === 'admin'; const organizer = user.role === 'organizer'
  const publicEvents = !admin && !organizer
  return <><div className="welcome-row page-title-row"><div><div className="eyebrow muted">{admin ? 'KEEP THE CAMPUS CALENDAR GREAT' : organizer ? 'YOUR CAMPUS PROGRAMMING' : 'FIND YOUR PEOPLE'}</div><h1>{admin ? 'Event review' : organizer ? 'Your events' : 'Find your next thing.'}</h1><p>{admin ? 'Review and approve events submitted by campus organizers.' : organizer ? 'Create, publish, and track your campus gatherings.' : 'From late-night ideas to big-stage energy, it all starts here.'}</p></div>{organizer && <button className="button-primary" onClick={create}><Icon name="plus"/> Create event</button>}</div>
    {admin && <div className="admin-tabs"><span>All submissions <b>{allEvents.length}</b></span><span>Pending <b>{allEvents.filter((e) => e.status === 'pending').length}</b></span><span>Published <b>{allEvents.filter((e) => e.status === 'published').length}</b></span></div>}
    {publicEvents && <div className="discover-tools"><div className="search-wrap"><Icon name="search"/><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search events, categories, places…"/></div><div className="category-pills">{categories.map((item) => <button key={item} className={category === item ? 'selected' : ''} onClick={() => setCategory(item)}>{item}</button>)}</div></div>}
    {loading ? <div className="loading-state"><span className="spinner"/> Finding your events…</div> : !events.length ? <Empty title={admin ? 'No events in this queue' : organizer ? 'Your event calendar is ready' : 'No events found'} text={admin ? 'New submissions from organizers will appear here.' : organizer ? 'Create your first event and submit it for campus approval.' : 'Try another search, or check back as new events are published.'} action={organizer ? 'Create an event' : undefined} onAction={organizer ? create : undefined}/> : organizer || admin ? <div className="management-list">{events.map((event) => <div className="management-card" key={event._id}><img src={mediaUrl(event.imageUrl)} alt=""/><div className="management-copy"><div className="event-meta"><span>{event.category}</span><i className={`status-label ${event.status}`}>{event.status}</i></div><h3>{event.title}</h3><p><Icon name="calendar" size={14}/> {fullDate(event.startsAt)} <span>·</span> <Icon name="map" size={14}/> {event.venue}</p><small>{event.registrationCount || 0} / {event.capacity} registrations{event.organizer?.name ? ` · by ${event.organizer.name}` : ''}</small>{event.rejectionReason && <small className="reject-reason">Note: {event.rejectionReason}</small>}</div><div className="management-actions">{admin ? event.status === 'pending' ? <><button className="button-small approve" onClick={() => review(event, 'approve')}><Icon name="check" size={14}/> Approve</button><button className="button-small reject" onClick={() => review(event, 'reject')}>Reject</button></> : <button className="button-small reject" onClick={() => remove(event)}>Delete</button> : <><button className="button-small" onClick={() => attendees(event)}>Attendees</button><button className="icon-button" onClick={() => edit(event)} aria-label="Edit event">✎</button><button className="icon-button danger-icon" onClick={() => remove(event)} aria-label="Delete event">×</button></>}</div></div>)}</div> : <div className="event-grid">{events.map((event, index) => <EventCard key={event._id} event={event} index={index} onOpen={() => openEvent({ type: 'details', event })} register={register} registered={registeredIds.has(event._id)}/>)}</div>}
  </>
}

function EventCard({ event, index = 0, onOpen, register, registered = false }) {
  const colors = ['violet', 'blue', 'orange', 'green']
  return <article className="event-card"><button className={`event-image ${colors[index % colors.length]}`} onClick={onOpen} aria-label={`View ${event.title}`}><img src={mediaUrl(event.imageUrl)} alt=""/><span className="event-category">{event.category}</span><span className="image-date"><b>{new Date(event.startsAt).getDate()}</b><small>{new Date(event.startsAt).toLocaleDateString(undefined, { month: 'short' }).toUpperCase()}</small></span></button><div className="event-card-body"><div className="event-date-line"><Icon name="calendar" size={14}/>{dateLabel(event.startsAt)} <span>·</span> {new Date(event.startsAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</div><button className="event-title-button" onClick={onOpen}><h3>{event.title}</h3></button><div className="event-place"><Icon name="map" size={14}/>{event.venue}</div><p className="event-description">{event.description}</p><div className="event-card-footer"><span>{Math.max(0, event.capacity - (event.registrationCount || 0))} spots left</span><button disabled={registered || (event.capacity <= event.registrationCount)} onClick={register || onOpen}>{registered ? 'You’re registered' : event.capacity <= event.registrationCount ? 'Event full' : register ? 'Save my spot' : 'Explore event'} {!registered && <Icon name="arrow" size={14}/>}</button></div></div></article>
}

function TicketsView({ registrations, cancel }) {
  return <><div className="welcome-row page-title-row"><div><div className="eyebrow muted">YOUR CAMPUS PLANS</div><h1>Your tickets</h1><p>Your plans, all in one place. Show your QR at the door.</p></div></div>{registrations.length ? <div className="ticket-list">{registrations.map((registration) => <article className="ticket-card" key={registration._id}><div className="ticket-main"><img src={mediaUrl(registration.event?.imageUrl)} alt=""/><div className="ticket-info"><span className="eyebrow muted">{registration.event?.category}</span><h3>{registration.event?.title || 'Event removed'}</h3><span><Icon name="calendar" size={15}/>{fullDate(registration.event?.startsAt)}</span><span><Icon name="map" size={15}/>{registration.event?.venue}</span><small>Hosted by {registration.event?.organizer?.name || 'Campus organizer'}</small>{!registration.checkedInAt && registration.event?.startsAt > new Date().toISOString() && <button className="cancel-link" onClick={() => cancel(registration)}>Cancel registration</button>}</div></div><div className="ticket-stub"><img src={registration.qrDataUrl} alt={`QR ticket for ${registration.event?.title}`}/><span>SCAN AT ENTRY</span><code>{registration.ticketCode?.slice(0, 8).toUpperCase()}</code></div></article>)}</div> : <Empty title="Your next great memory is out there" text="Register for an event and your ticket will show up here."/>}</>
}

function PeopleView({ users, updateUser }) {
  return <><div className="welcome-row page-title-row"><div><div className="eyebrow muted">CAMPUS COMMUNITY</div><h1>People</h1><p>Manage student and organizer access on the platform.</p></div><span className="user-count">{users.length} accounts</span></div><div className="people-table"><div className="people-head"><span>Member</span><span>Role</span><span>Joined</span><span>Access</span><span>Manage</span></div>{users.map((person) => <div className="people-row" key={person._id}><div className="person-cell"><span className="avatar">{person.name?.slice(0, 1)}</span><span><b>{person.name}</b><small>{person.email}</small></span></div><select value={person.role} onChange={(e) => updateUser(person, { role: e.target.value })} aria-label={`Role for ${person.name}`}><option value="student">Student</option><option value="organizer">Organizer</option><option value="admin">Admin</option></select><span className="joined-date">{dateLabel(person.createdAt)}</span><span className={`access-pill ${person.active ? 'on' : 'off'}`}>{person.active ? 'Active' : 'Inactive'}</span><button className="small-text-button" onClick={() => updateUser(person, { active: !person.active })}>{person.active ? 'Deactivate' : 'Activate'}</button></div>)}</div></>
}

function CheckInView({ ticketCode, setTicketCode, onSubmit, message }) {
  const [scanning, setScanning] = useState(false)
  const [scanError, setScanError] = useState('')
  const videoRef = useRef(null)
  useEffect(() => {
    if (!scanning) return undefined
    let stream
    let frame
    let stopped = false
    const start = async () => {
      if (!('BarcodeDetector' in window) || !navigator.mediaDevices?.getUserMedia) {
        setScanError('Camera QR scanning is unavailable in this browser. Use a QR scanner keyboard or enter the ticket code.')
        setScanning(false)
        return
      }
      try {
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] })
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } } })
        if (stopped) { stream.getTracks().forEach((track) => track.stop()); return }
        videoRef.current.srcObject = stream
        await videoRef.current.play()
        const scanFrame = async () => {
          if (stopped || !videoRef.current) return
          try {
            const codes = await detector.detect(videoRef.current)
            if (codes[0]?.rawValue) { setTicketCode(codes[0].rawValue); setScanning(false); return }
          } catch { /* Keep scanning while the camera adjusts. */ }
          frame = requestAnimationFrame(scanFrame)
        }
        scanFrame()
      } catch {
        setScanError('Camera access was unavailable. Check browser permissions or enter the ticket code.')
        setScanning(false)
      }
    }
    start()
    return () => { stopped = true; cancelAnimationFrame(frame); stream?.getTracks().forEach((track) => track.stop()) }
  }, [scanning, setTicketCode])
  return <><div className="welcome-row page-title-row"><div><div className="eyebrow muted">EVENT DAY</div><h1>Ticket check-in</h1><p>Verify a ticket code to welcome your attendee. Use your camera, a QR scanner, or enter it below.</p></div></div><div className="checkin-panel"><div className="checkin-icon"><Icon name="ticket" size={28}/></div><h2>Ready at the door?</h2><p>Scan the attendee’s QR ticket or enter the ticket code below.</p>{scanning && <video className="scanner-video" ref={videoRef} muted playsInline/>}{scanError && <p className="scan-error">{scanError}</p>}<button type="button" className="button-secondary scan-button" onClick={() => { setScanError(''); setScanning(!scanning) }}>{scanning ? 'Stop camera' : 'Scan QR with camera'}</button><form onSubmit={onSubmit}><label htmlFor="ticketCode">Ticket code</label><div className="checkin-input"><input id="ticketCode" value={ticketCode} onChange={(e) => setTicketCode(e.target.value)} placeholder="Paste or scan ticket code" required/><button className="button-primary">Verify ticket <Icon name="arrow" size={16}/></button></div></form>{message && <div className={`checkin-result ${message.includes('complete') ? 'success' : 'error'}`}>{message}</div>}<div className="checkin-foot"><Icon name="shield" size={16}/> Each ticket can only be checked in once.</div></div></>
}

function EventModal({ event, close, onSubmit }) {
  const inputDate = (value) => {
    if (!value) return ''
    const date = new Date(value)
    return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
  }
  return <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && close()}><div className="modal-card event-form-modal"><div className="modal-heading"><div><span className="eyebrow muted">CAMPUS PROGRAMMING</span><h2>{event ? 'Edit event' : 'Create an event'}</h2><p>Events are sent to an admin for approval before appearing publicly.</p></div><button className="icon-button" onClick={close}>×</button></div><form onSubmit={onSubmit} className="event-form"><input type="hidden" name="eventId" value={event?._id || ''}/><label>Event title<input name="title" defaultValue={event?.title} placeholder="e.g. Spring Arts Night" required maxLength="140"/></label><div className="form-two"><label>Category<input name="category" defaultValue={event?.category} placeholder="Arts & culture" required/></label><label>Venue<input name="venue" defaultValue={event?.venue} placeholder="Student Union Hall" required/></label></div><label>Description<textarea name="description" defaultValue={event?.description} placeholder="Tell students what makes this event special…" rows="4" required maxLength="5000"/></label><div className="form-two"><label>Starts at<input type="datetime-local" name="startsAt" defaultValue={inputDate(event?.startsAt)} required/></label><label>Ends at<input type="datetime-local" name="endsAt" defaultValue={inputDate(event?.endsAt)} required/></label></div><div className="form-two"><label>Registration deadline<input type="datetime-local" name="registrationDeadline" defaultValue={inputDate(event?.registrationDeadline)}/></label><label>Capacity<input type="number" name="capacity" min="1" defaultValue={event?.capacity || 100} required/></label></div><label className="file-label">Event image <input name="image" type="file" accept="image/png,image/jpeg,image/webp,image/gif"/><small>JPG, PNG, WEBP, or GIF · max 5MB</small></label><div className="modal-actions"><button type="button" className="button-quiet" onClick={close}>Cancel</button><button className="button-primary">{event ? 'Save changes' : 'Submit for approval'} <Icon name="arrow" size={16}/></button></div></form></div></div>
}

function EventDetails({ event, close, register, user }) {
  return <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && close()}><article className="modal-card details-modal"><button className="icon-button details-close" onClick={close}>×</button><img className="details-image" src={mediaUrl(event.imageUrl)} alt=""/><div className="details-copy"><span className="event-category-inline">{event.category}</span><h2>{event.title}</h2><p className="details-description">{event.description}</p><div className="details-facts"><span><Icon name="calendar"/><b>{fullDate(event.startsAt)}</b></span><span><Icon name="map"/><b>{event.venue}</b></span><span><Icon name="users"/><b>{Math.max(0, event.capacity - event.registrationCount)} spots remaining</b></span><span><Icon name="shield"/><b>Hosted by {event.organizer?.name || 'CampusSphere organizer'}</b></span></div><div className="modal-actions"><small>{event.registrationDeadline ? `Register by ${dateLabel(event.registrationDeadline)}` : 'Free campus event'}</small><button className="button-primary" onClick={() => { register(event); close() }} disabled={user.role !== 'student'}>{user.role === 'student' ? 'Register now' : 'Student access required'} <Icon name="arrow" size={16}/></button></div></div></article></div>
}

function AttendeesModal({ data, close }) {
  return <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && close()}><div className="modal-card attendee-modal"><div className="modal-heading"><div><span className="eyebrow muted">EVENT ATTENDEES</span><h2>{data.event.title}</h2><p>{data.attendees.length} registered · {data.attendees.filter((a) => a.checkedInAt).length} checked in</p></div><button className="icon-button" onClick={close}>×</button></div><div className="attendee-list">{data.attendees.length ? data.attendees.map((attendee) => <div className="attendee-row" key={attendee.id}><span className="avatar">{attendee.student?.name?.slice(0, 1)}</span><span><b>{attendee.student?.name}</b><small>{attendee.student?.email}</small></span><span className={`access-pill ${attendee.checkedInAt ? 'on' : 'off'}`}>{attendee.checkedInAt ? 'Checked in' : 'Registered'}</span></div>) : <Empty title="No one has registered yet" text="Attendees will appear here as they sign up."/>}</div></div></div>
}

function Empty({ title, text, action, onAction }) {
  return <div className="empty-state"><div className="empty-mark"><Icon name="calendar" size={22}/></div><h3>{title}</h3><p>{text}</p>{action && <button className="button-secondary" onClick={onAction}>{action} <Icon name="arrow" size={15}/></button>}</div>
}

export default App
