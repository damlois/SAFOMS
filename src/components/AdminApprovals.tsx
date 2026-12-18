import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Item = { id: string; title: string; status: string; created_at: string; audience: string; kind: 'event'|'assignment'|'teaching'|'bible'|'announcement'; detail: string }

export default function AdminApprovals() {
  const [items, setItems] = useState<Item[]>([])
  const [notes, setNotes] = useState<Record<string,string>>({})
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function load() {
    if (!supabase) return
    setError('')
    const [events, assignments, teachings, plans, announcements] = await Promise.all([
      supabase.from('events').select('id,title,publication_status,created_at,centre_id,group_id').eq('publication_status','pending_approval').order('created_at',{ascending:false}),
      supabase.from('assignments').select('id,title,publication_status,created_at,centre_id,group_id').eq('publication_status','pending_approval').order('created_at',{ascending:false}),
      supabase.from('teaching_reviews').select('id,title,status,created_at,centre_id,group_id').eq('status','pending_approval').order('created_at',{ascending:false}),
      supabase.from('bible_reading_plans').select('id,title,status,created_at,centre_id,group_id').eq('status','pending_approval').order('created_at',{ascending:false}),
      supabase.from('announcements').select('id,title,status,created_at,centre_id,group_id').eq('status','pending_approval').order('created_at',{ascending:false}),
    ])
    for (const result of [events,assignments,teachings,plans,announcements]) if (result.error) setError(result.error.message)
    const map = (rows: any[]|null, kind: Item['kind'], statusField: 'status'|'publication_status'): Item[] => (rows??[]).map(row=>({
      id:row.id,title:row.title,status:row[statusField],created_at:row.created_at,
      audience:row.group_id?'Specific group':row.centre_id?'Centre-wide':'Organisation-wide',
      kind,detail:kind==='event'?'Event':kind==='assignment'?'Assignment':kind==='teaching'?'Teaching review':'Bible reading plan'
    }))
    setItems([
      ...map(events.data,'event','publication_status'),
      ...map(assignments.data,'assignment','publication_status'),
      ...map(teachings.data,'teaching','status'),
      ...map(plans.data,'bible','status'),
      ...map(announcements.data,'announcement','status'),
    ].sort((a,b)=>new Date(b.created_at).getTime()-new Date(a.created_at).getTime()))
  }

  useEffect(()=>{void load()},[])

  async function decide(item: Item, approve: boolean) {
    if (!supabase) return
    const note = (notes[item.kind+item.id]??'').trim()
    if (!approve && !note) { setError('Add a reason when requesting changes.'); return }
    setBusy(item.kind+item.id); setError(''); setNotice('')
    const calls: Record<Item['kind'],{name:string;args:Record<string,unknown>}> = {
      event:{name:'review_event',args:{p_event_id:item.id,p_approve:approve,p_note:note||'Approved'}},
      assignment:{name:'review_assignment',args:{p_assignment_id:item.id,p_approve:approve,p_note:note||'Approved'}},
      teaching:{name:'review_teaching_publication',args:{p_review:item.id,p_approve:approve,p_note:note||'Approved'}},
      bible:{name:'review_bible_plan_publication',args:{p_plan:item.id,p_approve:approve,p_note:note||'Approved'}},
      announcement:{name:'review_announcement',args:{p_announcement:item.id,p_approve:approve,p_note:note||'Approved'}},
    }
    const call=calls[item.kind]
    const {error}=await supabase.rpc(call.name as any,call.args as any)
    setBusy('')
    if(error) setError(error.message)
    else {setNotice(approve?'Approved and published.':'Changes requested; the creator can revise and resubmit.');setNotes(v=>({...v,[item.kind+item.id]:''}));await load()}
  }

  const label = (kind: Item['kind']) => ({event:'Event',assignment:'Assignment',teaching:'Teaching review',bible:'Bible plan',announcement:'Announcement'}[kind])
  return <div className="people-page">
    <div className="section-heading"><div><div className="eyebrow">Central administration</div><h2>Publication approvals</h2><p className="muted">Review content submitted by Coordinators before it becomes visible to its audience.</p></div><span className="pill">{items.length} awaiting review</span></div>
    {notice&&<div className="success-message" role="status">{notice}</div>}
    {error&&<div className="error-message" role="alert">{error}</div>}
    {items.length===0?<section className="card"><h3>All caught up</h3><p className="muted">There are no items waiting for publication approval.</p><button onClick={()=>void load()}>Refresh</button></section>:
      <div className="data-list">{items.map(item=><article className="card" key={item.kind+item.id}>
        <div className="section-heading"><div><span className="eyebrow">{label(item.kind)} · {item.audience}</span><h3>{item.title}</h3><p className="muted">Submitted {new Date(item.created_at).toLocaleString()}</p></div><span className="status-tag">Pending approval</span></div>
        <label>Review note<textarea rows={2} value={notes[item.kind+item.id]??''} onChange={e=>setNotes(v=>({...v,[item.kind+item.id]:e.target.value}))} placeholder="Add guidance for the creator if changes are needed."/></label>
        <div className="year-actions"><button className="primary-button" disabled={!!busy} onClick={()=>void decide(item,true)}>{busy===item.kind+item.id?'Saving…':'Approve & publish'}</button><button disabled={!!busy||!(notes[item.kind+item.id]??'').trim()} onClick={()=>void decide(item,false)}>Request changes</button></div>
      </article>)}</div>}
  </div>
}
