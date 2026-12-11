import { storage } from "../adapters/workspaceStorage";
import { pendingShapeService } from "./PendingShapeService";
import { widgetStore } from "./WidgetStoreService";

const BOARD_DOCUMENT_PREFIX = "hydra-board-document:";

type StoredRecord = {
  typeName?: string;
  props?: { widgetId?: unknown };
};

function collectFromSnapshot(raw: string | null, into: Set<string>): void {
  if (!raw) return;

  try {
    const snapshot = JSON.parse(raw) as {
      document?: { store?: Record<string, StoredRecord> };
    };
    const store = snapshot?.document?.store;

    if (!store) return;

    for (const record of Object.values(store)) {
      const widgetId = record?.props?.widgetId;

      if (record?.typeName === "shape" && typeof widgetId === "string" && widgetId) {
        into.add(widgetId);
      }
    }
  } catch {
    // Повреждённый документ не подскажет, какие виджеты живы.
  }
}

/** Виджеты, которые стоят хотя бы на одной доске или ждут переезда. */
export function collectUsedWidgetIds(): Set<string> {
  const used = new Set<string>();

  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);

    if (key?.startsWith(BOARD_DOCUMENT_PREFIX)) {
      collectFromSnapshot(storage.getItem(key), used);
    }
  }

  pendingShapeService.collectWidgetIds(used);

  return used;
}

/** Удаляет записи виджетов, которых больше нет ни на одной доске. */
export function cleanupUnusedWidgets(): void {
  widgetStore.collectGarbage(collectUsedWidgetIds());
}
