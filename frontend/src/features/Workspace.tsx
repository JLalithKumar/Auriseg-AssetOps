import { useForm } from 'react-hook-form'
import { TicketActions } from './Management'
import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams, useLocation } from 'react-router-dom'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Check, Inbox, Laptop, Router, Server, Plus, Monitor, Search, ChevronDown, ChevronRight, CircleDot, Flag, Tags, RefreshCw, X } from 'lucide-react'
import { api, type Page, type Profile } from '../lib/api'
import { Failure, Field, Loading } from '../ui'
import './collections.css'

export type Asset = { categoryId: number; id: number; name: string; categoryName: string; location: string; serialNumber: string; status: string }
export type Row = { version: number; reporter: { name: string }; serialNumber: string; id: number; title: string; assetName: string; status: string; priority: string; updatedAt: string }
export type Detail = { location: string;
  ticket: Row; description: string; technician: { id: number; name: string } | null
  history: { id: number; newStatus: string; notes: string | null; actor: { name: string }; createdAt: string }[]
}

export function Status({ value }: { value: string }) {
  return <span className={'badge ' + value}>{value.toLowerCase().replaceAll('_', ' ')}</span>
}

const icons = { priority: Flag, status: CircleDot, category: Tags }
const updated = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' })

function Filter({ kind, value, onChange, children }: {
  kind: keyof typeof icons; value: string; onChange: (value: string) => void; children: ReactNode
}) {
  const Icon = icons[kind]
  return <div className="picker" data-kind={kind} data-active={!!value}>
    <Icon className="picker-symbol" size={17} aria-hidden/>
    <select aria-label={'Filter by ' + kind} value={value} onChange={e => onChange(e.target.value)}>
      {children}
    </select>
    <ChevronDown className="picker-arrow" size={16} aria-hidden/>
  </div>
}

function Collection<T extends { id: number }>({ path, placeholder, empty, render, statuses }: {
  path: string; placeholder: string; empty: string; render: (item: T) => ReactNode; statuses: string[]
}) {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const [draft, setDraft] = useState(q)
  const status = params.get('status') ?? ''
  const priority = path === '/tickets' ? params.get('priority') ?? '' : ''
  const category = path === '/assets' ? params.get('categoryId') ?? '' : ''
  const page = Number(params.get('page') || '0')
  function change(key: string, value: string) {
    // BrowserRouter updates the address before React finishes rendering the last change.
    // Merge against that address so rapid selections keep the previous filter.
    const next = new URLSearchParams(window.location.search)
    next.delete('page')
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: true })
  }
  const search = new URLSearchParams({ q, page: String(page), size: '10' })
  if (status) search.set('status', status)
  if (priority) search.set('priority', priority)
  if (category) search.set('categoryId', category)
  const result = useQuery({ queryKey: [path, q, status, category, priority, page], queryFn: () => api<Page<T>>(path + '?' + search) })
  const categories = useInfiniteQuery({
    queryKey: ['categories'],
    enabled: path === '/assets',
    initialPageParam: 0,
    queryFn: ({ pageParam }) => api<Page<{ id: number; name: string }>>('/categories?size=100&page=' + pageParam),
    getNextPageParam: p => p.page + 1 < p.totalPages ? p.page + 1 : undefined,
  })
  const filtered = Boolean(q || status || category || priority)
  const matches = result.data?.totalElements
  const noun = path === '/assets' ? 'asset' : 'ticket'
  return <div className="collection">
    <form className="filters" onSubmit={event => {
      event.preventDefault()
      change('q', String(new FormData(event.currentTarget).get('q') ?? '').trim())
    }}>
      <div className="control"><input type="search" name="q" value={draft} placeholder={placeholder} aria-label={placeholder} maxLength={150}
        onChange={e => { setDraft(e.target.value); if (!e.target.value) change('q', '') }} />
        <button aria-label="Search"><Search /></button></div>
      {path === '/tickets' && <Filter kind="priority" value={priority} onChange={v => change('priority', v)}>
        <option value="">All priorities</option>
        <option value="HIGH">High</option>
        <option value="MEDIUM">Medium</option>
        <option value="LOW">Low</option>
      </Filter>}
      {path === '/assets' && <Filter kind="category" value={category} onChange={v => change('categoryId', v)}>
        <option value="">All categories</option>
        {categories.data?.pages.flatMap(p => p.items).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
      </Filter>}
      <Filter kind="status" value={status} onChange={v => change('status', v)}>
        <option value="">All statuses</option>
        {statuses.map(s => <option key={s} value={s}>{s[0] + s.slice(1).toLowerCase().replaceAll('_', ' ')}</option>)}
      </Filter>
    </form>
    {categories.hasNextPage && <button type="button" disabled={categories.isFetching}
      onClick={() => categories.fetchNextPage()}>Load more categories</button>}
    {categories.error && <Failure error={categories.error} retry={() => categories.refetch()} />}
    <div className="result-summary">
      <span role="status" aria-live="polite">{matches !== undefined && <>{matches} {noun}{matches !== 1 && 's'}{filtered && ' found'}</>}</span>
      {filtered && <button type="button" onClick={() => { setDraft(''); setParams({}, { replace: true }) }}><X size={15}/>Clear filters</button>}
      <button type="button" className="reload" disabled={result.isFetching} onClick={() => result.refetch()}>
        <RefreshCw size={15} className={result.isFetching ? 'animate-spin' : ''}/>Refresh
      </button>
    </div>
    {result.isPending ? <Loading /> : result.isError ? <Failure error={result.error} retry={() => result.refetch()} /> :
      <div className="panel">
        {result.data.items.length === 0 ? <div className="state"><Inbox size={37}/>
          {q || status || category || priority ? 'No matches. Try another search or filter.' : empty}</div> :
          <>
            {path === '/tickets' && <div className="queue-columns queue-labels" aria-hidden="true">
              <span>Ticket &amp; asset</span><span>Priority</span><span>Status</span><span>Last updated</span>
            </div>}
            <ul>{result.data.items.map(item => <li key={item.id}>{render(item)}</li>)}</ul>
          </>}
        {(page > 0 || result.data.totalPages > 1) && <div className="pager">
          <button disabled={!page} onClick={() => change('page', String(page - 1))}>Previous</button>
          <span>Page {page + 1} of {result.data.totalPages}</span>
          <button disabled={page + 1 >= result.data.totalPages} onClick={() => change('page', String(page + 1))}>Next</button>
        </div>}
      </div>}
  </div>
}

export function Tickets({ heading, employee }: { heading: string; employee: boolean }) {
  const location = useLocation()
  return <>
    <header><h1>{heading}</h1>{employee && <Link className="primary" to="/assets"><Search />Find an asset</Link>}</header>
    <Collection<Row> path="/tickets" placeholder="Search title, asset or serial number"
      empty={employee ? 'No tickets yet. Find an asset to report an issue.' : 'No tickets yet.'}
      statuses={stages}
      render={t => <Link className="row queue-columns" state={{search: location.search}} to={'/tickets/' + t.id}>
        <div className="issue"><strong>{t.title}</strong>
          <small><span>#{t.id}</span> · {t.assetName} · {t.serialNumber}</small>
        </div>
        <span className="urgency" data-level={t.priority}>
          <i aria-hidden="true"/><span className="sr-only">Priority </span>{t.priority.toLowerCase()}
        </span>
        <Status value={t.status} />
        <time dateTime={t.updatedAt} title={new Date(t.updatedAt).toLocaleString()}>
          <span className="sr-only">Updated </span>{updated.format(new Date(t.updatedAt))}
        </time>
        <ChevronRight aria-hidden size={17}/>
      </Link>} />
  </>
}

function DeviceIcon({ category }: { category: string }) {
  if (/laptop|notebook/i.test(category)) return <Laptop />
  if (/server/i.test(category)) return <Server />
  if (/network|router/i.test(category)) return <Router />
  return <Monitor />
}

export function Assets({admin}:{admin:boolean}) {
  const location = useLocation()
  return <>
    <header><h1>Assets</h1>{admin && <Link className="primary" to="/assets/new"><Plus />Add asset</Link>}</header>
    <Collection<Asset> path="/assets" placeholder="Search asset, location or serial number"
      empty="No assets have been added yet." statuses={['ACTIVE', 'MAINTENANCE', 'RETIRED']}
      render={a => <Link className="row" to={'/assets/' + a.id} state={{ search: location.search }}><DeviceIcon category={a.categoryName}/>
        <div className="grow"><strong>{a.name}</strong><small>{a.categoryName} · {a.serialNumber} · {a.location}</small></div>
        <Status value={a.status} /><ArrowRight size={18} /></Link>} />
  </>
}

export function AssetDetail({ employee }: { employee: boolean }) {
  const { id } = useParams()
  const location = useLocation()
  const [report, setReport] = useState(false)
  const result = useQuery({ queryKey: ['asset', id], queryFn: () => api<Asset>('/assets/' + encodeURIComponent(id ?? '')) })
  const back = <Link className="back" to={'/assets' + (location.state?.search ?? '')}><ArrowLeft />Assets</Link>
  if (result.isPending) return <Loading />
  if (result.isError) return <>{back}<Failure error={result.error} retry={() => result.refetch()} /></>
  const a = result.data
  const allowed = employee && a.status !== 'RETIRED'
  if (allowed && report) return <RequestForm asset={a} back={() => setReport(false)} />
  return <>
    {back}
    <header><h1>{a.name}</h1><Status value={a.status} /></header>
    <section className="panel padded grid gap-6">
      <dl className="grid gap-6 sm:grid-cols-3">
        {[['Category', a.categoryName], ['Serial number', a.serialNumber], ['Location', a.location]].map(([title, value]) =>
          <div key={title}><dt className="text-sm text-slate-500">{title}</dt><dd className="mt-1 font-bold">{value}</dd></div>)}
      </dl>
      {!employee && <Link className="primary justify-self-start" to={'/assets/'+a.id+'/edit'}>Edit asset</Link>}
      {allowed && <button className="primary justify-self-start" onClick={() => setReport(true)}>Report issue</button>}
    </section>
  </>
}

function RequestForm({ asset, back }: { asset: Asset; back: () => void }) {
  const navigate = useNavigate()
  type Issue = { title: string; description: string; priority: string }
  const { register, handleSubmit, formState: { errors } } = useForm<Issue>()
  const request = useMutation({
    mutationFn: (data: Issue) => api<Detail>('/tickets', 'POST', { assetId: asset.id, ...data }),
    onSuccess: result => navigate('/tickets/' + result.ticket.id),
  })
  return <>
    <button className="back" onClick={back}><ArrowLeft />Asset details</button>
    <h1>Report an issue</h1>
    <form className="panel padded grid gap-5 max-w-2xl" noValidate onSubmit={handleSubmit(data => request.mutate(data))}>
      <div className="device-summary"><DeviceIcon category={asset.categoryName}/><div><strong>{asset.name} · {asset.serialNumber}</strong><small>{asset.location}</small></div></div>
      <Field label="Title" id="title" error={errors.title?.message}>
        <input id="title" required maxLength={160} placeholder="Summarize the issue"
          aria-invalid={!!errors.title} aria-describedby={errors.title && 'title-error'}
          {...register('title', { validate: v => !!v.trim() || 'Enter a short title for the issue.' })} />
      </Field>
      <Field label="Description" id="description" error={errors.description?.message}>
        <textarea id="description" required maxLength={5000} rows={5}
          placeholder="What happened, when did it start and what have you tried?"
          aria-invalid={!!errors.description} aria-describedby={errors.description && 'description-error'}
          {...register('description', { validate: v => !!v.trim() || 'Describe the problem so IT can investigate.' })} />
      </Field>
      <Field label="Priority" id="priority"><select id="priority" defaultValue="MEDIUM" {...register('priority')}>
        <option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH">High</option>
      </select></Field>
      {request.error && <Failure error={request.error} />}
      <button className="primary" disabled={request.isPending}>Submit request</button>
    </form>
  </>
}

const stages = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']

function Progress({ status }: { status: string }) {
  const current = stages.indexOf(status)
  return <ol className="progress" aria-label="Ticket progress">
    {stages.map((stage, index) => <li key={stage}
      aria-current={index === current ? 'step' : undefined}
      className={index <= current ? 'reached' : undefined}>
      <span aria-hidden="true">{index < current || status === 'CLOSED' ? <Check size={14}/> : index + 1}</span>
      {stage.toLowerCase().replace('_',' ')}
    </li>)}
  </ol>
}

export function TicketDetail({role}:{role:Profile['role']}) {
  const { id } = useParams()
  const location = useLocation()
  const ticket = useQuery({ queryKey: ['ticket', id], queryFn: () => api<Detail>('/tickets/' + encodeURIComponent(id ?? '')) })
  if (ticket.isPending) return <Loading />
  const back = <Link to={'/tickets' + (location.state?.search ?? '')} className="back"><ArrowLeft />Tickets</Link>
  if (ticket.isError) return <>{back}<Failure error={ticket.error} retry={() => ticket.refetch()} /></>
  const t = ticket.data
  return <>
    {back}
    <header><h1>#{t.ticket.id} · {t.ticket.title}</h1><Status value={t.ticket.status} /></header>
    <section className="panel padded">
      <Progress status={t.ticket.status}/>
      <strong>{t.ticket.assetName} · {t.ticket.priority}</strong>
      <p className="my-4 whitespace-pre-wrap">{t.description}</p>
      <small>Reported by {t.ticket.reporter.name} · {t.ticket.serialNumber} · {t.location}</small>
      {t.ticket.status !== 'CLOSED' && <small>Current technician · {t.technician?.name ?? 'None'}</small>}
    </section>
    <TicketActions detail={t} role={role} key={t.ticket.version}/>
    <h2 className="mt-8 mb-4 text-xl font-bold">Activity history</h2>
    <ol className="panel timeline">{t.history.map(event => <li className="padded" key={event.id}>
      <Status value={event.newStatus} />
      <small className="my-2">{event.actor.name} · {new Date(event.createdAt).toLocaleString()}</small>
      {event.notes && <p className="whitespace-pre-wrap">{event.notes}</p>}
    </li>)}</ol>
  </>
}

export function Account({ user, onSave }: { user: Profile; onSave: (u: Profile) => void }) {
  const [name, setName] = useState(user.name)
  const client = useQueryClient()
  const save = useMutation({
    mutationFn: () => api<Profile>('/users/profile', 'PATCH', { name: name.trim() }),
    onSuccess: profile => {
      setName(profile.name)
      onSave(profile)
      void client.invalidateQueries({ queryKey: ['ticket'] })
    },
  })
  return <>
    <h1>Profile</h1>
    <form className="panel padded grid gap-6 max-w-lg" onSubmit={event => { event.preventDefault(); save.mutate() }}>
      <div><strong>{user.email}</strong><small>{user.role}</small></div>
      <Field label="Full name" id="name">
        <input id="name" required maxLength={120} value={name} disabled={save.isPending}
          onChange={event => { setName(event.target.value); save.reset() }} />
      </Field>
      {save.isSuccess && <p role="status">Profile updated.</p>}
      {save.error && <Failure error={save.error} />}
      <button className="primary" disabled={save.isPending || !name.trim() || name.trim() === user.name}>Save changes</button>
    </form>
  </>
}
