import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Year={id:string;name:string;status:string}
type Score={id:string;membership_id:string;score:number;attendance_score:number;bible_score:number;assignment_score:number;teaching_score:number;engagement_status:string;calculated_at:string;memberships:{person_id:string;profiles:{full_name:string}|null;centres:{name:string}|null;centre_groups:{name:string}|null}|null}

const statusLabel=(s:string)=>s.replaceAll('_',' ')
const pct=(n:number)=>`${Number(n||0).toFixed(1)}%`

export default function Engagement(){
 const [years,setYears]=useState<Year[]>([])
 const [year,setYear]=useState('')
 const [scores,setScores]=useState<Score[]>([])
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
 async function loadScores(id:string){
  if(!supabase||!id)return
  setLoading(true);setError('')
  const {data,error}=await supabase.from('participation_score_snapshots')
   .select('id,membership_id,score,attendance_score,bible_score,assignment_score,teaching_score,engagement_status,calculated_at,memberships(person_id,profiles(full_name),centres(name),centre_groups(name))')
   .eq('programme_year_id',id).order('calculated_at',{ascending:false})
  if(error)setError(error.message)
  else{
   const latest=new Map<string,Score>()
   for(const item of (data??[]) as unknown as Score[])if(!latest.has(item.membership_id))latest.set(item.membership_id,item)
   setScores([...latest.values()])
  }
  setLoading(false)
 }
 useEffect(()=>{void loadYears()},[])
 useEffect(()=>{if(year)void loadScores(year)},[year])
 async function calculate(){
  if(!supabase||!year)return
  setBusy(true);setError('');setMessage('')
  const {data,error}=await supabase.rpc('calculate_participation_scores',{p_year:year})
  if(error)setError(error.message)
  else{setMessage(`Participation scores calculated for ${data} active memberships.`);await loadScores(year)}
  setBusy(false)
 }
 const counts=scores.reduce((acc,s)=>{acc[s.engagement_status]=(acc[s.engagement_status]??0)+1;return acc},{ } as Record<string,number>)
 return <div className="people-page">
  <div className="section-heading"><div><div className="eyebrow">Participation management</div><h2>Engagement & Follow-up</h2><p className="muted">Review participation scores and identify mentees who may need support.</p></div><label>Programme year<select value={year} onChange={e=>setYear(e.target.value)}>{years.map(y=><option key={y.id} value={y.id}>{y.name}</option>)}</select></label></div>
  {error&&<div className="error-message" role="alert">{error}</div>}{message&&<div className="success-message" role="status">{message}</div>}
  <section className="card"><div className="section-heading"><div><h3>Engagement overview</h3><p className="muted">Latest score per active membership. Scores are recalculated when an administrator runs the calculation.</p></div><button className="primary-button" disabled={!year||busy} onClick={()=>void calculate()}>{busy?'Calculating…':'Calculate scores'}</button></div>
   <div className="dashboard-grid">{[['Highly active',counts.highly_active??0],['Active',counts.active??0],['Needs attention',counts.needs_attention??0],['Inactive',counts.inactive??0]].map(([label,value])=><div className="card tile" key={label as string}><div className="eyebrow">{label}</div><div className="tile-title">{value}</div></div>)}</div>
  </section>
  <section className="card"><h3>Participation records</h3>{loading?<p className="muted">Loading engagement records…</p>:scores.length===0?<p className="muted">No scores calculated yet for this programme year.</p>:<div className="table-wrap"><table><thead><tr><th>Mentee</th><th>Centre / Group</th><th>Overall</th><th>Attendance</th><th>Bible</th><th>Assignments</th><th>Teaching</th><th>Status</th></tr></thead><tbody>{scores.map(s=><tr key={s.id}><td>{s.memberships?.profiles?.full_name??'Mentee'}</td><td>{s.memberships?.centres?.name??'—'} / {s.memberships?.centre_groups?.name??'—'}</td><td>{pct(s.score)}</td><td>{pct(s.attendance_score)}</td><td>{pct(s.bible_score)}</td><td>{pct(s.assignment_score)}</td><td>{pct(s.teaching_score)}</td><td><span className="status-tag">{statusLabel(s.engagement_status)}</span></td></tr>)}</tbody></table></div>}</section>
 </div>
}
