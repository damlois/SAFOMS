import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Member={id:string;person_id:string;status:string;profiles:{full_name:string;email:string;phone:string|null;photo_url:string|null}|null}
type GroupInfo={id:string;centre_id:string;group_id:string;programme_year_id:string;centres:{name:string}|null;centre_groups:{group_type:string}|null;programme_years:{name:string}|null}
export default function MyGroup(){
 const [group,setGroup]=useState<GroupInfo|null>(null),[members,setMembers]=useState<Member[]>([])
 const [loading,setLoading]=useState(true),[error,setError]=useState('')
 useEffect(()=>{void load()},[])
 async function load(){
  if(!supabase)return
  setLoading(true);setError('')
  const user=(await supabase.auth.getUser()).data.user
  if(!user){setLoading(false);return}
  const {data:year,error:yearError}=await supabase.from('programme_years').select('id,name').eq('status','active').maybeSingle()
  if(yearError){setError(yearError.message);setLoading(false);return}
  if(!year){setLoading(false);return}
  const {data:assignments,error:assignmentError}=await supabase.from('coordinator_assignments').select('id,centre_id,group_id,programme_year_id,centres(name),centre_groups(group_type),programme_years(name)').eq('coordinator_id',user.id).eq('programme_year_id',year.id).lte('starts_at',new Date().toISOString()).is('ends_at',null).order('starts_at',{ascending:false}).limit(1)
  if(assignmentError){setError(assignmentError.message);setLoading(false);return}
  const current=(assignments??[])[0] as unknown as GroupInfo|undefined
  if(!current){setGroup(null);setMembers([]);setLoading(false);return}
  setGroup(current)
  const {data,error:memberError}=await supabase.from('memberships').select('id,person_id,status,profiles(full_name,email,phone,photo_url)').eq('programme_year_id',year.id).eq('group_id',current.group_id).order('joined_at',{ascending:true})
  if(memberError)setError(memberError.message)
  setMembers((data??[]) as unknown as Member[])
  setLoading(false)
 }
 return <section className="card">
  <div className="section-heading"><div><div className="eyebrow">Coordinator workspace</div><h2>My Group</h2><p className="muted">Mentees assigned to your group in the active programme year.</p></div><button onClick={()=>void load()}>Refresh</button></div>
  {loading?<p className="muted">Loading your group…</p>:error?<div className="error-message">{error}</div>:!group?<div className="empty-state"><h3>No active group assignment</h3><p className="muted">Your Central Admin needs to assign you to a centre and group for the active programme year.</p></div>:<>
   <div className="dashboard-grid">
    <div className="card tile"><div className="eyebrow">Centre</div><div className="tile-title">{group.centres?.name??'Assigned centre'}</div></div>
    <div className="card tile"><div className="eyebrow">Group</div><div className="tile-title">{group.centre_groups?.group_type??'Assigned group'}</div></div>
    <div className="card tile"><div className="eyebrow">Programme year</div><div className="tile-title">{group.programme_years?.name??'Active year'}</div></div>
    <div className="card tile"><div className="eyebrow">Mentees</div><div className="tile-title">{members.length}</div></div>
   </div>
   <h3>Mentee directory</h3>
   {members.length===0?<p className="muted">No mentees are currently assigned to this group.</p>:members.map(m=><div className="data-row" key={m.id}>
    <div style={{display:'flex',alignItems:'center',gap:12}}>
     {m.profiles?.photo_url?<img src={m.profiles.photo_url} alt="" style={{width:38,height:38,borderRadius:'50%',objectFit:'cover'}}/>:<span className="avatar">{(m.profiles?.full_name??'?').slice(0,1).toUpperCase()}</span>}
     <div><strong>{m.profiles?.full_name??'Mentee'}</strong><div className="muted">{m.profiles?.email??''}{m.profiles?.phone?' · '+m.profiles.phone:''}</div></div>
    </div><span className="status-tag">{m.status.replaceAll('_',' ')}</span>
   </div>)}
  </>}
 </section>
}
