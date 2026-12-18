import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabase'

type Centre = { id: string; name: string; address: string | null; is_active: boolean }
type Year = { id: string; name: string; status: string }
type Group = { id: string; group_type: string }
type Account = { id: string; full_name: string; email: string; is_deactivated: boolean; role: string }

export default function PeopleCentres() {
  const [centres,setCentres]=useState<Centre[]>([])
  const [accounts,setAccounts]=useState<Account[]>([])
  const [reasons,setReasons]=useState<Record<string,string>>({})
  const [years,setYears]=useState<Year[]>([])
  const [groups,setGroups]=useState<Group[]>([])
  const [inviteCentre,setInviteCentre]=useState('')
  const [inviteGroup,setInviteGroup]=useState('')
  const [returnCentre,setReturnCentre]=useState('')
  const [returnGroup,setReturnGroup]=useState('')
  const [inviteGroups,setInviteGroups]=useState<Group[]>([])
  const [returnGroups,setReturnGroups]=useState<Group[]>([])
  const [activeYear,setActiveYear]=useState('')
  const [name,setName]=useState('')
  const [address,setAddress]=useState('')
  const [fullName,setFullName]=useState('')
  const [email,setEmail]=useState('')
  const [role,setRole]=useState('mentee')
  const [returningMentee,setReturningMentee]=useState('')
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')
  const [error,setError]=useState('')

  async function load() {
    if(!supabase)return
    const [c,y]=await Promise.all([
      supabase.from('centres').select('id,name,address,is_active').order('name'),
      supabase.from('programme_years').select('id,name,status').eq('status','active').order('starts_on',{ascending:false})
    ])
    if(c.error)setError(c.error.message);else setCentres(c.data??[])
    if(y.error)setError(y.error.message);else {setYears(y.data??[]);setActiveYear(y.data?.[0]?.id??'')}
    const [p,r]=await Promise.all([supabase.from('profiles').select('id,full_name,email,is_deactivated').order('full_name'),supabase.from('user_role_assignments').select('user_id,role')])
    if(p.error)setError(p.error.message);else if(r.error)setError(r.error.message);else setAccounts((p.data??[]).map(profile=>({...profile,role:(r.data??[]).find(item=>item.user_id===profile.id)?.role??'unassigned'})))
  }
  useEffect(()=>{void load()},[])
  useEffect(()=>{
    async function loadInviteGroups(){
      if(!supabase||!inviteCentre){setInviteGroups([]);setInviteGroup('');return}
      const {data,error}=await supabase.rpc('list_centre_groups',{p_centre_id:inviteCentre})
      if(error)setError(error.message);else {setInviteGroups(data??[]);setInviteGroup(data?.[0]?.id??'')}
    }
    void loadInviteGroups()
  },[inviteCentre])
  useEffect(()=>{
    async function loadReturnGroups(){
      if(!supabase||!returnCentre){setReturnGroups([]);setReturnGroup('');return}
      const {data,error}=await supabase.rpc('list_centre_groups',{p_centre_id:returnCentre})
      if(error)setError(error.message);else {setReturnGroups(data??[]);setReturnGroup(data?.[0]?.id??'')}
    }
    void loadReturnGroups()
  },[returnCentre])

  async function createCentre(e:FormEvent){
    e.preventDefault();if(!supabase)return
    setBusy(true);setError('');setNotice('')
    const {error}=await supabase.rpc('create_centre_with_groups',{p_name:name,p_address:address||null})
    setBusy(false)
    if(error)setError(error.message);else {setNotice('Centre created with Married and Singles groups.');setName('');setAddress('');await load()}
  }
  async function invite(e:FormEvent){
    e.preventDefault();if(!supabase)return
    setBusy(true);setError('');setNotice('')
    const args={p_email:email,p_full_name:fullName,p_role:role,p_centre_id:role==='central_admin'?null:inviteCentre||null,p_group_id:role==='central_admin'?null:inviteGroup||null,p_programme_year_id:role==='central_admin'?null:activeYear||null}
    const {data:invitationId,error}=await supabase.rpc('create_user_invitation',args)
    if(error){setBusy(false);setError(error.message);return}
    const {data:delivery,error:deliveryError}=await supabase.functions.invoke('send-invitation',{body:{invitation_id:invitationId}})
    setBusy(false)
    if(deliveryError||delivery?.error){setError('Invitation record created, but email delivery failed: '+(deliveryError?.message||delivery?.error||'Unknown delivery error'))}
    else {setNotice('Invitation email sent. The recipient can use the secure invitation link or sign in with an email code.');setEmail('');setFullName('')}
  }

  async function enrolReturningMentee(e:FormEvent){
    e.preventDefault();if(!supabase)return
    if(!activeYear||!returnCentre||!returnGroup||!returningMentee){setError('Select a mentee, centre, group and active programme year.');return}
    setBusy(true);setError('');setNotice('')
    const {error}=await supabase.rpc('enrol_returning_mentee',{p_person_id:returningMentee,p_centre_id:returnCentre,p_group_id:returnGroup,p_programme_year_id:activeYear})
    setBusy(false)
    if(error)setError(error.message);else{setNotice('Returning mentee enrolled. Their previous programme-year records remain unchanged.');setReturningMentee('')}
  }
  async function changeAccountStatus(account:Account){
    if(!supabase)return
    const reason=(reasons[account.id]??'').trim()
    if(reason.length<5){setError('Enter a reason of at least five characters.');return}
    setBusy(true);setError('');setNotice('')
    const {error}=await supabase.rpc('set_account_deactivation',{p_user_id:account.id,p_deactivated:!account.is_deactivated,p_reason:reason})
    setBusy(false)
    if(error)setError(error.message);else{setNotice(account.is_deactivated?'Account reactivated.':'Account deactivated.');setReasons(v=>({...v,[account.id]:''}));await load()}
  }
  return <div className="people-page">
    <div className="section-heading"><div><div className="eyebrow">Administration</div><h2>People & Centres</h2><p className="muted">Manage centres, groups and programme invitations.</p></div><span className="pill">{centres.length} centres</span></div>
    {notice&&<div className="success-message" role="status">{notice}</div>}{error&&<div className="error-message" role="alert">{error}</div>}
    <div className="people-grid">
      <section className="card"><h3>Create a centre</h3><p className="muted">Each new centre automatically receives Married and Singles groups.</p>
        <form className="stack-form" onSubmit={createCentre}><label>Centre name<input required value={name} onChange={e=>setName(e.target.value)} placeholder="e.g. Lekki Centre"/></label><label>Address (optional)<input value={address} onChange={e=>setAddress(e.target.value)} placeholder="Centre address"/></label><button className="primary-button" disabled={busy}>{busy?'Saving…':'Create centre'}</button></form>
      </section>
      <section className="card"><h3>Invite a user</h3><p className="muted">All users except the initial GSA must be invited.</p>
        <form className="stack-form" onSubmit={invite}><label>Full name<input required value={fullName} onChange={e=>setFullName(e.target.value)}/></label><label>Email address<input required type="email" value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Role<select value={role} onChange={e=>setRole(e.target.value)}><option value="mentee">Mentee</option><option value="coordinator">Center Coordinator</option><option value="central_admin">Central Admin</option></select></label>
        {role!=='central_admin'&&<><label>Centre<select required value={inviteCentre} onChange={e=>setInviteCentre(e.target.value)}><option value="">Select centre</option>{centres.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Group<select required value={inviteGroup} onChange={e=>setInviteGroup(e.target.value)}><option value="">Select group</option>{inviteGroups.map(g=><option key={g.id} value={g.id}>{g.group_type==='married'?'Married':'Singles'}</option>)}</select></label><label>Active programme year<select required value={activeYear} onChange={e=>setActiveYear(e.target.value)}><option value="">Select active year</option>{years.map(y=><option key={y.id} value={y.id}>{y.name}</option>)}</select></label></>}
        <button className="primary-button" disabled={busy}>{busy?'Saving…':'Create invitation'}</button></form>
      </section>
    </div>

    <section className="card"><h3>Enrol a returning mentee</h3><p className="muted">Add an existing Mentee account to the active programme year without creating a duplicate identity or changing past programme records.</p>
      <form className="stack-form" onSubmit={enrolReturningMentee}>
        <label>Existing mentee<select required value={returningMentee} onChange={e=>setReturningMentee(e.target.value)}><option value="">Select mentee</option>{accounts.filter(a=>a.role==='mentee'&&!a.is_deactivated).map(a=><option key={a.id} value={a.id}>{a.full_name} · {a.email}</option>)}</select></label>
        <label>Centre<select required value={returnCentre} onChange={e=>setReturnCentre(e.target.value)}><option value="">Select centre</option>{centres.filter(c=>c.is_active).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label>Group<select required value={returnGroup} onChange={e=>setReturnGroup(e.target.value)}><option value="">Select group</option>{returnGroups.map(g=><option key={g.id} value={g.id}>{g.group_type==='married'?'Married':'Singles'}</option>)}</select></label>
        <label>Active programme year<select required value={activeYear} onChange={e=>setActiveYear(e.target.value)}><option value="">Select active year</option>{years.map(y=><option key={y.id} value={y.id}>{y.name}</option>)}</select></label>
        <button className="primary-button" disabled={busy||!returningMentee||!returnCentre||!returnGroup||!activeYear}>{busy?'Saving…':'Enrol returning mentee'}</button>
      </form>
      {!activeYear&&<p className="muted">An active programme year is required.</p>}
    </section>
    <section className="card centres-list"><h3>Accounts</h3><p className="muted">Deactivate access without deleting the account or its history. Every change requires a reason and is audited.</p>{accounts.length===0?<p className="muted">No accounts found.</p>:<div className="data-list">{accounts.map(account=><div className="data-row" key={account.id}><div style={{flex:1,minWidth:0}}><strong>{account.full_name}</strong><div className="muted">{account.email} · {account.role.replace('_',' ')}</div><div className="muted">{account.is_deactivated?'Deactivated':'Active'}</div><input aria-label={'Reason for '+account.full_name} placeholder="Reason (required)" value={reasons[account.id]??''} onChange={e=>setReasons(v=>({...v,[account.id]:e.target.value}))}/></div><button className={account.is_deactivated?'secondary-button':'danger-button'} disabled={busy} onClick={()=>void changeAccountStatus(account)}>{account.is_deactivated?'Reactivate':'Deactivate'}</button></div>)}</div>}</section>
    <section className="card centres-list"><h3>Centres</h3>{centres.length===0?<p className="muted">No centres have been created yet.</p>:<div className="data-list">{centres.map(c=><div className="data-row" key={c.id}><div><strong>{c.name}</strong><div className="muted">{c.address||'No address added'}</div></div><span className="pill">{c.is_active?'Active':'Inactive'}</span></div>)}</div>}</section>
  </div>
}