import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Plus } from 'lucide-react'
import { api, ApiError, type Page, type Profile } from '../lib/api'
import { Failure, Field, Loading } from '../ui'
import type { Asset, Detail } from './Workspace'

type Category = { id: number; name: string; description: string | null }

function Selector({ tech, current }: {tech?: boolean; current?: number}) {
  const path = tech ? '/users/technicians' : '/categories'
  const label = tech ? 'Technician' : 'Category'
  const list = useInfiniteQuery({
    queryKey: ['options',path], initialPageParam:0,
    queryFn: ({pageParam}) => api<Page<{id:number; name:string}>>(path + '?size=100&page=' + pageParam),
    getNextPageParam: p => p.page + 1 < p.totalPages ? p.page + 1 : undefined,
  })
  if (list.isError) return <Failure error={list.error} retry={() => list.refetch()} />
  const options = list.data?.pages.flatMap(p=>p.items) ?? []
  return <Field label={label} id="choice">
    <select id="choice" name="choice" required key={options.length} defaultValue={tech ? '' : current ?? ''}>
      <option value="">{list.isPending ? 'Loading…' : 'Select a ' + label.toLowerCase()}</option>
      {options.map(o=><option key={o.id} value={o.id} disabled={tech && current === o.id}>
        {o.name}{tech ? ' · #' + o.id : ''}
      </option>)}
    </select>
    {list.hasNextPage && <button type="button" onClick={() => list.fetchNextPage()}>Load more</button>}
    {!tech && !list.isPending && !options.length && <Link to="/categories/new">Add a category first</Link>}
  </Field>
}

export function Categories() {
  const [page,setPage] = useState(0)
  const [q,setQ] = useState('')
  const result = useQuery({queryKey:['/categories',page,q],queryFn:()=>api<Page<Category>>(
    '/categories?' + new URLSearchParams({page:String(page),size:'15',q}))})
  return <>
    <header><h1>Categories</h1><Link className="primary" to="/categories/new"><Plus/>Add category</Link></header>
    <input type="search" placeholder="Search categories" aria-label="Search categories" className="mb-4"
      value={q} maxLength={80} onChange={e=>{ setQ(e.target.value); setPage(0) }}/>
    {result.isPending ? <Loading/> : result.isError ? <Failure error={result.error} retry={()=>result.refetch()}/> :
      <div className="panel"><ul>{result.data.items.map(c=><li key={c.id} className="row">
        <div><strong>{c.name}</strong><small>{c.description}</small></div>
        <Link to={'/categories/'+c.id+'/edit'}>Edit</Link></li>)}</ul>
        {!result.data.items.length && <p className="padded">No categories found.</p>}
        {(page>0 || result.data.totalPages>1) && <div className="pager">
          <button disabled={!page} onClick={()=>setPage(page-1)}>Previous</button>
          <button disabled={page+1>=result.data.totalPages} onClick={()=>setPage(page+1)}>Next</button>
        </div>}
      </div>}
  </>
}

export function InventoryForm({ asset }: {asset:boolean}) {
  const { id } = useParams()
  const navigate = useNavigate()
  const client = useQueryClient()
  const [confirm,setConfirm] = useState(false)
  const path = asset ? '/assets' : '/categories'
  const label = asset ? 'asset' : 'category'
  const endpoint = id ? path+'/'+encodeURIComponent(id) : path
  const initial = useQuery({queryKey:['edit',endpoint],enabled:!!id,
    queryFn:()=>api<Asset & Category>(endpoint),refetchOnWindowFocus:false,gcTime:0})
  const save = useMutation({
    mutationFn: (values: FormData | null): Promise<Asset | Category | void> => {
      if (!values) return api<void>(endpoint,'DELETE')
      const choice = values.get('choice')
      if (asset && !choice) throw new Error('Select a category first.')
      values.delete('choice')
      const body = {...Object.fromEntries(values), ...(asset ? {categoryId:Number(choice)} : {})}
      return api<Asset | Category>(endpoint,id?'PUT':'POST',body)
    },
    onSuccess: async result => {
      await client.invalidateQueries({predicate: q=>q.queryKey[0]!=='session' && q.queryKey[0]!=='edit'})
      client.removeQueries({queryKey:['edit',endpoint],type:'inactive'})
      navigate(asset && result ? '/assets/'+result.id : path, {replace:true})
    },
  })
  const item = initial.data
  const back = <Link className="back" to={path}><ArrowLeft/>{asset ? 'Assets' : 'Categories'}</Link>
  if (id && initial.isPending) return <Loading/>
  if (initial.isError) return <>{back}<Failure error={initial.error} retry={()=>initial.refetch()}/></>
  return <>
    {back}<h1>{id ? 'Edit' : 'Add'} {label}</h1>
    <form className="panel padded grid gap-5 max-w-2xl" onSubmit={event=>{
      event.preventDefault()
      if (!confirm) save.mutate(new FormData(event.currentTarget))
    }}>
      <Field id="name" label="Name"><input id="name" name="name" defaultValue={item?.name} required maxLength={asset?150:80}/></Field>
      {asset ? <>
        <Field id="serialNumber" label="Serial number"><input id="serialNumber" name="serialNumber" required maxLength={100} defaultValue={item?.serialNumber}/></Field>
        <Selector current={item?.categoryId}/>
        <Field id="location" label="Location"><input id="location" name="location" required maxLength={150} defaultValue={item?.location}/></Field>
        <Field id="status" label="Status"><select id="status" name="status" defaultValue={item?.status ?? 'ACTIVE'}>
          <option value="ACTIVE">Active</option><option value="MAINTENANCE">Maintenance</option><option value="RETIRED">Retired</option>
        </select></Field>
      </> : <Field id="description" label="Description"><textarea rows={3} id="description" name="description" maxLength={500} defaultValue={item?.description ?? ''}/></Field>}
      {save.error && <Failure error={save.error instanceof ApiError && save.error.status===409 ?
        new Error(confirm ? 'This record is still in use. Remove its references or keep it for history.' :
          (asset ? 'Serial number' : 'Category name')+' already exists.') : save.error}/>}
      <div className="flex flex-wrap gap-5 items-center">
        {confirm ? <>
          <p className="w-full">Permanently delete {item?.name}?</p>
          <button className="danger" type="button" disabled={save.isPending} onClick={()=>save.mutate(null)}>Confirm deletion</button>
          <button type="button" onClick={()=>{setConfirm(false);save.reset()}}>Cancel</button>
        </> : <>
          <button className="primary" disabled={save.isPending}>Save {label}</button>
          {id && <button type="button" className="danger" disabled={save.isPending} onClick={()=>{setConfirm(true);save.reset()}}>Delete {label}</button>}
        </>}
      </div>
    </form>
  </>
}

export function TicketActions({ detail, role }: {detail: Detail; role: Profile['role']}) {
  const client = useQueryClient()
  const {id,status,version} = detail.ticket
  const admin = role==='ADMIN'
  const [note,setNote] = useState('')
  const mutation = useMutation({
    mutationFn: ({action,body}:{action:string;body:object}) =>
      api<Detail>('/tickets/'+id+'/'+action, action==='status'?'PATCH':'POST', {...body,version}),
    onSuccess: response => {
      setNote('')
      client.setQueryData(['ticket',String(id)],response)
      void client.invalidateQueries({predicate:q=>['/tickets','stats','recent'].includes(String(q.queryKey[0]))})
    },
  })
  if (role==='EMPLOYEE' || status==='CLOSED' || (!admin && status==='RESOLVED')) return null
  const next = admin ? 'CLOSED' : status==='ASSIGNED'?'IN_PROGRESS':'RESOLVED'
  return <section className="panel padded mt-5 grid gap-4">
    {admin && status!=='RESOLVED' ? <form className="grid gap-4" onSubmit={event=>{
      event.preventDefault()
      const technicianId = Number(new FormData(event.currentTarget).get('choice'))
      if (technicianId) mutation.mutate({action:'assign',body:{technicianId}})
    }}>
      <Selector tech current={detail.technician?.id}/>
      <button className="primary justify-self-start" disabled={mutation.isPending}>{detail.technician ? 'Reassign ticket':'Assign ticket'}</button>
    </form> : <>
      <Field label={admin?'Closure note':'Progress note'} id="note">
        <textarea id="note" disabled={mutation.isPending} value={note} maxLength={5000} onChange={e=>setNote(e.target.value)}/>
      </Field>
      <div className="flex gap-5 flex-wrap">
        <button className="primary" disabled={mutation.isPending}
          onClick={()=>mutation.mutate({action:'status',body:{status:next,notes:note.trim() || null}})}>
          {admin?'Close ticket':next==='IN_PROGRESS'?'Start work':'Mark resolved'}
        </button>
        {!admin && <button disabled={!note.trim() || mutation.isPending}
          onClick={()=>mutation.mutate({action:'notes',body:{notes:note}})}>Add note</button>}
      </div>
    </>}
    {mutation.error && <Failure error={mutation.error} retry={()=>client.invalidateQueries({queryKey:['ticket',String(id)]})}/>}
  </section>
}
