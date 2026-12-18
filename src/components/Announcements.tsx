import { useEffect,useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabase'

type Role='gsa'|'central_admin'|'coordinator'|'mentee'
type Year={id:string;name:string}
type Centre={id:string;name:string}
type Group={id:string;centre_id:string;group_type:string}
type Announcement={id:string;title:string;body:string;status:string;audience_scope:string;created_at:string;approval_note:string|null}

export default function Announcements({role}:{role:Role}) {
 const admin=role==='gsa'||role==='central_admin'
 const [items,setItems]=useState<Announcement[]>([])
 const [years,setYears]=useState<Year[]>([])
 const [centres,setCentres]=useState<Centre[]>([])
 const [groups,setGroups]=useState<Group[]>([])
 const [year,setYear]=useState('')
 const [scope,setScope]=useState(admin?'organisation':'group')
 const [centre,setCentre]=useState('')
 const [group,setGroup]=useState('')
 const [title,setTitle]=useState('')
 const [body,setBody]=useState('')
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')

 async function load(){
  if(!supabase)return
  const [a,y,c,g]=await Promise.all([
   supabase.from('announcements').select('id,title,body,status,audience_scope,created_at,approval_note').order('created_at',{ascending:false}).limit(100),
   supabase.from('programme_years').select('id,name').eq('status','active'),
   supabase.from('centres').select('id,name').eq('is_active',true).order('name'),
   supabase.from('centre_groups').select('id,centre_id,group_type')
  ])
  for(const r of [a,y,c,g])if(r.error)setError(r.error.message)
  setItems(a.data??[]);setYears(y.data??[]);setYear(v=>v||y.data?.[0]?.id||'');setCentres(c.data??[]);setGroups(g.data??[])
  if(!admin){
   const {data:user}=await supabase.auth.getUser()
   if(user.user){
    const {data:assignment}=await supabase.from('coordinator_assignments').select('centre_id,group_id,programme_year_id').eq('coordinator_id',user.user.id).is('ends_at',null).maybeSingle()
    if(assignment){setCentre(assignment.centre_id);setGroup(assignment.group_id);setYear(assignment.programme_year_id)}
   }
  }
 }
 useEffect(()=>{void load()},[])

 async function create(e:FormEvent){
  e.preventDefault();if(!supabase)return
  setBusy(true);setError('');setNotice('')
  const {error}=await supabase.rpc('create_announcement',{p_title:title,p_body:body,p_year:year,p_scope:scope,p_centre:scope==='organisation'?null:centre||null,p_group:scope==='group'?group||null:null})
  setBusy(false)
  if(error)setError(error.message)
  else{setNotice(admin?'Announcement published and audience notified.':'Announcement submitted for Central Admin approval.');setTitle('');setBody('');await load()}
 }
 const fmt=(d:string)=>new Date(d).toLocaleString()
 return <div className="people-page">
  <div className="section-heading"><div><div className="eyebrow">Programme communication</div><h2>Announcements</h2><p className="muted">Share official programme updates with the right audience.</p></div><span className="pill">{items.length} announcements</span></div>
  {notice&&<div className="success-message" role="status">{notice}</div>}{error&&<div className="error-message" role="alert">{error}</div>}
  {role!=='mentee'&&<section className="card"><h3>Create announcement</h3><form className="stack-form" onSubmit={create}>
   <label>Title<input required maxLength={180} value={title} onChange={e=>setTitle(e.target.value)} placeholder="Announcement title"/></label>
   <label>Message<textarea required rows={5} maxLength={12000} value={body} onChange={e=>setBody(e.target.value)} placeholder="Write the announcement"/></label>
   <label>Programme year<select required value={year} onChange={e=>setYear(e.target.value)}>{years.map(y=><option key={y.id} value={y.id}>{y.name}</option>)}</select></label>
   {admin&&<label>Audience<select value={scope} onChange={e=>setScope(e.target.value)}><option value="organisation">Entire organisation</option><option value="centre">One centre</option><option value="group">One group</option></select></label>}
   {admin&&scope!=='organisation'&&<label>Centre<select required value={centre} onChange={e=>{setCentre(e.target.value);setGroup('')}}><option value="">Select centre</option>{centres.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>}
   {admin&&scope==='group'&&<label>Group<select required value={group} onChange={e=>setGroup(e.target.value)}><option value="">Select group</option>{groups.filter(g=>g.centre_id===centre).map(g=><option key={g.id} value={g.id}>{g.group_type}</option>)}</select></label>}
   {!admin&&<p className="muted">Your announcement will be sent to your assigned group after Central Admin approval.</p>}
   <button className="primary-button" disabled={busy||!year||!title.trim()||!body.trim()||(admin&&scope!=='organisation'&&!centre)||(admin&&scope==='group'&&!group)}>{busy?'Saving…':admin?'Publish announcement':'Submit for approval'}</button>
  </form></section>}
  <section className="card"><h3>Published announcements</h3>{items.filter(a=>a.status==='published').length===0?<p className="muted">No published announcements are available.</p>:<div className="data-list">{items.filter(a=>a.status==='published').map(a=><article className="card" key={a.id}><div className="section-heading"><strong>{a.title}</strong><span className="muted">{fmt(a.created_at)}</span></div><p style={{whiteSpace:'pre-wrap'}}>{a.body}</p><span className="status-tag">{a.audience_scope}</span></article>)}</div>}</section>
  {admin&&<section className="card"><h3>My drafts & review outcomes</h3>{items.filter(a=>a.status!=='published').length===0?<p className="muted">No unpublished announcements.</p>:<div className="data-list">{items.filter(a=>a.status!=='published').map(a=><div className="data-row" key={a.id}><div><strong>{a.title}</strong>{a.approval_note&&<p className="muted">{a.approval_note}</p>}</div><span className="status-tag">{a.status.replaceAll('_',' ')}</span></div>)}</div>}</section>}
 </div>
}
