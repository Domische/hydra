type Row = Record<string, unknown>
const object = (v: unknown): v is Row => !!v && typeof v === 'object' && !Array.isArray(v)
const text = (v: unknown) => typeof v === 'string'
const named = (v: unknown): v is Row => object(v) && ['id','title','createdAt','updatedAt'].every(k => text(v[k]))
const optional = (v: unknown, type: string) => v === undefined || typeof v === type
const summary = (v: unknown): v is Row => object(v) && text(v.widgetId) && text(v.title)
  && text(v.createdAt) && (v.kind === 'tasks' || v.kind === 'timer')

export function isWorkspaceKey(k: string) {
  return ['myBoards','myProjects','hydra-widgets'].includes(k)
    || ['hydra-board-document:', 'hydra-widget:', 'hydra-pending-shapes:'].some(p => k.startsWith(p))
}

export function validEntry(k: string, v: unknown): boolean {
  if (k === 'myBoards') return Array.isArray(v) && v.every(r => named(r)
    && optional(r.isFavorite, 'boolean') && optional(r.projectId, 'string'))
  if (k === 'myProjects') return Array.isArray(v) && v.every(r => named(r)
    && optional(r.description, 'string') && optional(r.color, 'string')
    && optional(r.isFavorite,'boolean') && optional(r.isArchived,'boolean'))
  if (k === 'hydra-widgets') return Array.isArray(v) && v.every(summary)
  if (k.startsWith('hydra-widget:')) {
    if (!summary(v) || k !== 'hydra-widget:' + v.widgetId || !object(v.data) || v.data.kind !== v.kind) return false
    return v.kind === 'tasks' ? Array.isArray(v.data.tasks) && v.data.tasks.every(t => object(t)
      && text(t.id) && text(t.text) && typeof t.done === 'boolean')
      : typeof v.data.durationMs === 'number' && typeof v.data.remainingMs === 'number'
        && (v.data.endAt === null || typeof v.data.endAt === 'number')
  }
  if (k.startsWith('hydra-pending-shapes:')) return Array.isArray(v) && v.every(r => object(r)
    && text(r.type) && typeof r.x === 'number' && typeof r.y === 'number'
    && typeof r.rotation === 'number' && object(r.props))
  return k.startsWith('hydra-board-document:') && object(v) && object(v.document)
    && object(v.document.store) && Object.values(v.document.store).every(r => object(r) && text(r.typeName))
}

export function validateWorkspace(data: unknown): asserts data is Row {
  if (!object(data)) throw Error('Некорректный формат рабочей области')
  for (const [k,v] of Object.entries(data)) {
    if (!validEntry(k,v)) throw Error('Некорректные данные: ' + k)
  }
}
