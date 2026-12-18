import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type EventRow={id:string;title:string;description:string|null;starts_at:string;ends_at:string;attendance_mode:string;venue:string|null;online_url:string|null;event_categories:{name:string}|null}
type Attendance={id:string;event_id:string;clocked_in_at:string;clocked_out_at:string|null;duration_minutes:number|null;points:number|null;method:string}
type Makeup={id:string;event_id:string;arrangement:string;reflection:string;status:string;submitted_at:string;review_note:string|null;points:number|null}

export default function Activities(){
 const [events,setEvents]=useState<EventRow[]>([]),[attendance,setAttendance]=useState<Attendance[]>([]),[makeups,setMakeups]=useState<Makeup[]>([])
 const [arrangement,setArrangement]=useState<Record<string,string>>({}),[reflection,setReflection]=useState<Record<string,string>>({})
 const [busy,setBusy]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('')
 async function load(){
  if(!supabase)return
  const [e,a,m]=await Promise.all([
   supabase.from('events').select('id,title,description,starts_at,ends_at,attendance_mode,venue,online_url,event_categories(name)').eq('publication_status','published').order('starts_at',{ascending:true}),
   supabase.from('event_attendance').select('id,event_id,clocked_in_at,clocked_out_at,duration_minutes,points,method').order('clocked_in_at',{ascending:false}),
   supabase.from('makeup_participation').select('id,event_id,arrangement,reflection,status,submitted_at,review_note,points').order('submitted_at',{ascending:false})
  ])
  for(const x of [e,a,m])if(x.error)setError(x.error.message)
  setEvents((e.data??[]) as unknown as EventRow[]);setAttendance(a.data??[]);setMakeups(m.data??[])
 }
 useEffect(()=>{void load()},[])
 async function clockIn(eventId:string){
  if(!supabase)return
  setBusy(eventId);setError('');setNotice('')
  const {error}=await supabase.rpc('clock_in_event',{p_event_id:eventId,p_method:'online_clock_in',p_qr_token:null})
  setBusy('');if(error)setError(error.message);else{setNotice('You are clocked in. Remember to clock out when the session ends.');await load()}
 }
 async function clockOut(id:string){
  if(!supabase)return
  setBusy(id);setError('');const {error}=await supabase.rpc('clock_out_event',{p_attendance_id:id})
  setBusy('');if(error)setError(error.message);else{setNotice('Clock-out recorded.');await load()}
 }
 async function submitMakeup(eventId:string){
  if(!supabase)return
  setBusy(eventId);setError('');setNotice('')
  const {error}=await supabase.rpc('submit_makeup_participation',{p_event_id:eventId,p_arrangement:arrangement[eventId]??'',p_reflection:reflection[eventId]??''})
  setBusy('');if(error)setError(error.message);else{setNotice('Make-up participation submitted for Coordinator verification.');setArrangement(v=>({...v,[eventId]:''}));setReflection(v=>({...v,[eventId]:''}));await load()}
 }
 const fmt=(value:string)=>new Date(value).toLocaleString()
 const openAttendance=(id:string)=>attendance.find(a=>a.event_id===id&&!a.clocked_out_at)
 return <div className="people-page">
  <div className="section-heading"><div><div className="eyebrow">Your programme</div><h2>Activities & Attendance</h2><p className="muted">View published events, record online participation and follow your attendance history.</p></div><span className="pill">{events.length} published events</span></div>
  {notice&&<div className="success-message" role="status">{notice}</div>}{error&&<div className="error-message" role="alert">{error}</div>}
  <section className="card"><h3>Upcoming & current events</h3>{events.filter(e=>new Date(e.ends_at)>=new Date()).length===0?<p className="muted">There are no upcoming events available to your programme membership.</p>:<div className="data-list">{events.filter(e=>new Date(e.ends_at)>=new Date()).map(e=>{const active=new Date()>=new Date(e.starts_at)&&new Date()<=new Date(e.ends_at);const record=openAttendance(e.id);const hasMakeup=makeups.some(m=>m.event_id===e.id&&['submitted','approved'].includes(m.status));return <article className="card" key={e.id}><div className="section-heading"><div><strong>{e.title}</strong><div className="muted">{e.event_categories?.name??'Programme event'} · {fmt(e.starts_at)} – {fmt(e.ends_at)}</div>{e.venue&&<div className="muted">{e.venue}</div>}{e.description&&<p>{e.description}</p>}</div><span className="status-tag">{active?'In progress':e.attendance_mode}</span></div>{e.online_url&&<p><a href={e.online_url} target="_blank" rel="noreferrer">Open online meeting</a></p>}{active&&e.attendance_mode!=='onsite'&&!record&&<button className="primary-button" disabled={!!busy} onClick={()=>void clockIn(e.id)}>{busy===e.id?'Recording…':'Clock in online'}</button>}{record&&<div className="year-actions"><span className="muted">Clocked in {fmt(record.clocked_in_at)}</span><button disabled={!!busy} onClick={()=>void clockOut(record.id)}>{busy===record.id?'Saving…':'Clock out'}</button></div>}</article>})}</div>}</section>
  <section className="card"><h3>Make-up participation for past events</h3><p className="muted">Submit a make-up record after the scheduled event has ended. Your Coordinator will verify it.</p>{events.filter(e=>new Date(e.ends_at)<new Date()&&!makeups.some(m=>m.event_id===e.id&&['submitted','approved'].includes(m.status))).length===0?<p className="muted">No past events are currently eligible for a new make-up submission.</p>:events.filter(e=>new Date(e.ends_at)<new Date()&&!makeups.some(m=>m.event_id===e.id&&['submitted','approved'].includes(m.status))).map(e=><article className="data-row" key={e.id}><div><strong>{e.title}</strong><div className="muted">{fmt(e.starts_at)} – {fmt(e.ends_at)}</div><label>Approved make-up arrangement<input value={arrangement[e.id]??''} onChange={x=>setArrangement(v=>({...v,[e.id]:x.target.value}))} placeholder="Describe the approved arrangement"/></label><label>Reflection<textarea rows={3} value={reflection[e.id]??''} onChange={x=>setReflection(v=>({...v,[e.id]:x.target.value}))} placeholder="Share your reflection"/></label></div><button disabled={!!busy||!arrangement[e.id]?.trim()||!reflection[e.id]?.trim()} onClick={()=>void submitMakeup(e.id)}>{busy===e.id?'Submitting…':'Submit for verification'}</button></article>)}</section>
  <section className="card"><h3>Attendance history</h3>{attendance.length===0?<p className="muted">No attendance records yet.</p>:<div className="data-list">{attendance.map(a=><div className="data-row" key={a.id}><div><strong>{events.find(e=>e.id===a.event_id)?.title??'Programme event'}</strong><div className="muted">{fmt(a.clocked_in_at)} · {a.method.replaceAll('_',' ')}{a.duration_minutes!==null?' · '+a.duration_minutes+' minutes':''}</div></div><span className="status-tag">{a.clocked_out_at?'Completed':'Clock-out pending'}</span></div>)}</div>}</section>
  <section className="card"><h3>Make-up participation</h3>{makeups.length===0?<p className="muted">No make-up submissions yet.</p>:<div className="data-list">{makeups.map(m=><div className="data-row" key={m.id}><div><strong>{events.find(e=>e.id===m.event_id)?.title??'Programme event'}</strong><div className="muted">{m.arrangement} · Submitted {fmt(m.submitted_at)}</div>{m.review_note&&<div className="muted">Coordinator note: {m.review_note}</div>}</div><span className="status-tag">{m.status.replaceAll('_',' ')}</span></div>)}</div>}</section>
 </div>
}
