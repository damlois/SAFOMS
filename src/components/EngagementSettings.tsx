import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type Config = {
 attendance_weight:number
 bible_weight:number
 assignment_weight:number
 teaching_weight:number
 highly_active_min:number
 active_min:number
 needs_attention_min:number
}
const initial:Config={attendance_weight:40,bible_weight:20,assignment_weight:20,teaching_weight:20,highly_active_min:85,active_min:65,needs_attention_min:40}
const fields:{key:keyof Config;label:string}[]=[
 {key:'attendance_weight',label:'Attendance'},
 {key:'bible_weight',label:'Bible reading'},
 {key:'assignment_weight',label:'Assignments'},
 {key:'teaching_weight',label:'Teaching reviews'},
 {key:'highly_active_min',label:'Highly Active minimum'},
 {key:'active_min',label:'Active minimum'},
 {key:'needs_attention_min',label:'Needs Attention minimum'}
]
export default function EngagementSettings({year}:{year:string}){
 const [config,setConfig]=useState<Config>(initial)
 const [busy,setBusy]=useState(false)
 const [error,setError]=useState('')
 const [message,setMessage]=useState('')
 useEffect(()=>{void load()},[year])
 async function load(){
  if(!supabase||!year)return
  setError('')
  const {data,error}=await supabase.from('participation_score_settings')
   .select('attendance_weight,bible_weight,assignment_weight,teaching_weight,highly_active_min,active_min,needs_attention_min')
   .eq('programme_year_id',year).maybeSingle()
  if(error)setError(error.message)
  else setConfig(data?data as Config:initial)
 }
 async function save(){
  if(!supabase||!year)return
  const total=Number(config.attendance_weight)+Number(config.bible_weight)+Number(config.assignment_weight)+Number(config.teaching_weight)
  if(total!==100){setError('The four participation weights must add up to exactly 100%.');return}
  if(!(config.highly_active_min>config.active_min&&config.active_min>config.needs_attention_min)){
   setError('Thresholds must descend from Highly Active to Active to Needs Attention.');return
  }
  setBusy(true);setError('');setMessage('')
  const user=(await supabase.auth.getUser()).data.user
  const {error}=await supabase.from('participation_score_settings').upsert({
   ...config,programme_year_id:year,updated_by:user?.id
  },{onConflict:'programme_year_id'})
  if(error)setError(error.message)
  else setMessage('Scoring configuration saved.')
  setBusy(false)
 }
 return <section className="card">
  <h3>Scoring configuration</h3>
  <p className="muted">Set the contribution of each category. The four weights must total 100%. Thresholds determine the engagement status.</p>
  <div className="question-fields">
   {fields.map(({key,label})=><label key={key}>{label} (%)<input type="number" min="0" max="100" step="1" value={config[key]} onChange={e=>setConfig(v=>({...v,[key]:Number(e.target.value)}))}/></label>)}
  </div>
  {error&&<div className="error-message" role="alert">{error}</div>}
  {message&&<div className="success-message" role="status">{message}</div>}
  <button className="primary-button" disabled={busy||!year} onClick={()=>void save()}>{busy?'Saving…':'Save scoring configuration'}</button>
 </section>
}
