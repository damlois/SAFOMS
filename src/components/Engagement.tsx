import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import EngagementSettings from './EngagementSettings'

type Year={id:string;name:string;status:string}
type Membership={id:string;person_id:string;centre_id:string;group_id:string}
type Person={id:string;full_name:string}
type Followup={id:string;membership_id:string;outcome:string;private_note:string|null;due_at:string|null;completed_at:string|null;created_at:string}
type Score={id:string;membership_id:string;score:number;attendance_score:number;bible_score:number;assignment_score:number;teaching_score:number;engagement_status:string;calculated_at:string}

const statusLabel=(s:string)=>s.replaceAll('_',' ')
const pct=(n:number)=>`${Number(n||0).toFixed(1)}%`
const outcomes=[['successfully_reached','Successfully Reached'],['no_response','No Response'],['needs_further_support','Needs Further Support'],['follow_up_scheduled','Follow-up Scheduled'],['matter_resolved','Matter Resolved']]

export default function Engagement({role='central_admin'}:{role?:string}){
 const isAdmin=role==='gsa'||role==='central_admin'
 const [years,setYears]=useState<Year[]>([])
 const [year,setYear]=useState('')
 const [scores,setScores]=useState<Score[]>([])
 const [memberships,setMemberships]=useState<Membership[]>([])
 const [people,setPeople]=useState<Record<string,string>>({})
 const [centres,setCentres]=useState<Record<string,string>>({})
 const [groups,setGroups]=useState<Record<string,string>>({})
 const [followups,setFollowups]=useState<Followup[]>([])
 const [selectedMembership,setSelectedMembership]=useState('')
 const [outcome,setOutcome]=useState('successfully_reached')
 const [note,setNote]=useState('')
 const [dueAt,setDueAt]=useState('')
 const [loading,setLoading]=useState(true)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [message,setMessage]=useState('')

 async function loadYears(){
  if(!supabase)return
  const {data,error}=await supabase.from('programme_years').select('id,name,status').order('starts_on',{ascending:false})
  if(error){setError(error.message);setLoading(false);return}
  setYears(data??[])
  const active=(data??[]).find(x=>x.status==='active')??data?.[0]
  if(active)setYear(active.id);else setLoading(false)
 }
 async function loadWorkspace(id:string){
  if(!supabase||!id)return
  setLoading(true);setError('')
  const [m,f,s,c,g]=await Promise.all([
   supabase.from('memberships').select('id,person_id,centre_id,group_id').eq('programme_year_id',id).eq('status','active'),
   supabase.from('coordinator_followups').select('id,membership_id,outcome,private_note,due_at,completed_at,created_at').eq('programme_year_id',id).order('created_at',{ascending:false}).limit(100),
   supabase.from('participation_score_snapshots').select('id,membership_id,score,attendance_score,bible_score,assignment_score,teaching_score,engagement_status,calculated_at').eq('programme_year_id',id).order('calculated_at',{ascending:false}),
   supabase.from('centres').select('id,name'),
   supabase.from('centre_groups').select('id,group_type')
  ])
  const errs=[m.error,f.error,s.error,c.error,g.error].filter(Boolean)
  if(errs.length)setError(errs.map(x=>x?.message).join(' · '))
  const ms=(m.data??[]) as Membership[]
  setMemberships(ms)
  const personIds=[...new Set(ms.map(x=>x.person_id))]
  if(personIds.length){
   const {data:p,error:pe}=await supabase.from('profiles').select('id,full_name').in('id',personIds)
   if(pe)setError(pe.message)
   setPeople(Object.fromEntries(((p??[]) as Person[]).map(x=>[x.id,x.full_name||'Mentee'])))
  }else setPeople({})
  setCentres(Object.fromEntries(((c.data??[]) as {id:string;name:string}[]).map(x=>[x.id,x.name])))
  setGroups(Object.fromEntries(((g.data??[]) as {id:string;group_type:string}[]).map(x=>[x.id,x.group_type])))
  setFollowups((f.data??[]) as Followup[])
  const latest=new Map<string,Score>()
  for(const item of (s.data??[]) as Score[])if(!latest.has(item.membership_id))latest.set(item.membership_id,item)
  setScores([...latest.values()])
  if(!selectedMembership&&ms[0])setSelectedMembership(ms[0].id)
  setLoading(false)
 }
 useEffect(()=>{void loadYears()},[])
 useEffect(()=>{if(year)void loadWorkspace(year)},[year])

 async function calculate(){
  if(!supabase||!year)return
  setBusy(true);setError('');setMessage('')
  const {data,error}=await supabase.rpc('calculate_participation_scores',{p_year:year})
  if(error)setError(error.message)
  else{setMessage(`Scores calculated for ${data} active memberships.`);await loadWorkspace(year)}
  setBusy(false)
 }
 async function saveFollowup(e:FormEvent){
  e.preventDefault()
  if(!supabase||!year||!selectedMembership)return
  setBusy(true);setError('');setMessage('')
  const user=(await supabase.auth.getUser()).data.user
  if(!user){setError('Your session has expired. Please sign in again.');setBusy(false);return}
  const {error}=await supabase.from('coordinator_followups').insert({
   membership_id:selectedMembership,programme_year_id:year,coordinator_id:user.id,
   outcome,private_note:note.trim()||null,due_at:dueAt?new Date(dueAt).toISOString():null,
   completed_at:outcome==='matter_resolved'?new Date().toISOString():null
  })
  if(error)setError(error.message)
  else{setMessage('Follow-up record saved.');setNote('');setDueAt('');await loadWorkspace(year)}
  setBusy(false)
 }
 async function processReminders(){
  if(!supabase)return
  setBusy(true);setError('');setMessage('')
  const {data,error}=await supabase.rpc('send_due_followup_reminders')
  if(error)setError(error.message)
  else setMessage(String(data)+' due follow-up reminder(s) sent.')
  setBusy(false)
 }
 async function completeFollowup(id:string){
  if(!supabase)return
  const {error}=await supabase.from('coordinator_followups').update({completed_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq('id',id)
  if(error)setError(error.message);else if(year)await loadWorkspace(year)
 }
 const counts=scores.reduce((acc,s)=>{acc[s.engagement_status]=(acc[s.engagement_status]??0)+1;return acc},{ } as Record<string,number>)
 const memberName=(id:string)=>{const m=memberships.find(x=>x.id===id);return m?people[m.person_id]??'Mentee':'Former membership'}
 return <div className="people-page">
  <div className="section-heading"><div><div className="eyebrow">Participation management</div><h2>Engagement & Follow-up</h2><p className="muted">Review participation and record supportive follow-up with mentees.</p></div><label>Programme year<select value={year} onChange={e=>setYear(e.target.value)}>{years.map(y=><option key={y.id} value={y.id}>{y.name}</option>)}</select></label></div>
  {error&&<div className="error-message" role="alert">{error}</div>}{message&&<div className="success-message" role="status">{message}</div>}
  {isAdmin&&<EngagementSettings year={year}/>}
  {isAdmin&&<section className="card"><div className="section-heading"><div><h3>Engagement overview</h3><p className="muted">Latest score per active membership. Recalculate to refresh the score snapshots.</p></div><button className="primary-button" disabled={!year||busy} onClick={()=>void calculate()}>{busy?'Working…':'Calculate scores'}</button></div>
   <div className="dashboard-grid">{[['Highly active',counts.highly_active??0],['Active',counts.active??0],['Needs attention',counts.needs_attention??0],['Inactive',counts.inactive??0]].map(([label,value])=><div className="card tile" key={label as string}><div className="eyebrow">{label}</div><div className="tile-title">{value}</div></div>)}</div>
  </section>}
  <section className="card"><h3>Participation records</h3><p className="muted">Latest available score per membership.</p>{loading?<p className="muted">Loading engagement records…</p>:scores.length===0?<p className="muted">No scores calculated yet for this programme year.</p>:<div className="table-wrap"><table><thead><tr><th>Mentee</th><th>Centre / Group</th><th>Overall</th><th>Attendance</th><th>Bible</th><th>Assignments</th><th>Teaching</th><th>Status</th></tr></thead><tbody>{scores.map(s=>{const m=memberships.find(x=>x.id===s.membership_id);return <tr key={s.id}><td>{m?people[m.person_id]??'Mentee':'Mentee'}</td><td>{m?centres[m.centre_id]??'—':'—'} / {m?groups[m.group_id]??'—':'—'}</td><td>{pct(s.score)}</td><td>{pct(s.attendance_score)}</td><td>{pct(s.bible_score)}</td><td>{pct(s.assignment_score)}</td><td>{pct(s.teaching_score)}</td><td><span className="status-tag">{statusLabel(s.engagement_status)}</span></td></tr>})}</tbody></table></div>}</section>
  <section className="card"><h3>Record a follow-up</h3><p className="muted">Keep notes private to authorised administrators and the assigned Coordinator.</p>
   <form className="stack-form" onSubmit={saveFollowup}>
    <label>Mentee<select required value={selectedMembership} onChange={e=>setSelectedMembership(e.target.value)}><option value="">Select a mentee</option>{memberships.map(m=><option key={m.id} value={m.id}>{people[m.person_id]??'Mentee'} — {centres[m.centre_id]??'Centre'} / {groups[m.group_id]??'Group'}</option>)}</select></label>
    <label>Follow-up outcome<select value={outcome} onChange={e=>setOutcome(e.target.value)}>{outcomes.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
    <label>Private notes<textarea rows={3} value={note} onChange={e=>setNote(e.target.value)} placeholder="Record the conversation outcome or support needed…"/></label>
    <label>Next follow-up due (optional)<input type="datetime-local" value={dueAt} onChange={e=>setDueAt(e.target.value)}/></label>
    <button className="primary-button" disabled={busy||!selectedMembership}>{busy?'Saving…':'Save follow-up'}</button>
   </form>
  </section>
  <section className="card"><div className="section-heading"><h3>Follow-up history</h3><button type="button" onClick={()=>void processReminders()} disabled={busy}>Send due reminders</button></div>{followups.length===0?<p className="muted">No follow-up records for this programme year yet.</p>:followups.map(f=><div className="data-row" key={f.id}><div><strong>{memberName(f.membership_id)}</strong><div className="muted">{statusLabel(f.outcome)} · {new Date(f.created_at).toLocaleString()}</div>{f.private_note&&<p>{f.private_note}</p>}{f.due_at&&<div className="muted">Due: {new Date(f.due_at).toLocaleString()} {new Date(f.due_at)<new Date()&&!f.completed_at?'· Overdue':''}</div>}</div><div className="assignment-status"><span className="status-tag">{f.completed_at?'Completed':'Open'}</span>{!f.completed_at&&<button type="button" onClick={()=>void completeFollowup(f.id)}>Mark complete</button>}</div></div>)}</section>
 </div>
}
