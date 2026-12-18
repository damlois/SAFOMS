import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabase'

type Centre={id:string;name:string}
type Group={id:string;group_type:string;centre_id:string}
type Transfer={id:string;person_id:string;from_centre_id:string;from_group_id:string;to_centre_id:string;to_group_id:string;requested_at:string;status:string}
type Assignment={id:string;coordinator_id:string;centre_id:string;group_id:string;programme_year_id:string}
type Person={id:string;full_name:string;email:string;is_deactivated?:boolean}
type Role={user_id:string}

export default function CoordinatorTransfers(){
 const [centres,setCentres]=useState<Centre[]>([])
 const [groups,setGroups]=useState<Group[]>([])
 const [people,setPeople]=useState<Person[]>([])
 const [coordinatorIds,setCoordinatorIds]=useState<string[]>([])
 const [transfers,setTransfers]=useState<Transfer[]>([])
 const [assignments,setAssignments]=useState<Assignment[]>([])
 const [yearId,setYearId]=useState('')
 const [replaceId,setReplaceId]=useState('')
 const [assignGroup,setAssignGroup]=useState('')
 const [assignCoordinator,setAssignCoordinator]=useState('')
 const [assignReason,setAssignReason]=useState('')
 const [newCoordinator,setNewCoordinator]=useState('')
 const [reason,setReason]=useState('')
 const [busy,setBusy]=useState(false)
 const [notice,setNotice]=useState('')
 const [error,setError]=useState('')
 async function load(){
  if(!supabase)return
  const [c,g,p,t,a,y,r]=await Promise.all([
   supabase.from('centres').select('id,name').order('name'),
   supabase.from('centre_groups').select('id,group_type,centre_id'),
   supabase.from('profiles').select('id,full_name,email,is_deactivated').order('full_name'),
   supabase.from('membership_transfer_requests').select('*').eq('status','pending').order('requested_at'),
   supabase.from('coordinator_assignments').select('id,coordinator_id,centre_id,group_id,programme_year_id').is('ends_at',null),
   supabase.from('programme_years').select('id').eq('status','active').maybeSingle(),
   supabase.from('user_role_assignments').select('user_id').eq('role','coordinator')
  ])
  for(const e of [c.error,g.error,p.error,t.error,a.error,y.error,r.error])if(e)setError(e.message)
  setCentres(c.data??[]);setGroups(g.data??[]);setPeople((p.data??[]) as Person[]);setCoordinatorIds((r.data??[]).map((x:Role)=>x.user_id));setTransfers(t.data??[]);setAssignments(a.data??[]);setYearId(y.data?.id??'')
 }
 useEffect(()=>{void load()},[])
 const person=(id:string)=>people.find(p=>p.id===id)
 const centre=(id:string)=>centres.find(c=>c.id===id)?.name??'Centre'
 const group=(id:string)=>{const g=groups.find(x=>x.id===id);return g?.group_type==='married'?'Married':g?.group_type==='singles'?'Singles':'Group'}
 async function decide(id:string,approve:boolean){if(!supabase)return;setBusy(true);setError('');const {error}=await supabase.rpc('decide_membership_transfer',{p_request_id:id,p_approve:approve,p_reason:approve?'Approved by Central Admin':'Not approved by Central Admin'});setBusy(false);if(error)setError(error.message);else{setNotice(approve?'Transfer approved.':'Transfer rejected.');await load()}}

 async function assign(e:FormEvent){
  e.preventDefault();if(!supabase)return
  const selected=groups.find(g=>g.id===assignGroup)
  if(!selected||!yearId){setError('Select an available group in the active programme year.');return}
  setBusy(true);setError('');setNotice('')
  const {error}=await supabase.rpc('assign_group_coordinator',{p_coordinator_id:assignCoordinator,p_centre_id:selected.centre_id,p_group_id:selected.id,p_programme_year_id:yearId,p_reason:assignReason})
  setBusy(false)
  if(error)setError(error.message);else{setNotice('Coordinator assigned to the group.');setAssignGroup('');setAssignCoordinator('');setAssignReason('');await load()}
 }
 async function replace(e:FormEvent){e.preventDefault();if(!supabase)return;setBusy(true);setError('');setNotice('');const {error}=await supabase.rpc('replace_group_coordinator',{p_current_assignment_id:replaceId,p_new_coordinator_id:newCoordinator,p_reason:reason});setBusy(false);if(error)setError(error.message);else{setNotice('Coordinator assignment replaced. Historical assignment retained; open follow-ups and unpublished responsibilities transferred. Original authorship is preserved.');setReplaceId('');setNewCoordinator('');setReason('');await load()}}
 return <div className="people-page">
  <div className="section-heading"><div><div className="eyebrow">Administration</div><h2>Coordinator & Transfers</h2><p className="muted">Replace group Coordinators and review mentee transfer requests.</p></div><span className="pill">{transfers.length} pending transfers</span></div>
  {notice&&<div className="success-message" role="status">{notice}</div>}{error&&<div className="error-message" role="alert">{error}</div>}

  <section className="card"><h3>Assign a Coordinator to an unassigned group</h3><p className="muted">Only active Coordinators can be assigned. A Coordinator can hold one group assignment per programme year.</p>
   <form className="stack-form" onSubmit={assign}>
    <label>Group<select required value={assignGroup} onChange={e=>setAssignGroup(e.target.value)}><option value="">Select unassigned group</option>{groups.filter(g=>!assignments.some(a=>a.group_id===g.id)).map(g=><option key={g.id} value={g.id}>{centre(g.centre_id)} · {group(g.id)}</option>)}</select></label>
    <label>Coordinator<select required value={assignCoordinator} onChange={e=>setAssignCoordinator(e.target.value)}><option value="">Select Coordinator</option>{people.filter(p=>coordinatorIds.includes(p.id)&&!p.is_deactivated&&!assignments.some(a=>a.coordinator_id===p.id)).map(p=><option key={p.id} value={p.id}>{p.full_name} · {p.email}</option>)}</select></label>
    <label>Reason<input required minLength={10} value={assignReason} onChange={e=>setAssignReason(e.target.value)} placeholder="Reason for assignment (at least 10 characters)"/></label>
    <button className="primary-button" disabled={busy||!yearId||!assignGroup||!assignCoordinator||assignReason.trim().length<10}>{busy?'Saving…':'Assign Coordinator'}</button>
   </form>
   {!yearId&&<p className="muted">An active programme year is required before assigning Coordinators.</p>}
  </section>
  <section className="card"><h3>Replace a Coordinator</h3><p className="muted">The previous assignment remains in history; the replacement takes over the active group assignment.</p>
   <form className="stack-form" onSubmit={replace}><label>Current group assignment<select required value={replaceId} onChange={e=>setReplaceId(e.target.value)}><option value="">Select assignment</option>{assignments.map(a=><option key={a.id} value={a.id}>{centre(a.centre_id)} · {group(a.group_id)} · {person(a.coordinator_id)?.full_name??'Coordinator'}</option>)}</select></label><label>Replacement Coordinator<select required value={newCoordinator} onChange={e=>setNewCoordinator(e.target.value)}><option value="">Select Coordinator</option>{people.filter(p=>coordinatorIds.includes(p.id)&&!p.is_deactivated&&p.id!==assignments.find(a=>a.id===replaceId)?.coordinator_id).map(p=><option key={p.id} value={p.id}>{p.full_name} · {p.email}</option>)}</select></label><label>Reason<input required value={reason} onChange={e=>setReason(e.target.value)} minLength={10} placeholder="Reason for replacement (at least 10 characters)"/></label><button className="primary-button" disabled={busy||!yearId||!replaceId||!newCoordinator||reason.trim().length<10}>{busy?'Saving…':'Replace Coordinator'}</button></form>
   {!yearId&&<p className="muted">An active programme year is required for current group assignments.</p>}
  </section>
  <section className="card"><h3>Pending transfer requests</h3>{transfers.length===0?<p className="muted">There are no pending transfer requests.</p>:<div className="data-list">{transfers.map(t=><div className="transfer-row" key={t.id}><div><strong>{person(t.person_id)?.full_name??'Mentee'}</strong><div className="muted">{centre(t.from_centre_id)} · {group(t.from_group_id)} <span aria-hidden="true">→</span> {centre(t.to_centre_id)} · {group(t.to_group_id)}</div><div className="muted">{new Date(t.requested_at).toLocaleDateString()}</div></div><div className="year-actions"><button disabled={busy} onClick={()=>void decide(t.id,true)}>Approve</button><button disabled={busy} onClick={()=>void decide(t.id,false)}>Reject</button></div></div>)}</div>}</section>
 </div>
}