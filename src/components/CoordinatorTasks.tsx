import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type AssignmentTask={id:string;submitted_at:string;is_late:boolean;status:string;profiles:{full_name:string}|null;assignments:{title:string}|null}
type TeachingTask={id:string;submitted_at:string;is_late:boolean;profiles:{full_name:string}|null;teaching_reviews:{title:string}|null}
type MakeupTask={id:string;submitted_at:string;arrangement:string;reflection:string;profiles:{full_name:string}|null;events:{title:string}|null}
export default function CoordinatorTasks({onNavigate}:{onNavigate:(destination:string)=>void}){
 const [assignments,setAssignments]=useState<AssignmentTask[]>([]),[teachings,setTeachings]=useState<TeachingTask[]>([]),[makeups,setMakeups]=useState<MakeupTask[]>([])
 const [busy,setBusy]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('')
 async function load(){
  if(!supabase)return
  const [a,t,m]=await Promise.all([
   supabase.from('assignment_submissions').select('id,submitted_at,is_late,status,profiles(full_name),assignments(title)').in('status',['submitted','reopened']).order('submitted_at',{ascending:true}),
   supabase.from('teaching_review_submissions').select('id,submitted_at,is_late,profiles(full_name),teaching_reviews(title)').eq('status','submitted').order('submitted_at',{ascending:true}),
   supabase.from('makeup_participation').select('id,submitted_at,arrangement,reflection,profiles(full_name),events(title)').eq('status','submitted').order('submitted_at',{ascending:true})
  ])
  for(const x of [a,t,m])if(x.error)setError(x.error.message)
  setAssignments((a.data??[]) as unknown as AssignmentTask[]);setTeachings((t.data??[]) as unknown as TeachingTask[]);setMakeups((m.data??[]) as unknown as MakeupTask[])
 }
 useEffect(()=>{void load()},[])
 async function reviewMakeup(id:string,approve:boolean){
  if(!supabase)return
  const note=window.prompt(approve?'Optional verification note':'Reason for not verifying this submission')??''
  if(!approve&&!note.trim())return
  setBusy(id);setError('')
  const {error}=await supabase.rpc('review_makeup_participation',{p_id:id,p_approve:approve,p_note:note.trim()||null})
  setBusy('');if(error)setError(error.message);else{setNotice(approve?'Make-up participation verified.':'Make-up participation not verified.');await load()}
 }
 const total=assignments.length+teachings.length+makeups.length
 return <div className="people-page">
  <div className="section-heading"><div><div className="eyebrow">Coordinator workspace</div><h2>My Pending Tasks</h2><p className="muted">Work awaiting your review for your assigned group.</p></div><span className="pill">{total} pending</span></div>
  {notice&&<div className="success-message" role="status">{notice}</div>}{error&&<div className="error-message" role="alert">{error}</div>}
  <div className="dashboard-grid">
   <button className="card tile" onClick={()=>onNavigate('Learning & Resources')}><div className="eyebrow">Assignments</div><div className="tile-title">{assignments.length} to assess</div><div className="muted tile-copy">Review mentee answers and submit marks and feedback.</div></button>
   <button className="card tile" onClick={()=>onNavigate('Learning & Resources')}><div className="eyebrow">Teaching reviews</div><div className="tile-title">{teachings.length} to review</div><div className="muted tile-copy">Read weekly teaching reflections and provide comments.</div></button>
   <div className="card tile"><div className="eyebrow">Make-up participation</div><div className="tile-title">{makeups.length} to verify</div><div className="muted tile-copy">Review alternative participation and mentee reflections.</div></div>
  </div>
  <section className="card"><div className="section-heading"><h3>Assignment assessments</h3><button onClick={()=>onNavigate('Learning & Resources')}>Open assessment workspace</button></div>
   {assignments.length===0?<p className="muted">No assignment assessments are pending.</p>:<div className="data-list">{assignments.map(x=><div className="data-row" key={x.id}><div><strong>{x.profiles?.full_name??'Mentee'}</strong><div className="muted">{x.assignments?.title??'Assignment'} · {new Date(x.submitted_at).toLocaleString()} · {x.is_late?'Late':'On time'}</div></div><span className="status-tag">{x.status.replaceAll('_',' ')}</span></div>)}</div>}
  </section>
  <section className="card"><div className="section-heading"><h3>Teaching reviews</h3><button onClick={()=>onNavigate('Learning & Resources')}>Open review workspace</button></div>
   {teachings.length===0?<p className="muted">No teaching reflections are pending review.</p>:<div className="data-list">{teachings.map(x=><div className="data-row" key={x.id}><div><strong>{x.profiles?.full_name??'Mentee'}</strong><div className="muted">{x.teaching_reviews?.title??'Weekly teaching'} · {new Date(x.submitted_at).toLocaleString()} · {x.is_late?'Late':'On time'}</div></div><span className="status-tag">Submitted</span></div>)}</div>}
  </section>
  <section className="card"><h3>Make-up participation verification</h3>
   {makeups.length===0?<p className="muted">No make-up submissions are pending verification.</p>:<div className="data-list">{makeups.map(x=><article className="card" key={x.id}><strong>{x.profiles?.full_name??'Mentee'} · {x.events?.title??'Event'}</strong><p className="muted">Submitted {new Date(x.submitted_at).toLocaleString()}</p><p><strong>Arrangement:</strong> {x.arrangement}</p><p><strong>Reflection:</strong> {x.reflection}</p><div className="year-actions"><button disabled={!!busy} onClick={()=>void reviewMakeup(x.id,true)}>{busy===x.id?'Saving…':'Verify'}</button><button disabled={!!busy} onClick={()=>void reviewMakeup(x.id,false)}>Do not verify</button></div></article>)}</div>}
  </section>
 </div>
}
