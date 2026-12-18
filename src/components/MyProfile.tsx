import { useEffect,useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabase'
type Profile={full_name:string;email:string;phone:string;gender:string;date_of_birth:string;marital_status:string;residential_address:string;photo_url:string;emergency_contact_name:string;emergency_contact_phone:string}
const blank:Profile={full_name:'',email:'',phone:'',gender:'',date_of_birth:'',marital_status:'',residential_address:'',photo_url:'',emergency_contact_name:'',emergency_contact_phone:''}
export default function MyProfile(){
 const [profile,setProfile]=useState<Profile>(blank),[loading,setLoading]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('')
 useEffect(()=>{void load()},[])
 async function load(){
  if(!supabase)return
  setLoading(true);setError('')
  const user=(await supabase.auth.getUser()).data.user
  if(!user){setLoading(false);return}
  const {data,error}=await supabase.from('profiles').select('full_name,email,phone,gender,date_of_birth,marital_status,residential_address,photo_url,emergency_contact_name,emergency_contact_phone').eq('id',user.id).maybeSingle()
  if(error)setError(error.message)
  else if(data)setProfile({...blank,...data,date_of_birth:data.date_of_birth??''})
  setLoading(false)
 }
 function change<K extends keyof Profile>(key:K,value:Profile[K]){setProfile(p=>({...p,[key]:value}))}
 async function save(e:FormEvent){
  e.preventDefault();if(!supabase)return
  setSaving(true);setError('');setMessage('')
  const user=(await supabase.auth.getUser()).data.user
  if(!user){setSaving(false);setError('Your session has expired. Sign in again.');return}
  const {error}=await supabase.from('profiles').update({
   full_name:profile.full_name.trim(),phone:profile.phone.trim()||null,gender:profile.gender||null,
   date_of_birth:profile.date_of_birth||null,marital_status:profile.marital_status||null,
   residential_address:profile.residential_address.trim()||null,
   emergency_contact_name:profile.emergency_contact_name.trim()||null,
   emergency_contact_phone:profile.emergency_contact_phone.trim()||null
  }).eq('id',user.id)
  setSaving(false)
  if(error)setError(error.message);else setMessage('Your profile has been updated.')
 }
 if(loading)return <section className="card"><p className="muted">Loading your profile…</p></section>
 return <section className="card">
  <div className="eyebrow">Mentee workspace</div><h2>My Profile</h2><p className="muted">Keep your personal and emergency contact information up to date.</p>
  {error&&<div className="error-message">{error}</div>}{message&&<div className="success-message">{message}</div>}
  <form className="auth-form" onSubmit={save}>
   <label>Full name<input required value={profile.full_name} onChange={e=>change('full_name',e.target.value)}/></label>
   <label>Email address<input type="email" value={profile.email} disabled/><small className="muted">Email changes must be verified by a Central Admin.</small></label>
   <label>Phone number<input type="tel" value={profile.phone} onChange={e=>change('phone',e.target.value)}/></label>
   <label>Gender<select value={profile.gender} onChange={e=>change('gender',e.target.value)}><option value="">Select</option><option value="Female">Female</option><option value="Male">Male</option></select></label>
   <label>Date of birth<input type="date" value={profile.date_of_birth} onChange={e=>change('date_of_birth',e.target.value)}/></label>
   <label>Marital status<select value={profile.marital_status} onChange={e=>change('marital_status',e.target.value)}><option value="">Select</option><option value="Single">Single</option><option value="Married">Married</option><option value="Other">Other</option></select></label>
   <label>Residential address<textarea rows={3} value={profile.residential_address} onChange={e=>change('residential_address',e.target.value)}/></label>
   <h3>Emergency contact</h3>
   <label>Contact name<input value={profile.emergency_contact_name} onChange={e=>change('emergency_contact_name',e.target.value)}/></label>
   <label>Contact phone<input type="tel" value={profile.emergency_contact_phone} onChange={e=>change('emergency_contact_phone',e.target.value)}/></label>
   <button className="primary-button" disabled={saving||!profile.full_name.trim()}>{saving?'Saving…':'Save profile'}</button>
  </form>
 </section>
}
