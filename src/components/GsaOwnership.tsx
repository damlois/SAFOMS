import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabase'

type Admin = { id: string; full_name: string; email: string; is_deactivated?: boolean }
type RoleRow = { user_id: string; role: string }
type Transfer = { id: string; initiated_by: string; proposed_successor: string; reason: string; status: string; initiated_at: string }

export default function GsaOwnership({ role }: { role: 'gsa' | 'central_admin' }) {
  const [admins, setAdmins] = useState<Admin[]>([])
  const [accounts, setAccounts] = useState<Admin[]>([])
  const [roleRows, setRoleRows] = useState<RoleRow[]>([])
  const [targetUser, setTargetUser] = useState('')
  const [roleReason, setRoleReason] = useState('')
  const [transfers, setTransfers] = useState<Transfer[]>([])
  const [successor, setSuccessor] = useState('')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [userId, setUserId] = useState('')

  async function load() {
    if (!supabase) return
    const { data: auth } = await supabase.auth.getUser()
    setUserId(auth.user?.id ?? '')
    const { data: allRoles } = await supabase.from('user_role_assignments').select('user_id,role')
    const currentRoles = (allRoles ?? []) as RoleRow[]
    setRoleRows(currentRoles)
    const { data: allProfiles } = await supabase.from('profiles').select('id,full_name,email,is_deactivated').order('full_name')
    setAccounts((allProfiles ?? []) as Admin[])
    const ids = currentRoles.filter(row => row.role === 'central_admin').map(row => row.user_id)
    if (ids.length) {
      const { data } = await supabase.from('profiles').select('id,full_name,email').in('id',ids).eq('is_deactivated',false).order('full_name')
      setAdmins((data ?? []) as Admin[])
    } else setAdmins([])
    const { data: transferRows, error } = await supabase.from('gsa_ownership_transfers').select('*').eq('status','pending').order('initiated_at',{ascending:false})
    if (error) setMessage(error.message)
    setTransfers((transferRows ?? []) as Transfer[])
  }

  useEffect(() => { void load() }, [])

  async function initiate(event: FormEvent) {
    event.preventDefault()
    if (!supabase) return
    setBusy(true); setMessage('')
    const { error } = await supabase.rpc('initiate_gsa_ownership_transfer',{p_successor:successor,p_reason:reason})
    setBusy(false)
    if (error) setMessage(error.message)
    else { setMessage('Transfer proposal sent. Ownership will change only after the successor accepts.'); setReason(''); setSuccessor(''); await load() }
  }

  async function changeAdminRole(grant: boolean) {\n    if (!supabase || !targetUser) return\n    setBusy(true); setMessage('')\n    const { error } = await supabase.rpc('set_central_admin_role',{p_user_id:targetUser,p_grant:grant,p_reason:roleReason})\n    setBusy(false)\n    if (error) setMessage(error.message)\n    else { setMessage(grant ? 'Central Admin role granted.' : 'Central Admin role revoked.'); setTargetUser(''); setRoleReason(''); await load() }\n  }\n\n  async function respond(id: string, accept: boolean) {
    if (!supabase) return
    setBusy(true); setMessage('')
    const { error } = await supabase.rpc('respond_gsa_ownership_transfer',{p_transfer_id:id,p_accept:accept})
    setBusy(false)
    if (error) setMessage(error.message)
    else { setMessage(accept ? 'Ownership transfer accepted.' : 'Ownership transfer declined.'); await load() }
  }

  const incoming = transfers.filter(item => item.proposed_successor === userId)
  const outgoing = transfers.filter(item => item.initiated_by === userId)
  return <div className="page-stack">
    <div><div className="eyebrow">Security & governance</div><h1>GSA ownership</h1><p className="muted">Transfer General Super Admin ownership securely to an existing active Central Admin.</p></div>
    {role === 'gsa' && <section className="card form-card"><h2>Propose an ownership transfer</h2><p className="muted">The successor must accept before the role change takes effect. Your account will become a Central Admin after acceptance.</p>
      <form className="form-grid" onSubmit={initiate}>
        <label>Existing Central Admin<select required value={successor} onChange={e=>setSuccessor(e.target.value)}><option value="">Select a successor</option>{admins.map(admin=><option key={admin.id} value={admin.id}>{admin.full_name} · {admin.email}</option>)}</select></label>
        <label>Reason for transfer<textarea required minLength={10} value={reason} onChange={e=>setReason(e.target.value)} placeholder="Explain why ownership is being transferred."/></label>
        <button className="primary-button" disabled={busy || !successor || reason.trim().length<10}>{busy?'Processing…':'Send transfer proposal'}</button>
      </form>
    </section>}
    {role === 'gsa' && <section className="card form-card"><h2>Manage Central Admin privileges</h2><p className="muted">Only the GSA can grant or revoke Central Admin access. GSA ownership itself cannot be changed here.</p>
      <label>Account<select value={targetUser} onChange={e=>setTargetUser(e.target.value)}><option value="">Select an active account</option>{accounts.filter(account=>!account.is_deactivated && account.id!==userId).map(account=><option key={account.id} value={account.id}>{account.full_name} · {account.email}{roleRows.some(row=>row.user_id===account.id&&row.role==='central_admin')?' (Central Admin)':''}</option>)}</select></label>
      <label>Reason<textarea minLength={10} value={roleReason} onChange={e=>setRoleReason(e.target.value)} placeholder="Provide an auditable reason (at least 10 characters)."/></label>
      {targetUser && <div className="button-row"><button type="button" className="primary-button" disabled={busy||roleReason.trim().length<10||roleRows.some(row=>row.user_id===targetUser&&row.role==='central_admin')} onClick={()=>void changeAdminRole(true)}>Grant Central Admin</button><button type="button" className="secondary-button" disabled={busy||roleReason.trim().length<10||!roleRows.some(row=>row.user_id===targetUser&&row.role==='central_admin')} onClick={()=>void changeAdminRole(false)}>Revoke Central Admin</button></div>}
    </section>}
    {incoming.map(item=><section className="card" key={item.id}><h2>Ownership transfer awaiting your response</h2><p>{item.reason}</p><p className="muted">Proposed on {new Date(item.initiated_at).toLocaleString()}</p><div className="button-row"><button className="primary-button" disabled={busy} onClick={()=>void respond(item.id,true)}>Accept transfer</button><button className="secondary-button" disabled={busy} onClick={()=>void respond(item.id,false)}>Decline</button></div></section>)}
    {outgoing.map(item=><section className="card" key={item.id}><h2>Transfer proposal pending</h2><p>{item.reason}</p><p className="muted">Awaiting acceptance by the proposed successor.</p></section>)}
    {message && <p className="status-message" role="status">{message}</p>}
  </div>
}
