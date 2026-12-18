import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

import Events from './Events'
type PublishedEvent={id:string;title:string;starts_at:string}
type PendingEvent={id:string;title:string;starts_at:string;centre_id:string|null;group_id:string|null;created_by:string}
type Attendance={id:string;event_id:string;person_id:string;clocked_in_at:string;clocked_out_at:string|null;duration_minutes:number|null;method:string;events:{title:string}|null;profiles:{full_name:string}|null}
type Makeup={id:string;event_id:string;person_id:string;arrangement:string;reflection:string;submitted_at:string;events:{title:string}|null;profiles:{full_name:string}|null}
export default function EventOperations(){
 const [published,setPublished]=useState<PublishedEvent[]>([])
 const [pending,setPending]=useState<PendingEvent[]>([])
 const [attendance,setAttendance]=useState<Attendance[]>([])
 const [makeups,setMakeups]=useState<Makeup[]>([])
 const [qrEvent,setQrEvent]=useState('')
 const [qrToken,setQrToken]=useState('')
 const [notice,setNotice]=useState('')
 const [error,setError]=useState('')
 const [busy,setBusy]=useState(false)
 async function load(){if(!supabase)return;const [e,a,m,p]=await Promise.all([
  supabase.from('events').select('id,title,starts_at,centre_id,group_id,created_by').eq('publication_status','pending_approval').order('starts_at'),
  supabase.from('event_attendance').select('id,event_id,person_id,clocked_in_at,clocked_out_at,duration_minutes,method,events(title),profiles(full_name)').is('clocked_out_at',null).order('clocked_in_at'),
  supabase.from('makeup_participation').select('id,event_id,person_id,arrangement,reflection,submitted_at,events(title),profiles(full_name)').eq('status','submitted').order('submitted_at'),
  supabase.from('events').select('id,title,starts_at').eq('publication_status','published').order('starts_at',{ascending:false})
 ]);for(const x of [e,a,m,p])if(x.error)setError(x.error.message);setPending((e.data??[]) as unknown as PendingEvent[]);setAttendance((a.data??[]) as unknown as Attendance[]);setMakeups((m.data??[]) as unknown as Makeup[]);setPublished(p.data??[])}
 useEffect(()=>{void load()},[])
 async function reviewEvent(id:string,approve:boolean){if(!supabase)return;setBusy(true);setError('');const {error}=await supabase.rpc('review_event',{p_event_id:id,p_approve:approve,p_note:approve?'Approved':'Please revise and resubmit'});setBusy(false);if(error)setError(error.message);else{setNotice(approve?'Event published.':'Changes requested from Coordinator.');await load()}}
 async function issueQr(){if(!supabase||!qrEvent)return;setBusy(true);setError('');setQrToken('');const {data,error}=await supabase.rpc('issue_event_attendance_token',{p_event_id:qrEvent,p_valid_minutes:180});setBusy(false);if(error)setError(error.message);else{setQrToken(data);setNotice('QR attendance token created. Share it only through the event check-in QR workflow. It is shown once.');}}
 async function reviewMakeup(id:string,approve:boolean){if(!supabase)return;setBusy(true);setError('');const {error}=await supabase.rpc('review_makeup_participation',{p_id:id,p_approve:approve,p_note:approve?'Verified':'Not verified'});setBusy(false);if(error)setError(error.message);else{setNotice(approve?'Make-up participation verified.':'Make-up participation rejected.');await load()}}
 async function resolveMissing(id:string){if(!supabase)return;setBusy(true);setError('');const {error}=await supabase.rpc('clock_out_event',{p_attendance_id:id});setBusy(false);if(error)setError(error.message);else{setNotice('Attendance clock-out recorded.');await load()}}
 return <div className="people-page event-ops"><Events/>
  <div className="section-heading"><div><div className="eyebrow">Coordinator & Central Admin tasks</div><h2>Event operations</h2><p className="muted">Review publication, manage check-in and verify make-up participation.</p></div></div>
  {notice&&<div className="success-message" role="status">{notice}</div>}{error&&<div className="error-message" role="alert">{error}</div>}
  <section className="card"><h3>Events awaiting approval</h3>{pending.length===0?<p className="muted">No events awaiting approval.</p>:<div className="data-list">{pending.map(e=><div className="data-row" key={e.id}><div><strong>{e.title}</strong><div className="muted">{new Date(e.starts_at).toLocaleString()}</div></div><div className="year-actions"><button disabled={busy} onClick={()=>void reviewEvent(e.id,true)}>Approve</button><button disabled={busy} onClick={()=>void reviewEvent(e.id,false)}>Request changes</button></div></div>)}</div>}</section>
  <section className="card"><h3>Issue onsite attendance QR</h3><p className="muted">Create a time-limited check-in token for a published event. The raw token is displayed only once.</p><div className="stack-form"><label>Published event<select value={qrEvent} onChange={e=>{setQrEvent(e.target.value);setQrToken('')}}><option value="">Select event</option>{published.map(e=><option key={e.id} value={e.id}>{e.title} · {new Date(e.starts_at).toLocaleDateString()}</option>)}</select></label><button className="primary-button" disabled={busy||!qrEvent} onClick={()=>void issueQr()}>Generate QR token</button>{qrToken&&<div className="token-display"><strong>One-time QR token</strong><code>{qrToken}</code><button type="button" onClick={()=>void navigator.clipboard?.writeText(qrToken)}>Copy token</button></div>}</div></section>
  <section className="card"><h3>Open attendance records</h3>{attendance.length===0?<p className="muted">No open clock-in records.</p>:<div className="data-list">{attendance.map(a=><div className="data-row" key={a.id}><div><strong>{a.profiles?.full_name??'Mentee'}</strong><div className="muted">{a.events?.title??'Event'} · Clocked in {new Date(a.clocked_in_at).toLocaleString()}</div></div><button disabled={busy} onClick={()=>void resolveMissing(a.id)}>Resolve clock-out</button></div>)}</div>}</section>
  <section className="card"><h3>Make-up participation awaiting verification</h3>{makeups.length===0?<p className="muted">No make-up submissions awaiting review.</p>:<div className="data-list">{makeups.map(m=><div className="makeup-row" key={m.id}><div><strong>{m.profiles?.full_name??'Mentee'} · {m.events?.title??'Event'}</strong><div className="muted">Arrangement: {m.arrangement}</div><p>{m.reflection}</p></div><div className="year-actions"><button disabled={busy} onClick={()=>void reviewMakeup(m.id,true)}>Verify</button><button disabled={busy} onClick={()=>void reviewMakeup(m.id,false)}>Reject</button></div></div>)}</div>}</section>
 </div>
}