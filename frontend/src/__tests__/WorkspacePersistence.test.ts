import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { validEntry, validateWorkspace } from '../adapters/workspaceData'

const board = {id:'b', title:'B', createdAt:'date', updatedAt:'date'}
const doc = {document:{store:{shape:{typeName:'shape'}}}}
const widget = {widgetId:'w',kind:'tasks',title:'List',createdAt:'date'}
const taskData = {kind:'tasks',tasks:[{id:'t',text:'Task',done:false}]}
const timer = {...widget,kind:'timer',data:{kind:'timer',durationMs:3,remainingMs:2,endAt:null}}
const shape = {type:'text',x:0,y:1,rotation:0,props:{}}
const state = {myBoards:[board],myProjects:[board],'hydra-board-document:b':doc,
  'hydra-widget:w':{...widget,data:taskData},'hydra-pending-shapes:b':[shape],'hydra-widgets':[widget]}

beforeEach(() => {localStorage.clear();vi.resetModules()})
afterEach(() => {vi.unstubAllGlobals();vi.restoreAllMocks()})

it('accepts legacy records, shapes, shared widgets and pending transfers', () => {
  expect(() => validateWorkspace(state)).not.toThrow()
  expect(validEntry('hydra-widget:w',timer)).toBe(true)
  expect(validEntry('hydra-widget:w',{...timer,data:{...timer.data,endAt:7}})).toBe(true)
  for (const damaged of [null,[],{myBoards:{}},{myBoards:[{...board,isFavorite:42}]},
    {myProjects:[{...board,color:false}]},{unknown:[]},{'hydra-widgets':[{}]},
    {'hydra-widget:w':{...widget,data:{...taskData,tasks:[{done:'yes'}]}}},
    {'hydra-widget:w':{...widget,data:{kind:'timer'}}},{'hydra-widget:other':timer},
    {'hydra-board-document:b':{document:{store:{s:null}}}},
    {'hydra-pending-shapes:b':[{}]}]) expect(() => validateWorkspace(damaged)).toThrow()
})

const response = (data: unknown, tag: string) => new Response(JSON.stringify(data),{headers:{ETag:tag}})
it('imports only Hydra data, reloads from server and writes the latest revision', async () => {
  localStorage.setItem('myBoards',JSON.stringify([board]))
  localStorage.setItem('unrelated','private')
  const api=vi.fn().mockResolvedValueOnce(response({},'v0'))
    .mockResolvedValueOnce(response({},'v1')).mockResolvedValueOnce(response({},'v2'))
  vi.stubGlobal('fetch',api)
  const module=await import('../adapters/workspaceStorage')
  await module.connectWorkspace()
  expect(JSON.parse(api.mock.calls[1][1].body)).toEqual({myBoards:[board]})
  const s=module.storage
  expect(s.key(0)).toBe('myBoards');expect(s.key(5)).toBeNull();expect(s.length).toBe(1)
  s.setItem('myBoards','[]');s.setItem('myBoards','[]');s.setItem('myProjects','[]')
  s.removeItem('myBoards');s.removeItem('myBoards')
  await vi.waitFor(()=>expect(api).toHaveBeenCalledTimes(3))
  expect(api.mock.calls[2][1].headers['If-Match']).toBe('v1')
  expect(JSON.parse(api.mock.calls[2][1].body)).toEqual({myProjects:[]})
  expect(s.getItem('myBoards')).toBeNull()
  expect(localStorage.getItem('myBoards')).toBe(JSON.stringify([board]))
})

it('rejects invalid legacy JSON, invalid data, inaccessible storage and unavailable API', async () => {
  const mod=await import('../adapters/workspaceStorage')
  localStorage.setItem('myBoards','oops')
  expect(()=>mod.readLocalWorkspace()).toThrow('myBoards')
  vi.spyOn(Storage.prototype,'getItem').mockImplementation(()=>{throw Error('denied')})
  expect(()=>mod.storage.getItem('myBoards')).toThrow()
  vi.stubGlobal('fetch',vi.fn().mockResolvedValueOnce(new Response(null,{status:503}))
    .mockResolvedValueOnce(new Response('{}')).mockResolvedValueOnce(response({myBoards:false},'v1')))
  await expect(mod.connectWorkspace()).rejects.toThrow('сервера')
  await expect(mod.connectWorkspace()).rejects.toThrow('версию')
  await expect(mod.connectWorkspace()).rejects.toThrow('myBoards')
})

it('keeps unsaved changes on a failed PUT, retries, and stops on a version conflict', async () => {
  const api=vi.fn().mockResolvedValueOnce(response(state,'v1'))
    .mockRejectedValueOnce(Error('offline')).mockResolvedValueOnce(response({},'v2'))
    .mockResolvedValueOnce(new Response(null,{status:412}))
  vi.stubGlobal('fetch',api)
  const status=vi.fn()
  window.addEventListener('hydra-storage-status',status)
  try {
    const mod=await import('../adapters/workspaceStorage')
    await mod.connectWorkspace()
    mod.storage.setItem('myBoards','[]')
    await vi.waitFor(()=>expect(status).toHaveBeenCalled())
    expect(mod.storage.getItem('myBoards')).toBe('[]')
    await status.mock.lastCall![0].detail.retry()
    expect(status.mock.lastCall![0].detail.message).toBe('')
    mod.storage.removeItem('myProjects')
    await vi.waitFor(()=>expect(status.mock.lastCall![0].detail.message).toContain('Конфликт'))
    expect(status.mock.lastCall![0].detail.retry).toBeUndefined()
  } finally {window.removeEventListener('hydra-storage-status',status)}
})
