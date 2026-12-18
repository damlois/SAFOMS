import { useEffect,useMemo,useState } from 'react'
import { supabase } from '../lib/supabase'
type Assignment={id:string;status:string;percentage:number|null;total_marks:number|null;total_possible:number|null;submitted_at:string;assignments:{title:string}|null}
type Teaching={id:string;status:string;is_late:boolean;submitted_at:string;teaching_reviews:{title:string}|null}
type Reading={id:string;completed_at:string}
type Participation={score:number;attendance_score:number;bible_score:number;assignment_score:number;teaching_score:number;engagement_status:string;calculated_at:string}
export default function MyProgress(){
 const [assignments,setAssignments]=useState<Assignment[]>([]),[teachings,setTeachings]=useState<Teaching[]>([]),[readings,setReadings]=useState<Reading[]>([])
 const [loading,setLoading]=useState(true),[error,setError]=useState('')
 const [participation,setParticipation]=useState<Participation|null>(null)
 useEffect(()=>{void load()},[])
 async function load(){
  if(!supabase)return
  setLoading(true);setError('')
  const user=(await supabase.auth.getUser()).data.user
  if(!user){setLoading(false);return}
  const [a,t,b]=await Promise.all([
   supabase.from('assignment_submissions').select('id,status,percentage,total_marks,total_possible,submitted_at,assignments(title)').eq('person_id',user.id).order('submitted_at',{ascending:false}),
   supabase.from('teaching_review_submissions').select('id,status,is_late,submitted_at,teaching_reviews(title)').eq('person_id',user.id).order('submitted_at',{ascending:false}),
   supabase.from('bible_reading_progress').select('id,completed_at').eq('person_id',user.id).order('completed_at',{ascending:false})
  ])
  const errors=[a.error,t.error,b.error].filter(Boolean)
  if(errors.length)setError(errors.map(x=>x?.message).join(' · '))
  setAssignments((a.data??[]) as unknown as Assignment[])
  setTeachings((t.data??[]) as unknown as Teaching[])
  setReadings((b.data??[]) as Reading[])
  const {data:activeYear}=await supabase.from('programme_years').select('id').eq('status','active').maybeSingle()
  if(activeYear){
   const {data:scoreData,error:scoreError}=await supabase.rpc('get_my_latest_participation_score',{p_year:activeYear.id})
   if(scoreError)setError(prev=>[prev,scoreError.message].filter(Boolean).join(' · '))
   else setParticipation(Array.isArray(scoreData)&&scoreData.length?(scoreData[0] as Participation):null)
  }else setParticipation(null)
  setLoading(false)
 }
 const statusLabel=(s:string)=>s.replaceAll('_',' ')
 const stats=useMemo(()=>{
  const assessed=assignments.filter(x=>x.status==='assessed')
  const avg=assessed.length?assessed.reduce((n,x)=>n+(Number(x.percentage)||0),0)/assessed.length:0
  const now=new Date(),month=readings.filter(x=>{const d=new Date(x.completed_at);return d.getMonth()===now.getMonth()&&d.getFullYear()===now.getFullYear()}).length
  return {submitted:assignments.length,assessed:assessed.length,average:avg,teachingReviewed:teachings.filter(x=>x.status==='reviewed').length,readingTotal:readings.length,readingMonth:month}
 },[assignments,teachings,readings])
 if(loading)return <section className="card"><p className="muted">Loading your progress…</p></section>
 return <section className="card">
  <div className="eyebrow">Mentee workspace</div><h2>My Progress</h2><p className="muted">A private overview of your learning and participation records.</p>
  {error&&<div className="error-message">{error}</div>}
  <div className="dashboard-grid">
   <div className="card tile"><div className="eyebrow">Participation score</div><div className="tile-title">{participation?Number(participation.score).toFixed(1)+'%':'Not calculated yet'}</div><div className="muted tile-copy">{participation?statusLabel(participation.engagement_status):'Your latest overall participation score will appear here.'}</div></div>
   <div className="card tile"><div className="eyebrow">Assignments submitted</div><div className="tile-title">{stats.submitted}</div></div>
   <div className="card tile"><div className="eyebrow">Assignments assessed</div><div className="tile-title">{stats.assessed}</div></div>
   <div className="card tile"><div className="eyebrow">Average assessed score</div><div className="tile-title">{stats.assessed?stats.average.toFixed(1)+'%':'—'}</div></div>
   <div className="card tile"><div className="eyebrow">Teachings reviewed</div><div className="tile-title">{stats.teachingReviewed}</div></div>
   <div className="card tile"><div className="eyebrow">Bible readings completed</div><div className="tile-title">{stats.readingTotal}</div></div>
   <div className="card tile"><div className="eyebrow">Readings this month</div><div className="tile-title">{stats.readingMonth}</div></div>
  </div>
  <div className="section-heading"><h3>Assignment history</h3><button onClick={()=>void load()}>Refresh</button></div>
  {assignments.length===0?<p className="muted">No assignment submissions yet.</p>:assignments.map(a=><div className="data-row" key={a.id}><div><strong>{a.assignments?.title??'Assignment'}</strong><div className="muted">{a.status.replaceAll('_',' ')} · {new Date(a.submitted_at).toLocaleDateString()}</div></div><span className="status-tag">{a.status==='assessed'&&a.percentage!==null?Number(a.percentage).toFixed(1)+'%':a.status.replaceAll('_',' ')}</span></div>)}
  <h3>Teaching review history</h3>
  {teachings.length===0?<p className="muted">No teaching reflections submitted yet.</p>:teachings.map(t=><div className="data-row" key={t.id}><div><strong>{t.teaching_reviews?.title??'Teaching review'}</strong><div className="muted">{new Date(t.submitted_at).toLocaleDateString()} · {t.is_late?'Late':'On time'}</div></div><span className="status-tag">{t.status}</span></div>)}
 </section>
}
