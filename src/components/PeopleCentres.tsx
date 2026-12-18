import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabase'

type Centre = { id: string; name: string; address: string | null; is_active: boolean }
type Year = { id: string; name: string; status: string }
type Group = { id: string; group_type: string }

export default function PeopleCentres() {
  const [centres,setCentres]=useState<Centre[]>([])
  const [years,setYears]=useState<Year[]>([])
  const [groups,setGroups]=useState<Group[]>([])
  const [selectedCentre,setSelectedCentre]=useState('')
  const [selectedGroup,setSelectedGroup]=useState('')
  const [activeYear,setActiveYear]=useState('')
  const [name,setName]=useState('')
  const [address,setAddress]=useState('')
  const [fullName,setFullName]=useState('')
  const [email,setEmail]=useState('')
  const [role,setRole]=useState('mentee')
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
  }
  useEffect(()=>{void load()},[])
  useEffect(()=>{
    async function loadGroups(){
      if(!supabase||!selectedCentre){setGroups([]);setSelectedGroup('');return}
      const {data,error}=await supabase.rpc('list_centre_groups',{p_centre_id:selectedCentre})
      if(error)setError(error.message);else {setGroups(data??[]);setSelectedGroup(data?.[0]?.id??'')}
    }
    void loadGroups()
  },[selectedCentre])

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
    const args={p_email:email,p_full_name:fullName,p_role:role,p_centre_id:role==='central_admin'?null:selectedCentre||null,p_group_id:role==='central_admin'?null:selectedGroup||null,p_programme_year_id:role==='central_admin'?null:activeYear||null}
    const {error}=await supabase.rpc('create_user_invitation',args)
    setBusy(false)
    if(error)setError(error.message);else {setNotice('Invitation record created. Email delivery still requires the invitation service to be configured.');setEmail('');setFullName('')}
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
        {role!=='central_admin'&&<><label>Centre<select required value={selectedCentre} onChange={e=>setSelectedCentre(e.target.value)}><option value="">Select centre</option>{centres.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Group<select required value={selectedGroup} onChange={e=>setSelectedGroup(e.target.value)}><option value="">Select group</option>{groups.map(g=><option key={g.id} value={g.id}>{g.group_type==='married'?'Married':'Singles'}</option>)}</select></label><label>Active programme year<select required value={activeYear} onChange={e=>setActiveYear(e.target.value)}><option value="">Select active year</option>{years.map(y=><option key={y.id} value={y.id}>{y.name}</option>)}</select></label></>}
        <button className="primary-button" disabled={busy}>{busy?'Saving…':'Create invitation'}</button></form>
      </section>
    </div>
    <section className="card centres-list"><h3>Centres</h3>{centres.length===0?<p className="muted">No centres have been created yet.</p>:<div className="data-list">{centres.map(c=><div className="data-row" key={c.id}><div><strong>{c.name}</strong><div className="muted">{c.address||'No address added'}</div></div><span className="pill">{c.is_active?'Active':'Inactive'}</span></div>)}</div>}</section>
  </div>
}