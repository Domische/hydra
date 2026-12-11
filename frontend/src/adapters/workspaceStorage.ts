import { isWorkspaceKey, validateWorkspace } from './workspaceData'

export type DataStorage = Pick<Storage,'length'|'key'|'getItem'|'setItem'|'removeItem'>
export function reportStorage(message: string, retry?: () => void) {
  window.dispatchEvent(new CustomEvent('hydra-storage-status', { detail: { message, retry } }))
}
function local<T>(op: (s: Storage) => T): T {
  try { return op(window.localStorage) }
  catch (error) {
    reportStorage('Хранилище браузера недоступно или заполнено. Проверьте свободное место и настройки браузера.')
    throw error
  }
}
export let storage: DataStorage = {
  get length() { return local(s => s.length) },
  key: i => local(s => s.key(i)),
  getItem: k => local(s => s.getItem(k)),
  setItem: (k,v) => local(s => s.setItem(k,v)),
  removeItem: k => local(s => s.removeItem(k)),
}

// Keep the synchronous storage interface used by tldraw and widget selectors.
// Serialize writes and guard each replacement with the version read from the API.
export function readLocalWorkspace() {
  const values: Record<string, unknown> = {}
  for (let i=0; i<storage.length; i++) {
    const key=storage.key(i)
    if (key && isWorkspaceKey(key)) {
      try { values[key]=JSON.parse(storage.getItem(key)!) }
      catch { throw Error('Не удалось прочитать запись: ' + key) }
    }
  }
  validateWorkspace(values)
  return values
}

export async function connectWorkspace() {
  const url = '/api/workspace'
  const response = await fetch(url, { cache: 'no-store' })
  if (!response.ok) throw Error('Не удалось прочитать данные сервера')
  let tag = response.headers.get('ETag')
  if (!tag) throw Error('Сервер не вернул версию данных')
  const data: unknown = await response.json()
  validateWorkspace(data)
  const entries = new Map(Object.entries(data).map(([k,v]) => [k,JSON.stringify(v)]))
  let dirty = false
  let busy = false
  let conflict = false

  async function flush() {
    if (busy || !dirty || conflict) return
    busy = true
    try {
      while (dirty) {
        dirty = false
        const body = JSON.stringify(Object.fromEntries(Array.from(entries, ([k,v]) => [k,JSON.parse(v)])))
        const saved = await fetch(url, {method:'PUT', headers:{'Content-Type':'application/json','If-Match':tag!}, body})
        conflict = saved.status === 412
        const nextTag = saved.headers.get('ETag')
        if (!saved.ok || !nextTag) throw Error('Ошибка записи')
        tag = nextTag
      }
      reportStorage('')
    } catch {
      dirty = true
      reportStorage(conflict ? 'Конфликт версий. Скопируйте свои изменения и обновите страницу.'
        : 'Изменения ещё не записаны на сервер. Проверьте подключение.', conflict ? undefined : flush)
    } finally { busy = false }
  }

  // Import legacy records only into a new workspace. Never clear the browser copy.
  if (!entries.size) {
    const legacy = readLocalWorkspace()
    for (const [k,v] of Object.entries(legacy)) entries.set(k,JSON.stringify(v))
    dirty = entries.size > 0
  }
  function changed() { dirty = true; queueMicrotask(flush) }
  storage = {
    get length() {return entries.size},
    key: i => Array.from(entries.keys())[i] ?? null,
    getItem: k => entries.get(k) ?? null,
    setItem(k,v) { if (entries.get(k)!==v) {entries.set(k,v); changed()} },
    removeItem(k) { if (entries.delete(k)) changed() },
  }
  window.addEventListener('beforeunload', event => { if (dirty || busy) event.preventDefault() })
  window.addEventListener('online', flush)
  await flush()
}
