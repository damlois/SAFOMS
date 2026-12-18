import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabase'

type Year={id:string;name:string;starts_on:string;ends_on:string;status:'draft'|'active'|'closed'|'archived';created_at:string}
export default function ProgrammeYears(){
 const [years,setYears]=useState<Year[]>([])
 const [name,setName]=useState('')
 const [start,setStart]=useState('')
 const [end,setEnd]=useState('')
 const [busy,setBusy]=useState(false)
 const [notice,setNotice]=useState('')
 const [error,setError]=useState('')
 async function load(){if(!supabase)return;const {data,error}=await supabase.from('programme_years').select('id,name,starts_on,ends_on,status,created_at').order('starts_on',{ascending:false});if(error)setError(error.message);else setYears(data??[])}
 useEffect(()=>{void load()},[])
 async function create(e:FormEvent){e.preventDefault();if(!supabase)return;setBusy(true);setError('');setNotice('');const {error}=await supabase.rpc('create_programme_year',{p_name:name,p_starts_on:start,p_ends_on:end});setBusy(false);if(error)setError(error.message);else{setNotice('Programme year created as a draft.');setName('');setStart('');setEnd('');await load()}}
 async function transition(id:string,action:'activate_programme_year'|'close_programme_year'|'archive_programme_year'){if(!supabase)return;setBusy(true);setError('');setNotice('');const {error}=await supabase.rpc(action,{p_year_id:id});setBusy(false);if(error)setError(error.message);else{setNotice('Programme year status updated. Closing a year completes its active memberships and ends its Coordinator assignments.');await load()}}
 return <div className="people-page">
  <div className="section-heading"><div><div className="eyebrow">Administration</div><h2>Programme Years</h2><p className="muted">Create, activate, close and archive annual programme cycles.</p></div><span className="pill">{years.length} years</span></div>
  {notice&&<div className="success-message" role="status">{notice}</div>}{error&&<div className="error-message" role="alert">{error}</div>}
  <section className="card"><h3>Create programme year</h3><p className="muted">New years begin as drafts. Closing a year completes its active memberships and ends its Coordinator assignments. Historical records remain available read-only. Close the current year before activating another.</p>
   <form className="stack-form year-form" onSubmit={create}><label>Programme year name<input required value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. 2027 Programme"/></label><label>Start date<input type="date" required value={start} onChange={e=>setStart(e.target.value)}/></label><label>End date<input type="date" required min={start||undefined} value={end} onChange={e=>setEnd(e.target.value)}/></label><button className="primary-button" disabled={busy}>{busy?'Saving…':'Create draft year'}</button></form>
  </section>
  <section className="card centres-list"><h3>Programme year history</h3>{years.length===0?<p className="muted">No programme years created yet.</p>:<div className="data-list">{years.map(y=><div className="year-row" key={y.id}><div className="year-main"><strong>{y.name}</strong><div className="muted">{y.starts_on} – {y.ends_on}</div><span className={`status-tag status-${y.status}`}>{y.status}</span></div><div className="year-actions">{y.status==='draft'&&<button disabled={busy||years.some(x=>x.status==='active')} onClick={()=>void transition(y.id,'activate_programme_year')}>Activate</button>}{y.status==='active'&&<button disabled={busy} onClick={()=>{if(window.confirm('Close '+y.name+'? This will complete all active mentee memberships and end all active Coordinator assignments for this year. This action cannot be undone.'))void transition(y.id,'close_programme_year')}}>Close year</button>}{y.status==='closed'&&<button disabled={busy} onClick={()=>void transition(y.id,'archive_programme_year')}>Archive</button>}</div></div>)}</div>}</section>
 </div>
}