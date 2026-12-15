import { useEffect, useState } from 'react'
import { BrowserRouter, Link, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Users } from './features/Users'
import { Dashboard } from './features/Dashboard'
import { Categories, InventoryForm } from './features/Management'
import { LayoutDashboard, Tags, Monitor, LogOut, Ticket, UserRound, UsersRound } from 'lucide-react'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { api, currentUser, type Profile } from './lib/api'
import { Brand, Failure, Loading } from './ui'
import { Auth } from './features/Auth'
import { Assets, AssetDetail, Tickets, Account, TicketDetail } from './features/Workspace'

const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 0 } } })
const sessionKey = ['session']
const changes = typeof BroadcastChannel === 'function' ? new BroadcastChannel('assetops-session') : null
const roles = { EMPLOYEE: 'Employee', ADMIN: 'Administrator', TECHNICIAN: 'IT technician' }
function session(user: Profile | null) {
  void client.cancelQueries({ queryKey: sessionKey })
  client.setQueryData(sessionKey, user)
  changes?.postMessage('changed')
}

function Workspace({ user }: { user: Profile }) {
  // Give each authenticated identity an independent cache, including in-flight mutations.
  const [cache] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }))
  return <QueryClientProvider client={cache}><WorkspaceContent user={user} /></QueryClientProvider>
}

function WorkspaceContent({ user }: { user: Profile }) {
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<Error>()
  async function logout() {
    setBusy(true)
    try { await api('/auth/logout', 'POST'); session(null) }
    catch (e) { setFailure(e as Error) }
    finally { setBusy(false) }
  }
  const admin = user.role === 'ADMIN'
  const tech = user.role === 'TECHNICIAN'
  const tickets = tech ? 'Assigned tickets' : user.role === 'EMPLOYEE' ? 'My tickets' : 'All tickets'
  return <div className="workspace">
    <aside className="rail">
      <Brand />
      <nav aria-label="Workspace"><small className="nav-caption">Workspace</small>
        <NavLink to="/dashboard"><LayoutDashboard />Dashboard</NavLink>
        <NavLink to="/tickets"><Ticket />{tickets}</NavLink>
        {!tech && <NavLink to="/assets"><Monitor />Assets</NavLink>}
        {admin && <NavLink to="/categories"><Tags />Categories</NavLink>}
        {admin && <NavLink to="/users"><UsersRound />Users</NavLink>}
        <NavLink to="/profile"><UserRound />Profile</NavLink>
      </nav>
      <div className="identity"><span>{user.name.trim().split(/\s+/).slice(0,2).map(part=>part[0]).join('').toUpperCase()}</span>
        <div className="min-w-0"><strong className="block truncate">{user.name}</strong><small>{roles[user.role]}</small></div>
      </div>
      <button className="signout" onClick={logout} disabled={busy} aria-label="Sign out"><LogOut /><span>Sign out</span></button>
    </aside>
    <main className="work">
      {failure && <Failure error={failure} />}
      <Routes>
        <Route path="/dashboard" element={<Dashboard user={user} />} />
        {admin && <>
          <Route path="/users" element={<Users />} />
          <Route path="/categories" element={<Categories />} />
          {["new", ":id/edit"].map(path => <Route key={path} path={"/categories/"+path} element={<InventoryForm asset={false} />} />)}
          {["new", ":id/edit"].map(path => <Route key={path} path={"/assets/"+path} element={<InventoryForm asset />} />)}
        </>}
        <Route path="/tickets" element={<Tickets heading={tickets} employee={user.role === 'EMPLOYEE'} />} />
        <Route path="/tickets/:id" element={<TicketDetail role={user.role} />} />
        {!tech && <Route path="/assets" element={<Assets admin={admin} />} />}
        {!tech && <Route path="/assets/:id" element={<AssetDetail employee={user.role === 'EMPLOYEE'} />} />}
        <Route path="/profile" element={<Account user={user} onSave={u => client.setQueryData<Profile | null>(sessionKey, old => old?.id === u.id ? u : old)} />} />
        {['/', '/login', '/register'].map(path => <Route key={path} path={path} element={<Navigate replace to="/dashboard" />} />)}
        <Route path="*" element={<div><h1>Page unavailable</h1><Link to="/tickets">Return to tickets</Link></div>} />
      </Routes>
    </main>
  </div>
}

function Gate() {
  const { pathname } = useLocation()
  const auth = useQuery({ queryKey: sessionKey, queryFn: currentUser, refetchOnWindowFocus: true })
  useEffect(() => {
    const end = () => session(null)
    window.addEventListener('session-ended', end)
    const recheck = () => {
      void client.cancelQueries({ queryKey: sessionKey })
      client.setQueryData(sessionKey, null)
      void client.invalidateQueries({ queryKey: sessionKey })
    }
    changes?.addEventListener('message', recheck)
    return () => {
      window.removeEventListener('session-ended', end)
      changes?.removeEventListener('message', recheck)
    }
  }, [])
  if (auth.isPending) return <Loading />
  if (auth.isError) return <div className="state"><Failure error={auth.error} retry={() => auth.refetch()} /></div>
  if (auth.data) return <Workspace user={auth.data} key={auth.data.id} />
  if (pathname !== '/register' && pathname !== '/login') return <Navigate to="/login" replace />
  return <Auth key={pathname} creating={pathname === '/register'} onLogin={session} />
}

export default function App() {
  return <QueryClientProvider client={client}><BrowserRouter><Gate /></BrowserRouter></QueryClientProvider>
}
