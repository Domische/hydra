import { storage } from "../adapters/workspaceStorage";
import type {
  WidgetData,
  WidgetKind,
  WidgetRecord,
  WidgetSummary,
} from "../model/Widget";

const widgetKey = (widgetId: string) => `hydra-widget:${widgetId}`;
const widgetKeyPrefix = "hydra-widget:";
const indexKey = "hydra-widgets";

type WidgetListener = (record: WidgetRecord | null) => void;

const listeners = new Map<string, Set<WidgetListener>>();
/** Кэш нужен для `useSyncExternalStore`: один и тот же объект до изменения. */
const cache = new Map<string, WidgetRecord | null>();
let storageListenerAttached = false;

function parse<T>(raw: string | null): T | null {
  if (!raw) return null;

  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function readIndex(): WidgetSummary[] {
  return parse<WidgetSummary[]>(storage.getItem(indexKey)) ?? [];
}

function writeIndex(record: WidgetRecord): void {
  const index = readIndex();
  const summary: WidgetSummary = {
    widgetId: record.widgetId,
    kind: record.kind,
    title: record.title,
    createdAt: record.createdAt,
  };
  const existing = index.findIndex(
    (item) => item.widgetId === record.widgetId
  );

  if (existing >= 0) {
    index[existing] = summary;
  } else {
    index.push(summary);
  }

  storage.setItem(indexKey, JSON.stringify(index));
}

function readWidget(widgetId: string): WidgetRecord | null {
  if (!cache.has(widgetId)) {
    cache.set(
      widgetId,
      parse<WidgetRecord>(storage.getItem(widgetKey(widgetId)))
    );
  }

  return cache.get(widgetId) ?? null;
}

function notify(widgetId: string, record: WidgetRecord | null): void {
  for (const listener of listeners.get(widgetId) ?? []) {
    listener(record);
  }
}

/**
 * Второй вкладке браузер не присылает местные изменения, поэтому общий
 * слушатель `storage` дополняет `subscribe`.
 */
function ensureStorageListener(): void {
  if (storageListenerAttached || import.meta.env.VITE_HYDRA_SERVER === "true") return;

  storageListenerAttached = true;

  window.addEventListener("storage", (event) => {
    if (!event.key?.startsWith(widgetKeyPrefix)) return;

    const widgetId = event.key.slice(widgetKeyPrefix.length);
    const record = parse<WidgetRecord>(event.newValue);
    cache.set(widgetId, record);
    notify(widgetId, record);
  });
}

/**
 * Общее состояние виджетов. Ключ — `widgetId`, а не фигура tldraw,
 * поэтому копия фигуры на другой доске видит те же данные.
 */
export const widgetStore = {
  create(kind: WidgetKind, title: string, data: WidgetData): WidgetRecord {
    const record: WidgetRecord = {
      widgetId: crypto.randomUUID(),
      kind,
      title,
      createdAt: new Date().toISOString(),
      data,
    };

    widgetStore.save(record);

    return record;
  },

  get(widgetId: string): WidgetRecord | null {
    return readWidget(widgetId);
  },

  save(record: WidgetRecord): void {
    storage.setItem(widgetKey(record.widgetId), JSON.stringify(record));
    cache.set(record.widgetId, record);
    writeIndex(record);
    notify(record.widgetId, record);
  },

  update(
    widgetId: string,
    updater: (record: WidgetRecord) => WidgetRecord
  ): WidgetRecord | null {
    const record = widgetStore.get(widgetId);

    if (!record) return null;

    const next = updater(record);
    widgetStore.save(next);

    return next;
  },

  /** Переименовывает виджет. Пустое название не сохраняется. */
  rename(widgetId: string, title: string): WidgetRecord | null {
    const nextTitle = title.trim();

    if (!nextTitle) return null;

    return widgetStore.update(widgetId, (record) => ({
      ...record,
      title: nextTitle,
    }));
  },

  list(): WidgetSummary[] {
    return readIndex();
  },

  remove(widgetId: string): void {
    storage.removeItem(widgetKey(widgetId));
    cache.delete(widgetId);
    storage.setItem(
      indexKey,
      JSON.stringify(
        readIndex().filter((item) => item.widgetId !== widgetId)
      )
    );
    notify(widgetId, null);
  },

  /** Удаляет записи, которые не используются ни одной доской. */
  collectGarbage(usedWidgetIds: Set<string>): void {
    for (const summary of readIndex()) {
      if (!usedWidgetIds.has(summary.widgetId)) {
        widgetStore.remove(summary.widgetId);
      }
    }
  },

  subscribe(widgetId: string, listener: WidgetListener): () => void {
    ensureStorageListener();

    const set = listeners.get(widgetId) ?? new Set<WidgetListener>();
    set.add(listener);
    listeners.set(widgetId, set);

    return () => {
      set.delete(listener);

      if (set.size === 0) {
        listeners.delete(widgetId);
      }
    };
  },
};
