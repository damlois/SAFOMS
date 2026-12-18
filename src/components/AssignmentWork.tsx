import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

type A={id:string;title:string;instructions:string|null;due_at:string}
type Q={id:string;position:number;prompt:string;question_type:string;max_marks:number;options:{key:string;label:string}[]|null}
type S={id:string;assignment_id:string;person_id:string;submitted_at:string;is_late:boolean;status:string;total_marks:number|null;total_possible:number|null;percentage:number|null;overall_feedback:string|null;profiles:{full_name:string}|null;assignments:{title:string}|null}
type R={id:string;question_id:string;answer_text:string|null;selected_option_key:string|null;auto_marks:number|null;awarded_marks:number|null;feedback:string|null;assignment_questions:{prompt:string;max_marks:number}|null}
type H={id:string;action:string;details:Record<string,any>;created_at:string}

export default function AssignmentWork(){
 const [role,setRole]=useState('mentee'),[items,setItems]=useState<A[]>([]),[questions,setQuestions]=useState<Q[]>([]),[chosen,setChosen]=useState(''),[answers,setAnswers]=useState<Record<string,string>>({})
 const [subs,setSubs]=useState<S[]>([]),[mySubs,setMySubs]=useState<S[]>([]),[current,setCurrent]=useState(''),[rows,setRows]=useState<R[]>([]),[marks,setMarks]=useState<Record<string,string>>({})
 const [feedback,setFeedback]=useState<Record<string,string>>({}),[history,setHistory]=useState<H[]>([]),[resultRows,setResultRows]=useState<R[]>([]),[resultId,setResultId]=useState(''),[msg,setMsg]=useState(''),[err,setErr]=useState(''),[busy,setBusy]=useState(false)
 const isMentee=role==='mentee'
 async function load(){
  if(!supabase)return
  const user=(await supabase.auth.getUser()).data.user
  if(!user)return
  const {data:roles}=await supabase.from('user_role_assignments').select('role').eq('user_id',user.id)
  const selectedRole=roles?.some(x=>x.role==='gsa')?'gsa':roles?.some(x=>x.role==='central_admin')?'central_admin':roles?.some(x=>x.role==='coordinator')?'coordinator':'mentee'
  setRole(selectedRole)
  const [a,s,m]=await Promise.all([
   supabase.from('assignments').select('id,title,instructions,due_at').eq('publication_status','published').order('due_at'),
   supabase.from('assignment_submissions').select('id,assignment_id,person_id,submitted_at,is_late,status,total_marks,total_possible,percentage,overall_feedback,profiles(full_name),assignments(title)').order('submitted_at',{ascending:false}),
   supabase.from('assignment_submissions').select('id,assignment_id,person_id,submitted_at,is_late,status,total_marks,total_possible,percentage,overall_feedback,assignments(title)').eq('person_id',user.id).order('submitted_at',{ascending:false})
  ])
  if(a.error)setErr(a.error.message);if(s.error)setErr(s.error.message);if(m.error)setErr(m.error.message)
  setItems(a.data??[]);setSubs((s.data??[]) as unknown as S[]);setMySubs((m.data??[]) as unknown as S[])
 }
 useEffect(()=>{void load()},[])
 async function open(id:string){
  if(!supabase)return
  setChosen(id);setAnswers({});setErr('')
  const {data:q,error}=await supabase.from('assignment_questions').select('id,position,prompt,question_type,max_marks,options').eq('assignment_id',id).order('position')
  if(error){setErr(error.message);return}
  setQuestions((q??[]) as Q[])
  const existing=mySubs.find(s=>s.assignment_id===id&&['returned_for_correction','reopened'].includes(s.status))
  if(existing){
   const {data:prior,error:pe}=await supabase.from('assignment_answers').select('question_id,answer_text,selected_option_key').eq('submission_id',existing.id)
   if(pe)setErr(pe.message)
   else setAnswers(Object.fromEntries((prior??[]).map(x=>[x.question_id,x.selected_option_key??x.answer_text??''])))
  }
 }
 async function submit(){
  if(!supabase)return
  setBusy(true);setErr('')
  const payload=questions.map(q=>q.question_type==='multiple_choice'?{question_id:q.id,selected_option_key:answers[q.id]}:{question_id:q.id,answer_text:answers[q.id]})
  const {error}=await supabase.rpc('submit_assignment',{p_assignment_id:chosen,p_answers:payload})
  setBusy(false)
  if(error)setErr(error.message);else{setMsg('Submission received.');setChosen('');await load()}
 }
 async function showResult(s:S){
  if(!supabase)return
  setResultId(s.id);setResultRows([])
  const {data,error}=await supabase.from('assignment_answers').select('id,question_id,answer_text,selected_option_key,auto_marks,awarded_marks,feedback,assignment_questions(prompt,max_marks)').eq('submission_id',s.id)
  if(error)setErr(error.message);else setResultRows((data??[]) as unknown as R[])
 }
 async function inspect(s:S){
  if(!supabase)return
  setCurrent(s.id);setHistory([]);setFeedback({})
  const [ans,hist]=await Promise.all([
   supabase.from('assignment_answers').select('id,question_id,answer_text,selected_option_key,auto_marks,awarded_marks,feedback,assignment_questions(prompt,max_marks)').eq('submission_id',s.id),
   supabase.from('assignment_submission_history').select('id,action,details,created_at').eq('submission_id',s.id).order('created_at',{ascending:true})
  ])
  if(ans.error)setErr(ans.error.message);if(hist.error)setErr(hist.error.message)
  const r=(ans.data??[]) as unknown as R[]
  setRows(r);setHistory((hist.data??[]) as H[])
  setMarks(Object.fromEntries(r.map(x=>[x.id,String(x.awarded_marks??x.auto_marks??0)])))
  setFeedback(Object.fromEntries(r.map(x=>[x.id,x.feedback??''])))
 }
 async function assess(){
  if(!supabase)return
  setBusy(true);setErr('')
  for(const a of rows){
   const max=a.assignment_questions?.max_marks??0,score=Number(marks[a.id])
   if(marks[a.id]===''||!Number.isFinite(score)||score<0||score>max){setBusy(false);setErr('Enter marks within each question maximum.');return}
   const {error}=await supabase.rpc('grade_assignment_answer',{p_answer_id:a.id,p_awarded_marks:score,p_feedback:feedback[a.id]||null})
   if(error){setBusy(false);setErr(error.message);return}
  }
  const {error}=await supabase.rpc('assess_assignment',{p_submission_id:current,p_overall_feedback:'Assessment completed.'})
  setBusy(false);if(error)setErr(error.message);else{setMsg('Assessment submitted.');setCurrent('');await load()}
 }
 async function returnWork(id:string){
  if(!supabase)return
  const reason=window.prompt('What should the mentee correct?')
  if(!reason?.trim())return
  const {error}=await supabase.rpc('return_assignment_for_correction',{p_submission_id:id,p_reason:reason})
  if(error)setErr(error.message);else{setMsg('Submission returned for correction.');await load()}
 }
 async function reopenWork(id:string){
  if(!supabase)return
  const reason=window.prompt('Why is this assessed submission being reopened?')
  if(!reason?.trim())return
  const {error}=await supabase.rpc('reopen_assignment_submission',{p_submission_id:id,p_reason:reason})
  if(error)setErr(error.message);else{setMsg('Submission reopened for the mentee.');await load()}
 }
 return <section className="card assignment-work"><h3>Assignments & assessment</h3><p className="muted">{isMentee?'Complete assigned work and review returned submissions.':'Review mentee responses and manage assessment.'}</p>
 {msg&&<div className="success-message">{msg}</div>}{err&&<div className="error-message">{err}</div>}
 {isMentee?<>
  {chosen?<div><button className="text-button" onClick={()=>setChosen('')}>← Back</button><h4>{items.find(x=>x.id===chosen)?.title}</h4>{questions.map((q,i)=><div className="question-draft" key={q.id}><strong>Question {i+1} · {q.max_marks} marks</strong><p>{q.prompt}</p>{q.question_type==='multiple_choice'?(q.options??[]).map(o=><label className="answer-choice" key={o.key}><input type="radio" name={q.id} checked={answers[q.id]===o.key} onChange={()=>setAnswers(v=>({...v,[q.id]:o.key}))}/>{o.key}. {o.label}</label>):<textarea rows={4} value={answers[q.id]??''} onChange={e=>setAnswers(v=>({...v,[q.id]:e.target.value}))}/>}</div>)}<button className="primary-button" disabled={busy||questions.some(q=>!answers[q.id]?.trim())} onClick={()=>void submit()}>Submit assignment</button></div>:<>
   <h4>Published assignments</h4>{items.map(a=>{const s=mySubs.find(x=>x.assignment_id===a.id);const canEdit=!s||['returned_for_correction','reopened'].includes(s.status);return <div className="data-row" key={a.id}><div><strong>{a.title}</strong><div className="muted">Deadline: {new Date(a.due_at).toLocaleString()} {s&&' · '+s.status.replaceAll('_',' ')}</div></div>{canEdit?<button onClick={()=>void open(a.id)}>{s?'Revise submission':'Open'}</button>:<span className="status-tag status-active">{s?.status==='assessed'?'Assessed':'Awaiting assessment'}</span>}</div>})}
   <h4>My submissions</h4>{mySubs.map(s=><div className="data-row" key={s.id}><div><strong>{s.assignments?.title??'Assignment'}</strong><div className="muted">{s.status.replaceAll('_',' ')} · {s.is_late?'Late':'On time'} · {new Date(s.submitted_at).toLocaleString()}{s.status==='assessed'&&s.percentage!==null?' · '+Number(s.percentage).toFixed(1)+'% ('+s.total_marks+'/'+s.total_possible+')':''}</div>{s.status==='assessed'&&s.overall_feedback&&<div className="muted">Overall feedback: {s.overall_feedback}</div>}</div>{s.status==='assessed'?<button onClick={()=>void showResult(s)}>{resultId===s.id?'Refresh feedback':'View feedback'}</button>:<span className="status-tag">{s.status.replaceAll('_',' ')}</span>}</div>)}{resultId&&<div className="assessment-panel"><h4>Question feedback</h4>{resultRows.map(r=><div className="question-draft" key={r.id}><strong>{r.assignment_questions?.prompt}</strong><p>{r.answer_text??('Selected option: '+(r.selected_option_key??''))}</p><div className="muted">Score: {r.awarded_marks??r.auto_marks??0} / {r.assignment_questions?.max_marks??0}</div>{r.feedback&&<p>Feedback: {r.feedback}</p>}</div>)}</div>}
  </>}
 </>:<>
  <h4>Awaiting assessment</h4>{subs.filter(s=>['submitted','reopened'].includes(s.status)).map(s=><div className="data-row" key={s.id}><div><strong>{s.profiles?.full_name??'Mentee'}</strong><div className="muted">{s.assignments?.title} · {s.is_late?'Late':'On time'}</div></div><div className="year-actions"><button onClick={()=>void inspect(s)}>Assess</button><button onClick={()=>void returnWork(s.id)}>Return</button></div></div>)}
  <h4>Returned for correction</h4>{subs.filter(s=>s.status==='returned_for_correction').map(s=><div className="data-row" key={s.id}><div><strong>{s.profiles?.full_name??'Mentee'}</strong><div className="muted">{s.assignments?.title} · Awaiting mentee revision</div></div><span className="status-tag">Returned</span></div>)}
  <h4>Assessed submissions</h4>{subs.filter(s=>s.status==='assessed').map(s=><div className="data-row" key={s.id}><div><strong>{s.profiles?.full_name??'Mentee'}</strong><div className="muted">{s.assignments?.title}</div></div><button onClick={()=>void reopenWork(s.id)}>Reopen</button></div>)}
  {current&&<div className="assessment-panel"><h4>Assessment</h4>{history.length>0&&<div className="submission-history"><strong>Submission history</strong>{history.map(h=><div className="muted" key={h.id}>{h.action.replaceAll('_',' ')} · {new Date(h.created_at).toLocaleString()}{h.details?.reason?' · '+h.details.reason:''}</div>)}</div>}{rows.map(a=><div className="question-draft" key={a.id}><strong>{a.assignment_questions?.prompt}</strong><p>{a.answer_text??('Selected option: '+(a.selected_option_key??''))}</p>{a.auto_marks!==null&&<small>Auto-marked: {a.auto_marks}</small>}<label>Marks (max {a.assignment_questions?.max_marks})<input type="number" min="0" max={a.assignment_questions?.max_marks} step="0.5" value={marks[a.id]??''} onChange={e=>setMarks(v=>({...v,[a.id]:e.target.value}))}/></label><label>Feedback<textarea rows={2} value={feedback[a.id]??''} onChange={e=>setFeedback(v=>({...v,[a.id]:e.target.value}))}/></label></div>)}<button className="primary-button" disabled={busy} onClick={()=>void assess()}>Submit assessment</button></div>}
 </>}
 </section>
}
