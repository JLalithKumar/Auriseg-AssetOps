import { useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, LockKeyhole, Search, ShieldCheck, UserRound, Wrench } from 'lucide-react'
import { api, ApiError, type Page, type Profile } from '../lib/api'
import { Failure, Loading } from '../ui'
import './users.css'

const roles = { EMPLOYEE: 'Employee', TECHNICIAN: 'Technician', ADMIN: 'Administrator' }
const icons = { EMPLOYEE: UserRound, TECHNICIAN: Wrench, ADMIN: ShieldCheck }

function ConfirmRole({ user, close, done }: {
  user: Profile; close: () => void; done: (updated: Profile) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const promote = user.role === 'EMPLOYEE'
  const role = promote ? 'TECHNICIAN' : 'EMPLOYEE'
  const change = useMutation({
    mutationFn: () => api<Profile>('/admin/users/' + user.id + '/role', 'PATCH', { role }),
    onSuccess: done,
  })
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  const conflict = change.error instanceof ApiError && change.error.status === 409
  return <dialog ref={ref} className="role-dialog" aria-labelledby="role-heading"
    onCancel={event => { event.preventDefault(); if (!change.isPending) close() }}>
    <h2 id="role-heading">{promote ? 'Promote to technician?' : 'Return to employee access?'}</h2>
    <p><strong>{user.name}</strong><small>{user.email} · #{user.id}</small></p>
    <p>{promote ? 'They will handle assigned tickets and lose the employee request view.' :
      'They will be able to report issues and will no longer receive assignments.'} They must sign in again.</p>
    {conflict ? <p className="failure" role="alert">{promote ? 'The role has changed. Refresh the list.' :
      'Close or reassign active tickets first. If there are none, refresh the list.'}</p> :
      change.error && <Failure error={change.error}/>}
    <div className="flex justify-end gap-5">
      <button disabled={change.isPending} onClick={close}>Cancel</button>
      <button className="primary" disabled={change.isPending || conflict} onClick={() => change.mutate()}>
        {change.isPending ? 'Saving…' : 'Confirm change'}
      </button>
    </div>
  </dialog>
}

export function Users() {
  const client = useQueryClient()
  const [q,setQ] = useState('')
  const [role,setRole] = useState('')
  const [page,setPage] = useState(0)
  const [selected,setSelected] = useState<Profile>()
  const [notice,setNotice] = useState('')
  const result = useQuery({
    queryKey: ['directory',q,role,page],
    queryFn: () => api<Page<Profile>>('/admin/users?' + new URLSearchParams({
      q, page:String(page), size:'12', ...(role && {role}),
    })),
  })
  const data = result.data
  function dismiss() {
    setSelected(undefined)
    void client.invalidateQueries({queryKey:['directory']})
  }
  return <>
    <header><div><h1>Users</h1><p>Manage who can receive maintenance assignments.</p></div></header>
    <div className="people-tools">
      <div className="control"><Search/><input type="search" aria-label="Search users"
        placeholder="Search by name or email" maxLength={254} value={q}
        onChange={e=>{setQ(e.target.value);setPage(0)}}/></div>
      <select aria-label="Filter by role" value={role} onChange={e=>{setRole(e.target.value);setPage(0)}}>
        <option value="">All roles</option>
        {Object.entries(roles).map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select>
    </div>
    {notice && <p role="status" className="role-notice"><CheckCircle2 size={19}/>{notice}</p>}
    {result.isPending ? <Loading/> : result.isError ? <Failure error={result.error} retry={()=>result.refetch()}/> :
      data && <section className="panel people" aria-label="User directory">
        <div className="people-heading">{data.totalElements} {data.totalElements===1?'account':'accounts'}</div>
        <ul>{data.items.map(u=>{
          const Icon = icons[u.role]
          return <li key={u.id}>
            <div className="person"><strong>{u.name}</strong><small>{u.email} · #{u.id}</small></div>
            <span className={'access '+u.role}><Icon size={15}/>{roles[u.role]}</span>
            {u.role==='ADMIN' ? <span className="protected"><LockKeyhole size={14}/>Protected</span> :
              <button onClick={()=>{setNotice('');setSelected(u)}}>
                {u.role==='EMPLOYEE'?'Promote to technician':'Make employee'}
              </button>}
          </li>
        })}</ul>
        {!data.items.length && <p className="padded">No matching users. Try another name or role.</p>}
        {(page>0 || data.totalPages>1) && <div className="pager">
          <button disabled={!page} onClick={()=>setPage(page-1)}>Previous</button>
          <span>Page {page+1}</span>
          <button disabled={page+1>=data.totalPages} onClick={()=>setPage(page+1)}>Next</button>
        </div>}
      </section>}
    {selected && <ConfirmRole user={selected} close={dismiss} done={updated=>{
      setNotice(updated.email+' now has '+roles[updated.role].toLowerCase()+' access. Ask them to sign in again.')
      if (role && page && data?.items.length===1) setPage(page-1)
      void client.invalidateQueries({queryKey:['options','/users/technicians']})
      dismiss()
    }}/>}
  </>
}
