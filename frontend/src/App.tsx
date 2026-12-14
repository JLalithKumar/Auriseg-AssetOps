import { useEffect, useState } from 'react'

export default function App() {
  const [status, setStatus] = useState('Checking services…')
  useEffect(() => {
    const controller = new AbortController()
    fetch('/actuator/health', { signal: controller.signal })
      .then(async response => {
        if (!response.ok || (await response.json()).status !== 'UP') throw new Error()
        setStatus('Services online')
      })
      .catch(() => {
        if (!controller.signal.aborted) setStatus('Service unavailable. Check the API and database, then refresh.')
      })
    return () => controller.abort()
  }, [])

  return (
    <main>
      <small>IT OPERATIONS / DEVELOPMENT</small>
      <h1>AssetOps</h1>
      <p role="status">{status}</p>
      <button onClick={() => window.location.reload()}>Check again</button>
    </main>
  )
}
