import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Activity, Bell, BookOpen, CalendarDays, ChartNoAxesCombined, ChevronDown, CircleHelp, ClipboardCheck, LayoutDashboard, Users, Settings, ShieldCheck, LogOut, MoreHorizontal } from 'lucide-react'
import { isSupabaseConfigured, supabase } from './lib/supabase'
import PeopleCentres from './components/PeopleCentres'
import ProgrammeYears from './components/ProgrammeYears'
import CoordinatorTransfers from './components/CoordinatorTransfers'
import Events from './components/Events'
import Notifications from './components/Notifications'
import CoordinatorTasks from './components/CoordinatorTasks'
import Assignments from './components/Assignments'
import AssignmentWork from './components/AssignmentWork'
import TeachingReviews from './components/TeachingReviews'
import BiblePlans from './components/BiblePlans'
import BibleReader from './components/BibleReader'
import MyGroup from './components/MyGroup'
import MyProfile from './components/MyProfile'
import MyProgress from './components/MyProgress'
import Activities from './components/Activities'
import AdminApprovals from './components/AdminApprovals'
import Announcements from './components/Announcements'
import ReportsAnalytics from './components/ReportsAnalytics'
import Engagement from './components/Engagement'
import GsaOwnership from './components/GsaOwnership'
import type { Session } from '@supabase/supabase-js'

const adminNavigation = [
  { label: 'Home', icon: LayoutDashboard }, { label: 'People & Centres', icon: Users },
  { label: 'Activities', icon: CalendarDays }, { label: 'Approvals', icon: ClipboardCheck }, { label: 'Learning & Resources', icon: BookOpen },
  { label: 'Reports & Analytics', icon: ChartNoAxesCombined }, { label: 'Engagement', icon: Activity }, { label: 'Notifications', icon: Bell }, { label: 'Announcements', icon: Bell },
  { label: 'Settings', icon: Settings },
]
const coordinatorNavigation = [
  { label: 'Home', icon: LayoutDashboard }, { label: 'My Pending Tasks', icon: ClipboardCheck },
  { label: 'My Group', icon: Users }, { label: 'Engagement & Follow-up', icon: Activity }, { label: 'Learning & Resources', icon: BookOpen },
  { label: 'Notifications', icon: Bell }, { label: 'Announcements', icon: Bell },
]
const menteeNavigation = [
  { label: 'Home', icon: LayoutDashboard }, { label: 'Activities', icon: CalendarDays },
  { label: 'My Progress', icon: ChartNoAxesCombined }, { label: 'My Profile', icon: Users },
  { label: 'Notifications', icon: Bell }, { label: 'Announcements', icon: Bell }, { label: 'Learning & Resources', icon: BookOpen },
]

function SignIn() {
  const [email, setEmail] = useState('')
  const [otp, setOtp] = useState('')
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [cooldown, setCooldown] = useState(0)
  useEffect(() => {
    if (cooldown <= 0) return
    const timer = window.setTimeout(() => setCooldown(value => Math.max(0, value - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [cooldown])
  async function requestCode(event?: FormEvent) {
    event?.preventDefault()
    if (cooldown > 0) return
    if (!supabase) return
    setBusy(true); setMessage('')
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim().toLowerCase(), options: { shouldCreateUser: false } })
    setBusy(false)
    if (error) setMessage(error.message)
    else { setSent(true); setCooldown(60); setMessage('If this email has a valid SAFOMS invitation, a sign-in code will be sent.') }
  }
  async function verifyCode(event: FormEvent) {
    event.preventDefault()
    if (!supabase) return
    setBusy(true); setMessage('')
    const { error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: otp.trim(), type: 'email' })
    setBusy(false)
    if (error) setMessage(error.message)
  }
  return <main className="auth-page"><div className="auth-card">
    <div className="brand auth-brand">SAFOMS</div><div className="brand-sub auth-sub">Programme management</div>
    <h1 className="auth-title">{sent ? 'Check your email' : 'Welcome back'}</h1>
    <p className="muted auth-copy">{sent ? 'Enter the one-time code sent to your invited email address.' : 'Sign in securely with your invited email address. SAFOMS does not use passwords.'}</p>
    {!sent ? <form onSubmit={requestCode} className="auth-form"><label htmlFor="email">Email address</label><input id="email" type="email" required autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/><button className="primary-button" disabled={busy}>{busy?'Sending…':'Send sign-in code'}</button></form>
      : <form onSubmit={verifyCode} className="auth-form"><label htmlFor="otp">One-time code</label><input id="otp" inputMode="numeric" autoComplete="one-time-code" required value={otp} onChange={e=>setOtp(e.target.value)} placeholder="Enter your code"/><button className="primary-button" disabled={busy}>{busy?'Verifying…':'Verify and sign in'}</button><button type="button" className="text-button" disabled={cooldown>0} onClick={()=>void requestCode()}> {cooldown>0?'Resend code in '+cooldown+'s':'Resend sign-in code'} </button><button type="button" className="text-button" onClick={()=>{setSent(false);setOtp('');setMessage('');setCooldown(0)}}>Use a different email</button></form>}
    {message && <p className="auth-message" role="status">{message}</p>}
    <p className="auth-foot">Access is by invitation only. Contact your Central Admin if you need assistance.</p>
  </div></main>
}

function Workspace({ session }: { session: Session }) {
  const [active, setActive] = useState('Home')
  const [moreOpen, setMoreOpen] = useState(false)
  const [unreadCount,setUnreadCount] = useState(0)
  const [role, setRole] = useState<'gsa'|'central_admin'|'coordinator'|'mentee'>('mentee')
  const navigation = role==='gsa'||role==='central_admin' ? adminNavigation : role==='coordinator' ? coordinatorNavigation : menteeNavigation
  const isAdmin = role==='gsa'||role==='central_admin'
  const [displayName, setDisplayName] = useState(session.user.email ?? 'SAFOMS User')
  useEffect(() => {
    let alive = true
    async function loadProfile() {
      if (!supabase) return
      const [{ data }, { data: roles }] = await Promise.all([
        supabase.from('profiles').select('full_name,is_deactivated').eq('id', session.user.id).maybeSingle(),
        supabase.from('user_role_assignments').select('role').eq('user_id', session.user.id),
      ])
      if (!alive) return
      if (data?.is_deactivated) { await supabase.auth.signOut(); return }
      if (data?.full_name) setDisplayName(data.full_name)
      const assigned = roles?.map(x=>x.role)??[]
      setRole(assigned.includes('gsa')?'gsa':assigned.includes('central_admin')?'central_admin':assigned.includes('coordinator')?'coordinator':'mentee')
    }
    void loadProfile()
    return () => { alive = false }
  }, [session.user.id])
  useEffect(()=>{
    if(!supabase)return
    const client=supabase
    const channel=client.channel('account-status-'+session.user.id)
      .on('postgres_changes',{event:'UPDATE',schema:'public',table:'profiles',filter:'id=eq.'+session.user.id},payload=>{
        const updated=payload.new as {is_deactivated?:boolean}
        if(updated.is_deactivated)void client.auth.signOut()
      })
      .subscribe()
    return ()=>{void client.removeChannel(channel)}
  },[session.user.id])
  useEffect(()=>{
    if(!supabase)return
    const client=supabase
    let alive=true
    const refresh=async()=>{
      const {count,error}=await client.from('notifications').select('id',{count:'exact',head:true}).is('read_at',null)
      if(alive&&!error)setUnreadCount(count??0)
    }
    void refresh()
    const channel=client.channel('workspace-notification-count')
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'notifications',filter:'recipient_id=eq.'+session.user.id},()=>setUnreadCount(value=>value+1))
      .on('postgres_changes',{event:'UPDATE',schema:'public',table:'notifications',filter:'recipient_id=eq.'+session.user.id},payload=>{
        const oldRow=payload.old as {read_at?:string|null}
        const newRow=payload.new as {read_at?:string|null}
        if(!oldRow.read_at&&newRow.read_at)setUnreadCount(value=>Math.max(0,value-1))
        else if(oldRow.read_at&&!newRow.read_at)setUnreadCount(value=>value+1)
      })
      .subscribe()
    return ()=>{alive=false;void client.removeChannel(channel)}
  },[session.user.id])
  useEffect(()=>{ if(!navigation.some(item=>item.label===active)) setActive('Home') },[role])
  async function signOut() { await supabase?.auth.signOut() }
  return <div className="app-shell">
    <aside className="sidebar">
      <div><div className="brand">SAFOMS</div><div className="brand-sub">Programme management</div></div>
      <div><div className="nav-label">Workspace</div>{navigation.map(({label,icon:Icon})=><button key={label} className={`nav-item ${active===label?'active':''}`} onClick={()=>setActive(label)}><Icon size={17}/>{label}{label==='Notifications'&&unreadCount>0&&<span className="notification-count">{unreadCount>99?'99+':unreadCount}</span>}</button>)}</div>
      <div style={{marginTop:'auto'}}><div className="nav-item"><ShieldCheck size={17}/>Administration</div><button className="nav-item" onClick={signOut}><LogOut size={17}/>Sign out</button><div className="nav-item"><CircleHelp size={17}/>Help & Support</div></div>
    </aside>
    <main className="main">
      <header className="topbar"><div className="muted" style={{fontSize:13}}>SAFOMS / {active}</div><div className="user-menu"><span className="avatar">{displayName.slice(0,1).toUpperCase()}</span><span>{displayName}</span><ChevronDown size={15}/><button className="signout-small" onClick={signOut} aria-label="Sign out"><LogOut size={16}/></button></div></header>
      <section className="content">{isAdmin&&active==='People & Centres' ? <PeopleCentres/> : isAdmin&&active==='Settings' ? <><ProgrammeYears/>{role==='gsa' || role==='central_admin' ? <GsaOwnership role={role}/> : null}</> : isAdmin&&active==='Approvals' ? <AdminApprovals/> : isAdmin&&active==='Reports & Analytics' ? <ReportsAnalytics/> : isAdmin&&active==='Engagement' ? <Engagement role={role}/> : role==='coordinator'&&active==='Engagement & Follow-up' ? <Engagement role={role}/> : isAdmin&&active==='Activities' ? <><Events/><CoordinatorTransfers/></> : (active==='Learning & Resources') ? <>{isAdmin&&<Assignments/>}<AssignmentWork/>{role!=='mentee'&&<TeachingReviews/>}{role!=='mentee'&&<BiblePlans/>}{role==='mentee'&&<BibleReader/>}</>  : active==='Announcements' ? <Announcements role={role}/> : active==='Notifications' ? <Notifications onNavigate={setActive} role={role}/> : role==='coordinator'&&active==='My Pending Tasks' ? <CoordinatorTasks onNavigate={setActive}/> : role==='coordinator'&&active==='My Group' ? <MyGroup/> : role==='mentee'&&active==='Activities' ? <Activities/> : role==='mentee'&&active==='My Profile' ? <MyProfile/> : role==='mentee'&&active==='My Progress' ? <MyProgress/> : <><div className="eyebrow">Programme workspace</div><h1>{active==='Home'?'Welcome to SAFOMS':active}</h1><p className="muted">A unified workspace for programme coordination, learning and participation.</p>
        <div className="dashboard-grid">{(isAdmin?[['People & Centres','Manage programme membership'],['Activities','Events, prayer meetings and vigils'],['Learning & Resources','Assignments, Bible plans and teaching reviews'],['Reports & Analytics','Participation and programme insights']]:role==='coordinator'?[['My Pending Tasks','Assessments and teaching reviews'],['My Group','Group overview and mentee follow-up'],['Learning & Resources','Assignments and Bible plans']]:[['Activities','Your programme activities'],['My Progress','Participation and learning progress'],['Learning & Resources','Assignments and Bible reading']]).map(([title,description],i)=><button className="card tile" key={title} onClick={()=>setActive(title==='My Pending Tasks'?'Learning & Resources':title)}><div className="eyebrow">0{i+1}</div><div className="tile-title">{title}</div><div className="muted tile-copy">{description}</div></button>)}</div>
        <div className="card setup"><div className="setup-head"><div><div className="tile-title">Your programme workspace</div><div className="muted tile-copy">Your account is securely connected.</div></div><span className="pill"><Activity size={13}/>Connected</span></div><div className="connected"><ClipboardCheck size={16}/>Signed in as {session.user.email}</div></div>
      </> }</section>
    </main>
    <nav className="mobile-nav">{navigation.slice(0,4).map(({label,icon:Icon})=><button key={label} onClick={()=>{setActive(label);setMoreOpen(false)}} aria-label={label} className={active===label?'selected':''}><Icon size={20}/><span>{label}</span>{label==='Notifications'&&unreadCount>0&&<span className="notification-count">{unreadCount>99?'99+':unreadCount}</span>}</button>)}{navigation.length>4&&<button onClick={()=>setMoreOpen(v=>!v)} aria-label="More navigation" aria-expanded={moreOpen} className={moreOpen||navigation.slice(4).some(x=>x.label===active)?'selected':''}><MoreHorizontal size={20}/><span>More</span></button>}{moreOpen&&<div className="mobile-more-menu">{navigation.slice(4).map(({label,icon:Icon})=><button key={label} onClick={()=>{setActive(label);setMoreOpen(false)}} className={active===label?'selected':''}><Icon size={17}/>{label}</button>)}</div>}</nav>
  </div>
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    if (!supabase) { setLoading(false); return }
    void supabase.auth.getSession().then(({data})=>{setSession(data.session);setLoading(false)})
    const { data: listener } = supabase.auth.onAuthStateChange((_event,nextSession)=>setSession(nextSession))
    return () => listener.subscription.unsubscribe()
  }, [])
  if (!isSupabaseConfigured) return <main className="auth-page"><div className="auth-card"><div className="brand auth-brand">SAFOMS</div><h1 className="auth-title">Configuration required</h1><p className="muted">Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to your local environment file.</p></div></main>
  if (loading) return <main className="auth-page"><div className="auth-card">Loading SAFOMS…</div></main>
  return session ? <Workspace session={session}/> : <SignIn/>
}