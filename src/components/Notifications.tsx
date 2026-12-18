import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Notice={id:string;notification_type:string;title:string;body:string|null;link_path:string|null;metadata:Record<string,unknown>;read_at:string|null;created_at:string}
const labels:Record<string,string>={announcement:'Announcement',follow_up_due:'Follow-up due',event:'Event',event_reminder:'Event reminder',assignment:'Assignment',assignment_feedback:'Assignment feedback',teaching_review:'Teaching review',bible_reminder:'Bible reading',transfer:'Membership transfer',security:'Account security',system:'SAFOMS update',support:'Support'}
type Role='gsa'|'central_admin'|'coordinator'|'mentee'
export default function Notifications({onNavigate,role}:{onNavigate:(destination:string)=>void;role:Role}){
 const [items,setItems]=useState<Notice[]>([]),[busy,setBusy]=useState(''),[error,setError]=useState(''),[notice,setNotice]=useState('')
 async function load(){
  if(!supabase)return
  const {data,error}=await supabase.from('notifications').select('id,notification_type,title,body,link_path,metadata,read_at,created_at').order('created_at',{ascending:false}).limit(100)
  if(error)setError(error.message);else setItems((data??[]) as Notice[])
 }
 useEffect(()=>{
  void load()
  if(!supabase)return
  const client=supabase
  const channel=client.channel('my-notifications')
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'notifications'},payload=>{
    const incoming=payload.new as Notice
    setItems(current=>current.some(item=>item.id===incoming.id)?current:[incoming,...current].slice(0,100))
   })
   .on('postgres_changes',{event:'UPDATE',schema:'public',table:'notifications'},payload=>{
    const updated=payload.new as Notice
    setItems(current=>current.map(item=>item.id===updated.id?{...item,...updated}:item))
   })
   .subscribe()
  return ()=>{void client.removeChannel(channel)}
 },[])
 const unread=items.filter(x=>!x.read_at).length
 async function markRead(id:string){
  if(!supabase)return
  setBusy(id);setError('')
  const {error}=await supabase.rpc('mark_notification_read',{p_notification_id:id})
  setBusy('');if(error)setError(error.message);else setItems(v=>v.map(x=>x.id===id?{...x,read_at:new Date().toISOString()}:x))
 }
 async function markAll(){
  if(!supabase)return
  setBusy('all');setError('')
  const {error}=await supabase.rpc('mark_all_notifications_read')
  setBusy('');if(error)setError(error.message);else{setItems(v=>v.map(x=>({...x,read_at:x.read_at??new Date().toISOString()})));setNotice('All notifications marked as read.')}
 }
 function open(n:Notice){
  if(!n.read_at)void markRead(n.id)
  const path=n.link_path??''
  if(path.includes('activit')||path.includes('event'))onNavigate('Activities')
  else if(path.includes('assignment')||path.includes('teaching')||path.includes('bible')||path.includes('learning'))onNavigate('Learning & Resources')
  else if(path.includes('engagement')||path.includes('follow'))onNavigate(role==='coordinator'?'Engagement & Follow-up':'Engagement')
  else if(path.includes('announcement'))onNavigate('Announcements')
  else if((path.includes('transfer')||path.includes('people'))&&(role==='gsa'||role==='central_admin'))onNavigate('People & Centres')
 }
 return <div className="people-page">
  <div className="section-heading"><div><div className="eyebrow">Your inbox</div><h2>Notifications</h2><p className="muted">Important programme updates and actions related to your account.</p></div><span className="pill">{unread} unread</span></div>
  {notice&&<div className="success-message" role="status">{notice}</div>}{error&&<div className="error-message" role="alert">{error}</div>}
  <section className="card"><div className="section-heading"><h3>Recent notifications</h3><button disabled={!unread||!!busy} onClick={()=>void markAll()}>{busy==='all'?'Updating…':'Mark all as read'}</button></div>
   {items.length===0?<div className="empty-state"><strong>You’re all caught up.</strong><p className="muted">New announcements, reminders and programme updates will appear here.</p></div>:<div className="data-list">{items.map(n=><article className={n.read_at?'data-row':'data-row notification-unread'} key={n.id}><div className="notification-content"><div className="notification-meta"><span className="eyebrow">{labels[n.notification_type]??'Notification'}</span><span className="muted">{new Date(n.created_at).toLocaleString()}</span>{!n.read_at&&<span className="status-tag status-active">Unread</span>}</div><strong>{n.title}</strong>{n.body&&<p className="muted">{n.body}</p>}{n.link_path&&<button className="text-button" onClick={()=>open(n)}>View related section →</button>}</div>{!n.read_at&&<button disabled={!!busy} onClick={()=>void markRead(n.id)}>{busy===n.id?'Saving…':'Mark read'}</button>}</article>)}</div>}
  </section>
 </div>
}
