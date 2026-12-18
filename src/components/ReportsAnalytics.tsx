import { useEffect,useState } from 'react'
import { supabase } from '../lib/supabase'

type Year={id:string;name:string;status:string}
type CentreMetric={centre_id:string;centre_name:string;active_members:number;attendance_records:number;assignment_submissions:number}
type Summary={members:number;centres:number;events:number;attendance_records:number;attendance_hours:number;makeup_verified:number;assignments:number;assignments_submitted:number;assignments_assessed:number;teaching_reviews:number;teaching_submissions:number;bible_readings_completed:number;pending_approvals:number;centres_breakdown:CentreMetric[]}

const zero:Summary={members:0,centres:0,events:0,attendance_records:0,attendance_hours:0,makeup_verified:0,assignments:0,assignments_submitted:0,assignments_assessed:0,teaching_reviews:0,teaching_submissions:0,bible_readings_completed:0,pending_approvals:0,centres_breakdown:[]}
const fmt=(n:number)=>new Intl.NumberFormat().format(Number(n)||0)

export default function ReportsAnalytics(){
 const [years,setYears]=useState<Year[]>([])
 const [year,setYear]=useState('')
 const [summary,setSummary]=useState<Summary>(zero)
 const [loading,setLoading]=useState(true)
 const [error,setError]=useState('')
 async function loadYears(){
  if(!supabase)return
  const {data,error}=await supabase.from('programme_years').select('id,name,status').order('starts_on',{ascending:false})
  if(error){setError(error.message);setLoading(false);return}
  setYears(data??[])
  const active=(data??[]).find((x:any)=>x.status==='active')??data?.[0]
  if(active)setYear(active.id)
  else setLoading(false)
 }
 async function loadSummary(id:string){
  if(!supabase||!id)return
  setLoading(true);setError('')
  const {data,error}=await supabase.rpc('get_admin_dashboard_summary',{p_year:id})
  if(error)setError(error.message)
  else setSummary(data as Summary)
  setLoading(false)
 }
 useEffect(()=>{void loadYears()},[])
 useEffect(()=>{if(year)void loadSummary(year)},[year])
 const kpis=[
  ['Active mentees',summary.members,'People with active membership'],
  ['Published events',summary.events,'Events in this programme year'],
  ['Attendance records',summary.attendance_records,'Recorded event attendance'],
  ['Attendance hours',summary.attendance_hours,'Total clocked attendance time'],
  ['Verified make-ups',summary.makeup_verified,'Approved make-up participation'],
  ['Published assignments',summary.assignments,'Assignments available to mentees'],
  ['Assignment submissions',summary.assignments_submitted,'Submitted, assessed or returned'],
  ['Assessed assignments',summary.assignments_assessed,'Completed assessments'],
  ['Teaching reviews',summary.teaching_reviews,'Published weekly teaching reviews'],
  ['Teaching submissions',summary.teaching_submissions,'Mentee reflections submitted'],
  ['Bible readings completed',summary.bible_readings_completed,'Completed plan entries'],
  ['Pending approvals',summary.pending_approvals,'Items awaiting Central Admin review'],
 ]
 return <div className="people-page">
  <div className="section-heading"><div><div className="eyebrow">Programme insights</div><h2>Reports & Analytics</h2><p className="muted">Participation, attendance and learning activity across the organisation.</p></div><label>Programme year<select value={year} onChange={e=>setYear(e.target.value)}>{years.map(y=><option key={y.id} value={y.id}>{y.name}</option>)}</select></label></div>
  {error&&<div className="error-message" role="alert">{error}</div>}
  {loading?<section className="card">Loading programme metrics…</section>:!year?<section className="card">No programme years are available yet.</section>:<>
   <div className="dashboard-grid">{kpis.map(([label,value,description])=><section className="card" key={label as string}><div className="eyebrow">{label}</div><h2 style={{fontSize:28,margin:'8px 0'}}>{fmt(Number(value))}</h2><p className="muted">{description}</p></section>)}</div>
   <section className="card"><div className="section-heading"><div><h3>Centre comparison</h3><p className="muted">Active membership, attendance and assignment submissions by centre.</p></div><span className="pill">{summary.centres} centres</span></div>
    {summary.centres_breakdown.length===0?<p className="muted">No active centres found.</p>:<div className="table-wrap"><table><thead><tr><th>Centre</th><th>Active mentees</th><th>Attendance</th><th>Assignment submissions</th></tr></thead><tbody>{summary.centres_breakdown.map(c=><tr key={c.centre_id}><td>{c.centre_name}</td><td>{fmt(c.active_members)}</td><td>{fmt(c.attendance_records)}</td><td>{fmt(c.assignment_submissions)}</td></tr>)}</tbody></table></div>}
   </section>
   <p className="muted">Metrics reflect recorded activity in the selected programme year. Attendance hours use saved clock-in/clock-out durations; incomplete sessions may not contribute hours.</p>
  </>}
 </div>
}
