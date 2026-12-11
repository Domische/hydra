import type { Editor } from "tldraw";
import { pendingShapeService } from "./PendingShapeService";
import { boardNavigation } from "./BoardNavigation";

/**
 * Копирует выделенные фигуры на другую доску и открывает эту доску.
 * Исходные фигуры остаются на месте. Копии ставятся в очередь и создаются,
 * когда доска откроется. Виджет копируется по `widgetId`, поэтому на обеих
 * досках это один и тот же виджет (трансклюзия).
 */
export function copyShapesToBoard(editor: Editor, boardId: string): void {
  const pageId = editor.getCurrentPageId();
  const shapes = editor
    .getSelectedShapes()
    .filter((shape) => shape.parentId === pageId);

  if (!shapes.length) return;

  pendingShapeService.queue(
    boardId,
    shapes.map((shape) => ({
      type: shape.type,
      x: shape.x,
      y: shape.y,
      rotation: shape.rotation,
      props: { ...shape.props },
    }))
  );

  editor.selectNone();
  boardNavigation.openBoard(boardId);
}
