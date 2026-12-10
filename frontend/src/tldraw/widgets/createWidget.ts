import { createShapeId } from "tldraw";
import type { Editor } from "tldraw";
import { widgetStore } from "../../services/WidgetStoreService";
import type { WidgetKind } from "../../model/Widget";
import type { Board } from "../../model/Board";

const FIVE_MINUTES = 5 * 60_000;

/** Центр области просмотра в координатах страницы. */
function viewportCenter(editor: Editor) {
  const bounds = editor.getViewportScreenBounds();

  return editor.screenToPage({
    x: bounds.x + bounds.w / 2,
    y: bounds.y + bounds.h / 2,
  });
}

/** Центр области просмотра; новые фигуры слегка сдвигаются. */
export function pageCenter(editor: Editor) {
  const center = viewportCenter(editor);
  const shift = (editor.getCurrentPageShapes().length % 4) * 26;

  return { x: center.x - 160 + shift, y: center.y - 130 + shift };
}

/** Создаёт общую запись виджета и фигуру, которая на неё ссылается. */
export function createWidgetShape(editor: Editor, kind: WidgetKind): void {
  const position = pageCenter(editor);
  const shapeId = createShapeId();

  if (kind === "timer") {
    const record = widgetStore.create("timer", "Таймер", {
      kind: "timer",
      durationMs: FIVE_MINUTES,
      remainingMs: FIVE_MINUTES,
      endAt: null,
    });

    editor.createShape({
      id: shapeId,
      type: "hydra-timer",
      x: position.x,
      y: position.y,
      props: { w: 320, h: 210, widgetId: record.widgetId },
    });
  } else {
    const record = widgetStore.create("tasks", "Список задач", {
      kind: "tasks",
      tasks: [],
    });

    editor.createShape({
      id: shapeId,
      type: "hydra-tasklist",
      x: position.x,
      y: position.y,
      props: { w: 320, h: 280, widgetId: record.widgetId },
    });
  }

  editor.select(shapeId);
}

/** Вставляет ссылку на доску. Без `board` доску выбирают в самой фигуре. */
export function createBoardLinkShape(
  editor: Editor,
  board?: Board,
  point?: { x: number; y: number }
): void {
  const target = point ?? viewportCenter(editor);
  const shapeId = createShapeId();

  editor.createShape({
    id: shapeId,
    type: "hydra-board-link",
    x: target.x - 130,
    y: target.y - 46,
    props: {
      w: 260,
      h: 92,
      boardId: board?.id ?? "",
      title: board?.title ?? "",
    },
  });
  editor.select(shapeId);
}
