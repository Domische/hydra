import { storage } from "../adapters/workspaceStorage";
const BOARD_DOCUMENT_PREFIX = "hydra-board-document:";
const PENDING_PREFIX = "hydra-pending-shapes:";

type StoredRecord = {
  typeName?: string;
  type?: string;
  props?: { widgetId?: unknown; boardId?: unknown };
};

export interface BoardReference {
  sourceBoardId: string;
  targetBoardId: string;
}

function addShapeReferences(
  records: StoredRecord[],
  sourceBoardId: string,
  into: BoardReference[]
): void {
  for (const record of records) {
    if (record?.typeName === "shape" && record.type === "hydra-board-link") {
      const targetBoardId = record.props?.boardId;

      if (typeof targetBoardId === "string" && targetBoardId) {
        into.push({ sourceBoardId, targetBoardId });
      }
    }
  }
}

function referencesFromSnapshot(
  raw: string | null,
  sourceBoardId: string,
  into: BoardReference[]
): void {
  if (!raw) return;

  try {
    const snapshot = JSON.parse(raw) as {
      document?: { store?: Record<string, StoredRecord> };
    };
    const store = snapshot?.document?.store;

    if (!store) return;

    addShapeReferences(Object.values(store), sourceBoardId, into);
  } catch {
    // Повреждённый документ не даёт сведений о ссылках.
  }
}

function referencesFromQueue(
  raw: string | null,
  sourceBoardId: string,
  into: BoardReference[]
): void {
  if (!raw) return;

  try {
    const shapes = JSON.parse(raw) as StoredRecord[];

    if (!Array.isArray(shapes)) return;

    addShapeReferences(shapes, sourceBoardId, into);
  } catch {
    // Очередь может быть пустой или повреждённой.
  }
}

/**
 * Ссылки «на доску», которые стоят фигурами внутри документов досок.
 * Фигура хранится вместе с документом доски, поэтому связь читается
 * прямо из снапшота.
 */
export function collectBoardReferences(): BoardReference[] {
  const result: BoardReference[] = [];

  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);

    if (!key) continue;

    if (key.startsWith(BOARD_DOCUMENT_PREFIX)) {
      referencesFromSnapshot(
        storage.getItem(key),
        key.slice(BOARD_DOCUMENT_PREFIX.length),
        result
      );
    } else if (key.startsWith(PENDING_PREFIX)) {
      // Скопированная ссылка ещё ждёт открытия доски.
      referencesFromQueue(
        storage.getItem(key),
        key.slice(PENDING_PREFIX.length),
        result
      );
    }
  }

  return result;
}
