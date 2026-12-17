import { storage } from "../adapters/workspaceStorage";
import type { Editor, TLShapePartial } from "tldraw";

/**
 * Копии фигур, которые нужно поставить на доску при следующем её открытии.
 * Прямая запись в snapshot чужой доски потребовала бы собирать весь
 * документ, поэтому фигуры ждут в очереди и создаются через `editor`.
 */
export interface PendingShape {
  type: string;
  x: number;
  y: number;
  rotation: number;
  props: Record<string, unknown>;
}

const PREFIX = "hydra-pending-shapes:";
const key = (boardId: string) => `${PREFIX}${boardId}`;

function read(boardId: string): PendingShape[] {
  try {
    const raw = storage.getItem(key(boardId));
    const parsed: unknown = raw ? JSON.parse(raw) : [];

    return Array.isArray(parsed) ? (parsed as PendingShape[]) : [];
  } catch {
    return [];
  }
}

export const pendingShapeService = {
  queue(boardId: string, shapes: PendingShape[]): void {
    if (!shapes.length) return;

    const next = [...read(boardId), ...shapes];

    storage.setItem(key(boardId), JSON.stringify(next));
  },

    copy(sourceBoardId: string, targetBoardId: string): void {
    const shapes = read(sourceBoardId);

    if (!shapes.length) return;

    storage.setItem(key(targetBoardId), JSON.stringify(shapes));
  },

  remapBoardLinks(
    boardId: string,
    boardIdMap: Map<string, string>
  ): void {
    const shapes = read(boardId);

    if (!shapes.length) return;

    const updatedShapes = shapes.map((shape) => {
      if (
        shape.type !== "hydra-board-link" ||
        typeof shape.props.boardId !== "string"
      ) {
        return shape;
      }

      const newBoardId = boardIdMap.get(shape.props.boardId);

      if (!newBoardId) return shape;

      return {
        ...shape,
        props: {
          ...shape.props,
          boardId: newBoardId,
        },
      };
    });

    storage.setItem(key(boardId), JSON.stringify(updatedShapes));
  },

  list(boardId: string): PendingShape[] {
    return read(boardId);
  },

  clear(boardId: string): void {
    storage.removeItem(key(boardId));
  },

  take(boardId: string): PendingShape[] {
    const shapes = read(boardId);

    storage.removeItem(key(boardId));

    return shapes;
  },

  /** Учитывает виджеты из очереди: они тоже держат запись живой. */
  collectWidgetIds(into: Set<string>): void {
    for (let index = 0; index < storage.length; index += 1) {
      const storageKey = storage.key(index);

      if (!storageKey?.startsWith(PREFIX)) continue;

      for (const shape of read(storageKey.slice(PREFIX.length))) {
        const widgetId = shape.props.widgetId;

        if (typeof widgetId === "string" && widgetId) {
          into.add(widgetId);
        }
      }
    }
  },
};

/**
 * Создаёт отложенные фигуры на только что открытой доске.
 * Ждём кадр: редактор должен закончить загрузку страницы.
 */
export function applyPendingShapes(editor: Editor, boardId: string): void {
  editor.timers.requestAnimationFrame(() => {
    if (editor.isDisposed) return;

    const shapes = pendingShapeService.list(boardId);

    if (!shapes.length) return;

    const partials = shapes.map((shape) => ({
      id: `shape:${crypto.randomUUID()}` as TLShapePartial["id"],
      type: shape.type,
      x: shape.x,
      y: shape.y,
      rotation: shape.rotation,
      props: shape.props,
    }));

    editor.createShapes(partials as unknown as TLShapePartial[]);
    pendingShapeService.clear(boardId);
  });
}
