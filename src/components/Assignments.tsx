import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabase'
type Year={id:string;name:string};type Centre={id:string;name:string};type Group={id:string;centre_id:string;group_type:string}
type Assignment={id:string;title:string;instructions:string|null;due_at:string;publication_status:string;group_id:string|null;centre_id:string|null}
type QuestionDraft={prompt:string;type:string;marks:string;options:string;answer:string}
export default function Assignments(){
 const [years,setYears]=useState<Year[]>([]),[centres,setCentres]=useState<Centre[]>([]),[groups,setGroups]=useState<Group[]>([]),[items,setItems]=useState<Assignment[]>([])
 const [year,setYear]=useState(''),[centre,setCentre]=useState(''),[group,setGroup]=useState(''),[scope,setScope]=useState('org')
 const [title,setTitle]=useState(''),[instructions,setInstructions]=useState(''),[due,setDue]=useState('')
 const [questions,setQuestions]=useState<QuestionDraft[]>([{prompt:'',type:'essay',marks:'10',options:'',answer:''}])
 const [busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[error,setError]=useState('')
 async function load(){if(!supabase)return;const [y,c,g,a]=await Promise.all([supabase.from('programme_years').select('id,name').eq('status','active'),supabase.from('centres').select('id,name').eq('is_active',true).order('name'),supabase.from('centre_groups').select('id,centre_id,group_type'),supabase.from('assignments').select('id,title,instructions,due_at,publication_status,group_id,centre_id').order('created_at',{ascending:false}).limit(100)]);for(const x of [y,c,g,a])if(x.error)setError(x.error.message);setYears(y.data??[]);setYear(y.data?.[0]?.id??'');setCentres(c.data??[]);setGroups(g.data??[]);setItems(a.data??[])}
 useEffect(()=>{void load()},[])
 function changeQuestion(i:number,key:keyof QuestionDraft,value:string){setQuestions(q=>q.map((x,n)=>n===i?{...x,[key]:value}:x))}
 async function create(e:FormEvent){e.preventDefault();if(!supabase||!year)return;setBusy(true);setError('');setNotice('')
  const {data:id,error:ce}=await supabase.rpc('create_assignment',{p_title:title,p_instructions:instructions||null,p_programme_year_id:year,p_due_at:new Date(due).toISOString(),p_centre_id:scope==='group'?centre:null,p_group_id:scope==='group'?group:null})
  if(ce||!id){setBusy(false);setError(ce?.message??'Could not create assignment.');return}
  for(let i=0;i<questions.length;i++){const q=questions[i];const opts=q.type==='multiple_choice'?q.options.split('\n').map((label,n)=>({key:String.fromCharCode(65+n),label:label.trim()})).filter(x=>x.label):null
   const {error}=await supabase.rpc('add_assignment_question',{p_assignment_id:id,p_position:i+1,p_prompt:q.prompt,p_type:q.type,p_max_marks:Number(q.marks),p_options:opts,p_correct_option_key:q.type==='multiple_choice'?q.answer:null})
   if(error){setError('Assignment created, but a question could not be saved: '+error.message);setBusy(false);await load();return}
  }
  const {error:pe}=await supabase.rpc('publish_assignment',{p_assignment_id:id});setBusy(false)
  if(pe)setError('Assignment saved but could not be published: '+pe.message);else setNotice('Assignment created and submitted for publication. Coordinator-created assignments require Central Admin approval.')
  setTitle('');setInstructions('');setDue('');setQuestions([{prompt:'',type:'essay',marks:'10',options:'',answer:''}]);await load()
 }
 async function review(id:string,approve:boolean){if(!supabase)return;setBusy(true);setError('');const {error}=await supabase.rpc('review_assignment',{p_assignment_id:id,p_approve:approve,p_note:approve?'Approved':'Please revise and resubmit'});setBusy(false);if(error)setError(error.message);else{setNotice(approve?'Assignment approved and published.':'Changes requested.');await load()}}
 return <div className="people-page"><div className="section-heading"><div><div className="eyebrow">Learning & assessment</div><h2>Assignments</h2><p className="muted">Create assignments, add questions and manage publication.</p></div><span className="pill">{items.length} assignments</span></div>
 {notice&&<div className="success-message" role="status">{notice}</div>}{error&&<div className="error-message" role="alert">{error}</div>}
 <section className="card"><h3>Create assignment</h3><p className="muted">Each assignment can contain multiple questions with one shared deadline.</p>
 <form className="stack-form assignment-form" onSubmit={create}>
 <label>Title<input required value={title} onChange={e=>setTitle(e.target.value)} placeholder="Assignment title"/></label>
 <label>Active programme year<select required value={year} onChange={e=>setYear(e.target.value)}>{years.map(y=><option key={y.id} value={y.id}>{y.name}</option>)}</select></label>
 <label>Audience<select value={scope} onChange={e=>setScope(e.target.value)}><option value="org">Organisation-wide</option><option value="group">Specific group</option></select></label>
 {scope==='group'&&<><label>Centre<select required value={centre} onChange={e=>setCentre(e.target.value)}><option value="">Select centre</option>{centres.map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label>Group<select required value={group} onChange={e=>setGroup(e.target.value)}><option value="">Select group</option>{groups.filter(g=>g.centre_id===centre).map(g=><option key={g.id} value={g.id}>{g.group_type==='married'?'Married':'Singles'}</option>)}</select></label></>}
 <label>Deadline<input required type="datetime-local" value={due} onChange={e=>setDue(e.target.value)}/></label>
 <label className="assignment-instructions">Instructions<textarea rows={3} value={instructions} onChange={e=>setInstructions(e.target.value)}/></label>
 <div className="question-builder"><div className="builder-heading"><strong>Questions</strong><button type="button" onClick={()=>setQuestions(q=>[...q,{prompt:'',type:'essay',marks:'10',options:'',answer:''}])}>+ Add question</button></div>
 {questions.map((q,i)=><div className="question-draft" key={i}><div className="question-number">Question {i+1}</div><label>Question prompt<textarea required rows={2} value={q.prompt} onChange={e=>changeQuestion(i,'prompt',e.target.value)}/></label><div className="question-fields"><label>Type<select value={q.type} onChange={e=>changeQuestion(i,'type',e.target.value)}><option value="essay">Essay</option><option value="short_answer">Short answer</option><option value="multiple_choice">Multiple choice</option></select></label><label>Maximum marks<input type="number" min="0.5" step="0.5" required value={q.marks} onChange={e=>changeQuestion(i,'marks',e.target.value)}/></label></div>
 {q.type==='multiple_choice'&&<><label>Options (one per line)<textarea required rows={3} value={q.options} onChange={e=>changeQuestion(i,'options',e.target.value)} placeholder={'Option one\nOption two'}/></label><label>Correct option<select required value={q.answer} onChange={e=>changeQuestion(i,'answer',e.target.value)}><option value="">Select correct option</option>{q.options.split('\n').map((v,n)=>v.trim()&&<option key={n} value={String.fromCharCode(65+n)}>{String.fromCharCode(65+n)} · {v}</option>)}</select></label></>}
 {questions.length>1&&<button type="button" className="remove-question" onClick={()=>setQuestions(q=>q.filter((_,n)=>n!==i))}>Remove question</button>}</div>)}</div>
 <button className="primary-button" disabled={busy||!year||questions.some(q=>!q.prompt.trim()||!Number(q.marks)||Number(q.marks)<=0)}>{busy?'Saving…':'Save assignment'}</button></form></section>
 <section className="card"><h3>Assignment list</h3>{items.length===0?<p className="muted">No assignments have been created.</p>:<div className="data-list">{items.map(a=><div className="data-row" key={a.id}><div><strong>{a.title}</strong><div className="muted">Due {new Date(a.due_at).toLocaleString()}</div></div><div className="assignment-status"><span className={'status-tag status-'+(a.publication_status==='published'?'active':'draft')}>{a.publication_status.replace('_',' ')}</span>{a.publication_status==='pending_approval'&&<div className="year-actions"><button disabled={busy} onClick={()=>void review(a.id,true)}>Approve</button><button disabled={busy} onClick={()=>void review(a.id,false)}>Request changes</button></div>}</div></div>)}</div>}</section></div>
}