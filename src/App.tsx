import { useState } from 'react'
import { Activity, Bell, BookOpen, CalendarDays, ChartNoAxesCombined, ChevronDown, CircleHelp, ClipboardCheck, LayoutDashboard, Users, Settings, ShieldCheck } from 'lucide-react'
import { isSupabaseConfigured } from './lib/supabase'

const navigation = [
  { label: 'Home', icon: LayoutDashboard }, { label: 'People & Centres', icon: Users },
  { label: 'Activities', icon: CalendarDays }, { label: 'Learning & Resources', icon: BookOpen },
  { label: 'Reports & Analytics', icon: ChartNoAxesCombined }, { label: 'Notifications', icon: Bell },
  { label: 'Settings', icon: Settings },
]
export default function App() {
  const [active, setActive] = useState('Home')
  return <div className="app-shell">
    <aside className="sidebar">
      <div><div className="brand">SAFOMS</div><div className="brand-sub">Programme management</div></div>
      <div><div className="nav-label">Workspace</div>{navigation.map(({label,icon:Icon})=><button key={label} className={`nav-item ${active===label?'active':''}`} onClick={()=>setActive(label)}><Icon size={17}/>{label}</button>)}</div>
      <div style={{marginTop:'auto'}}><div className="nav-item"><ShieldCheck size={17}/>Central Admin</div><div className="nav-item"><CircleHelp size={17}/>Help & Support</div></div>
    </aside>
    <main className="main">
      <header className="topbar"><div className="muted" style={{fontSize:13}}>SAFOMS / {active}</div><button className="nav-item account"><span className="avatar">CA</span>Central Admin<ChevronDown size={15}/></button></header>
      <section className="content"><div className="eyebrow">Central administration</div><h1>{active==='Home'?'Welcome to SAFOMS':active}</h1><p className="muted">A unified workspace for programme coordination, learning and participation.</p>
        {!isSupabaseConfigured&&<div className="notice">Supabase is not configured. Add project URL and publishable key to <code>.env.local</code>.</div>}
        <div className="dashboard-grid">{[['People & Centres','Manage programme membership'],['Activities','Events, prayer meetings and vigils'],['Learning & Resources','Bible plans and teaching reviews'],['Reports & Analytics','Participation and programme insights']].map(([title,description],i)=><button className="card tile" key={title} onClick={()=>setActive(title)}><div className="eyebrow">0{i+1}</div><div className="tile-title">{title}</div><div className="muted tile-copy">{description}</div></button>)}</div>
        <div className="card setup"><div className="setup-head"><div><div className="tile-title">Programme setup</div><div className="muted tile-copy">Your workspace foundation is ready for configuration.</div></div><span className="pill"><Activity size={13}/>Foundation</span></div><div className="connected"><ClipboardCheck size={16}/>Project connected to Supabase</div></div>
      </section>
    </main>
    <nav className="mobile-nav">{navigation.slice(0,5).map(({label,icon:Icon})=><button key={label} onClick={()=>setActive(label)} aria-label={label} className={active===label?'selected':''}><Icon size={20}/></button>)}</nav>
  </div>
}