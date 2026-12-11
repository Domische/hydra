import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { connectWorkspace, readLocalWorkspace } from './adapters/workspaceStorage'

const root = createRoot(document.getElementById('root')!)
const status = document.createElement('aside')
status.setAttribute('role','alert')
status.style.cssText = 'position:fixed;bottom:1rem;left:1rem;z-index:9999;background:#fff3cd;color:#342600;padding:1rem'
status.hidden = true
document.body.append(status)
window.addEventListener('hydra-storage-status', event => {
  const {message,retry} = (event as CustomEvent).detail
  status.textContent = message
  status.hidden = !message
  if (retry) {
    const button=document.createElement('button')
    button.textContent='Повторить'
    button.onclick=retry
    status.append(' ',button)
  }
})
async function start() {
  try {
    if (import.meta.env.VITE_HYDRA_SERVER === 'true') await connectWorkspace()
    else readLocalWorkspace()
    root.render(<StrictMode><App /></StrictMode>)
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    root.render(<main role="alert"><p>Не удалось открыть рабочую область. {reason}</p>
      <button onClick={start}>Повторить</button></main>)
  }
}
void start()
