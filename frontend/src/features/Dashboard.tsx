import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Boxes, CircleCheck, Inbox, Plus, Ticket, Wrench, type LucideIcon } from 'lucide-react'
import { api, type Profile, type Page } from '../lib/api'
import { Failure, Loading } from '../ui'
import { Status, type Row } from './Workspace'

type Count = { status: string; count: number }
type Summary = {
  tickets: Count[]; assets: Count[]
  daily: { day: string; count: number }[]
  recurring: { id: number; name: string; serial: string; requests: number }[]
}
const stages = [
  ['OPEN','Open','#ed9829'], ['ASSIGNED','Assigned','#639dea'],
  ['IN_PROGRESS','In progress','#594fde'], ['RESOLVED','Resolved','#159e85'], ['CLOSED','Closed','#adb8ce'],
]
const total = (rows: Count[]) => rows.reduce((sum, r) => sum + r.count, 0)
const count = (rows: Count[], status: string) => rows.find(r => r.status === status)?.count ?? 0

function Metric({ icon: Icon, title, value, to }: {icon: LucideIcon; title: string; value: number; to: string}) {
  return <Link to={to} className="panel metric"><span><Icon size={21} /></span>
    <div><small>{title}</small><strong>{value}</strong></div></Link>
}

function Week({ days }: { days: Summary['daily'] }) {
  const max = Math.max(1, ...days.map(d => d.count))
  return <div className="panel chart">
    <div className="chart-title"><h2>Ticket activity</h2><small>Last 7 days · UTC</small></div>
    <div className="bars">{days.map(d => <div key={d.day} title={d.day + ' · ' + d.count}>
      <b>{d.count}</b><i style={{height: (d.count / max * 70) + '%'}} />
      <small>{new Date(d.day + 'T00:00:00Z').toLocaleDateString('en', {weekday:'short', timeZone:'UTC'})}</small>
    </div>)}</div>
  </div>
}

function Breakdown({ rows }: { rows: Count[] }) {
  const sum = total(rows)
  const percent = (status: string) => count(rows,status) * 100 / (sum || 1)
  const stops = stages.map(([status,,color], index) => {
    const start = stages.slice(0,index).reduce((acc,[name]) => acc + percent(name),0)
    const offset = start + percent(status)
    return color + ' ' + start + '% ' + offset + '%'
  })
  return <div className="panel chart"><div className="chart-title"><h2>Ticket status</h2></div>
    <div className="breakdown">
      <div className="status-ring" style={{background: sum ? 'conic-gradient(' + stops.join(',') + ')' : '#e6ebf5'}}>
        <div><strong>{sum}</strong><small>Tickets</small></div>
      </div>
      <ul>{stages.map(([status,label,color]) => <li key={status}>
        <Link to={'/tickets?status=' + status}><i style={{background:color}}/>{label}<b>{count(rows,status)}</b></Link>
      </li>)}</ul>
    </div>
  </div>
}

export function Dashboard({ user }: {user: Profile}) {
  const admin = user.role === 'ADMIN'
  const tech = user.role === 'TECHNICIAN'
  const stats = useQuery({queryKey:['stats',user.id], queryFn:()=>api<Summary>('/dashboard/stats'),refetchInterval:30000})
  const recent = useQuery({queryKey:['recent',user.id],queryFn:()=>api<Page<Row>>('/tickets?size=5'),refetchInterval:30000})
  if (stats.isError) return <Failure error={stats.error} retry={()=>stats.refetch()} />
  if (stats.isPending) return <Loading />
  const { tickets, assets, daily, recurring } = stats.data
  return <div className="dashboard">
    <header>
      <div><h1>{admin ? 'Service overview' : tech ? 'Technician dashboard' : 'My dashboard'}</h1>
        <p className="muted">{admin ? 'Company inventory and maintenance requests' : tech ? 'Your current assignments and progress' : 'Your maintenance requests and available equipment'}</p>
      </div>
      <Link className="primary" to={admin ? '/tickets?status=OPEN' : tech ? '/tickets' : '/assets'}>
        {admin ? 'Review open tickets' : tech ? 'Assigned tickets' : 'Find an asset'}{admin || tech ? <ArrowUpRight/> : <Plus/>}
      </Link>
    </header>
    <section className="metrics">
      {tech ? <Metric icon={Ticket} title="Current tickets" value={total(tickets)} to="/tickets"/> :
        <Metric icon={Boxes} title="Total assets" value={total(assets)} to="/assets"/>}
      <Metric icon={Inbox} title={tech ? 'Assigned' : 'Open tickets'} value={count(tickets,tech ? 'ASSIGNED' : 'OPEN')} to={'/tickets?status='+(tech?'ASSIGNED':'OPEN')}/>
      <Metric icon={Wrench} title="In progress" value={count(tickets,'IN_PROGRESS')} to="/tickets?status=IN_PROGRESS"/>
      <Metric icon={CircleCheck} title="Resolved" value={count(tickets,'RESOLVED')} to="/tickets?status=RESOLVED"/>
    </section>
    <div className="chart-grid"><Week days={daily}/><Breakdown rows={tickets}/></div>
    <div className={admin ? 'chart-grid' : ''}>
      <section className="panel">
        <div className="chart-title"><h2>Recent tickets</h2><Link to="/tickets">View all</Link></div>
        {recent.isPending ? <Loading/> : recent.isError ? <Failure error={recent.error} retry={()=>recent.refetch()} /> :
          recent.data.items.length ? recent.data.items.map(t=>
            <Link key={t.id} to={'/tickets/'+t.id} className="recent">
              <div><strong>{t.title}</strong><small>#{t.id} · {t.assetName}</small></div>
              <Status value={t.status}/>
            </Link>) : <div className="state">No tickets yet.</div>}
      </section>
      {admin && <section className="panel">
        <div className="chart-title"><h2>Repeat requests</h2><small>All time</small></div>
        {recurring.length ? recurring.map(a=><Link className="recent" to={'/assets/'+a.id} key={a.id}>
          <div><strong>{a.name}</strong><small>{a.serial}</small></div>
          <span className="badge">{a.requests} tickets</span>
        </Link>) : <div className="state">No assets with repeat requests.</div>}
      </section>}
    </div>
  </div>
}
