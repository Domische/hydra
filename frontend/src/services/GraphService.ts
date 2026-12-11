import { storage } from "../adapters/workspaceStorage";
import type { Board } from "../model/Board";
import type { WidgetKind } from "../model/Widget";
import { widgetStore } from "./WidgetStoreService";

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

function addCount(counts: Map<string, number>, widgetId: string): void {
  counts.set(widgetId, (counts.get(widgetId) ?? 0) + 1);
}

function countFromSnapshot(raw: string | null, counts: Map<string, number>): void {
  if (!raw) return;

  try {
    const snapshot = JSON.parse(raw) as {
      document?: { store?: Record<string, StoredRecord> };
    };
    const store = snapshot?.document?.store;

    if (!store) return;

    for (const record of Object.values(store)) {
      const widgetId = record?.props?.widgetId;

      if (
        record?.typeName === "shape" &&
        typeof widgetId === "string" &&
        widgetId
      ) {
        addCount(counts, widgetId);
      }
    }
  } catch {
    // Повреждённый документ не даёт сведений о виджетах.
  }
}

function countFromQueue(raw: string | null, counts: Map<string, number>): void {
  if (!raw) return;

  try {
    const shapes = JSON.parse(raw) as StoredRecord[];

    if (!Array.isArray(shapes)) return;

    for (const shape of shapes) {
      const widgetId = shape?.props?.widgetId;

      if (typeof widgetId === "string" && widgetId) {
        addCount(counts, widgetId);
      }
    }
  } catch {
    // Очередь может быть пустой или повреждённой.
  }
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

/**
 * Сколько копий каждого виджета стоит на каждой доске.
 * Ключ — `boardId`, значение — `widgetId` и число копий.
 */
export function collectBoardWidgets(): Map<string, Map<string, number>> {
  const result = new Map<string, Map<string, number>>();

  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);

    if (!key) continue;

    if (key.startsWith(BOARD_DOCUMENT_PREFIX)) {
      const boardId = key.slice(BOARD_DOCUMENT_PREFIX.length);
      const counts = result.get(boardId) ?? new Map<string, number>();

      countFromSnapshot(storage.getItem(key), counts);
      result.set(boardId, counts);
    } else if (key.startsWith(PENDING_PREFIX)) {
      // Скопированная фигура ещё ждёт открытия доски.
      const boardId = key.slice(PENDING_PREFIX.length);
      const counts = result.get(boardId) ?? new Map<string, number>();

      countFromQueue(storage.getItem(key), counts);
      result.set(boardId, counts);
    }
  }

  return result;
}

export interface GeneralGraphNode {
  /** `board:<id>` или `widget:<id>`. */
  id: string;
  kind: "board" | "widget";
  label: string;
  /** Значение в зависимости от вида узла. */
  refId: string;
  meta: string;
}

export interface GeneralGraphLink {
  id: string;
  source: string;
  target: string;
  /** `link` — связь с карты проекта, `widget` — виджет стоит на доске. */
  kind: "link" | "widget";
  label: string;
}

export interface GeneralGraph {
  nodes: GeneralGraphNode[];
  links: GeneralGraphLink[];
}

const boardNodeId = (boardId: string) => `board:${boardId}`;
const widgetNodeId = (widgetId: string) => `widget:${widgetId}`;

export interface GeneralGraphOptions {
  /**
   * Включать виджеты, которые не стоят ни на одной из переданных досок.
   * Для графа проекта такие виджеты не нужны. По умолчанию `true`.
   */
  includeUnplacedWidgets?: boolean;
}

/**
 * Общий граф: доски и виджеты в одном поле. Виджет соединён пунктиром
 * с каждой доской, где он стоит. Доски соединены фигурами
 * «Ссылка на доску».
 */
export function buildGeneralGraph(
  boards: Board[],
  options: GeneralGraphOptions = {}
): GeneralGraph {
  const includeUnplacedWidgets = options.includeUnplacedWidgets ?? true;
  const boardIds = new Set(boards.map((board) => board.id));
  const boardWidgets = collectBoardWidgets();
  const widgetTitles = new Map(
    widgetStore.list().map((item) => [item.widgetId, item.title])
  );

  // Виджет → доски, на которых он стоит.
  const owners = new Map<string, string[]>();

  for (const [boardId, counts] of boardWidgets) {
    if (!boardIds.has(boardId)) continue;

    for (const widgetId of counts.keys()) {
      const list = owners.get(widgetId) ?? [];

      if (!list.includes(boardId)) {
        list.push(boardId);
      }

      owners.set(widgetId, list);
    }
  }

  const nodes: GeneralGraphNode[] = boards.map((board) => {
    const counts = boardWidgets.get(board.id) ?? new Map<string, number>();
    const copyCount = [...counts.values()].reduce(
      (sum, value) => sum + value,
      0
    );

    return {
      id: boardNodeId(board.id),
      kind: "board",
      label: board.title,
      refId: board.id,
      meta:
        counts.size === 0
          ? "без виджетов"
          : `${counts.size} виджетов · ${copyCount} копий`,
    };
  });

  for (const widget of widgetStore.list()) {
    if (!includeUnplacedWidgets && !owners.has(widget.widgetId)) continue;

    nodes.push({
      id: widgetNodeId(widget.widgetId),
      kind: "widget",
      label: widget.title,
      refId: widget.widgetId,
      meta:
        widget.kind === "timer"
          ? "таймер"
          : "список задач",
    });
  }

  const graphLinks: GeneralGraphLink[] = [];

  for (const [widgetId, boardList] of owners) {
    const title = widgetTitles.get(widgetId) ?? "Виджет";

    for (const boardId of boardList) {
      graphLinks.push({
        id: `widget:${widgetId}|board:${boardId}`,
        source: widgetNodeId(widgetId),
        target: boardNodeId(boardId),
        kind: "widget",
        label: `Виджет «${title}»`,
      });
    }
  }

  // Связь досок — фигура «Ссылка на доску» внутри документа. Дубли
  // (в том числе в обратном направлении) не показываем.
  const linkedPairs = new Set<string>();

  const addBoardLink = (
    sourceBoardId: string,
    targetBoardId: string,
    id: string
  ) => {
    if (sourceBoardId === targetBoardId) return;
    if (!boardIds.has(sourceBoardId)) return;
    if (!boardIds.has(targetBoardId)) return;

    const pairId = [sourceBoardId, targetBoardId].sort().join("|");

    if (linkedPairs.has(pairId)) return;

    linkedPairs.add(pairId);
    graphLinks.push({
      id,
      source: boardNodeId(sourceBoardId),
      target: boardNodeId(targetBoardId),
      kind: "link",
      label: "Связь досок",
    });
  };

  for (const reference of collectBoardReferences()) {
    addBoardLink(
      reference.sourceBoardId,
      reference.targetBoardId,
      `board-link:${reference.sourceBoardId}|${reference.targetBoardId}`
    );
  }

  return { nodes, links: graphLinks };
}

export interface WidgetUsage {
  widgetId: string;
  title: string;
  kind: WidgetKind;
  /** На скольких досках стоит виджет. */
  boardCount: number;
  /** Сколько копий виджета всего. */
  copyCount: number;
}

/** Виджеты вместе с числом досок, где они стоят. */
export function buildWidgetList(): WidgetUsage[] {
  const boardWidgets = collectBoardWidgets();
  const usage = new Map<string, { boards: Set<string>; copies: number }>();

  for (const [boardId, counts] of boardWidgets) {
    for (const [widgetId, count] of counts) {
      const entry = usage.get(widgetId) ?? {
        boards: new Set<string>(),
        copies: 0,
      };

      entry.boards.add(boardId);
      entry.copies += count;
      usage.set(widgetId, entry);
    }
  }

  return widgetStore
    .list()
    .map((item) => {
      const entry = usage.get(item.widgetId);

      return {
        widgetId: item.widgetId,
        title: item.title,
        kind: item.kind,
        boardCount: entry?.boards.size ?? 0,
        copyCount: entry?.copies ?? 0,
      };
    })
    .sort((a, b) => b.boardCount - a.boardCount || a.title.localeCompare(b.title));
}

export interface WidgetGraphPlacement {
  boardId: string;
  title: string;
  count: number;
}

export interface WidgetGraph {
  widgetId: string;
  title: string;
  kind: WidgetKind;
  placements: WidgetGraphPlacement[];
}

export interface WidgetGraphLiveCount {
  boardId: string;
  count: number;
}

/**
 * Граф одного виджета: доски, на которых он стоит (трансклюзия).
 * `live` — счётчик с открытой доски: её документ сохраняется с задержкой.
 */
export function buildWidgetGraph(
  widgetId: string,
  boards: Board[],
  live?: WidgetGraphLiveCount
): WidgetGraph {
  const record = widgetStore.get(widgetId);
  const counts = new Map<string, number>();

  for (const [boardId, boardCounts] of collectBoardWidgets()) {
    const count = boardCounts.get(widgetId);

    if (count) {
      counts.set(boardId, count);
    }
  }

  if (live) {
    if (live.count > 0) {
      counts.set(live.boardId, live.count);
    } else {
      counts.delete(live.boardId);
    }
  }

  const placements = boards
    .filter((board) => (counts.get(board.id) ?? 0) > 0)
    .map((board) => ({
      boardId: board.id,
      title: board.title,
      count: counts.get(board.id) ?? 0,
    }));

  return {
    widgetId,
    title: record?.title ?? "Виджет",
    kind: record?.kind ?? "timer",
    placements,
  };
}
