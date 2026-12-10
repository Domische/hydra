import { HTMLContainer, useEditor } from "tldraw";
import type { TLShapeId } from "tldraw";
import type { ReactNode } from "react";

/**
 * Клик по телу виджета выделяет его: вместе с рамкой изменения
 * размера открывается панель графа. Клики по кнопкам, полям ввода
 * и кликабельным зонам виджета (заголовок, цифры таймера, задачи,
 * иконка/текст ссылки) не выделяют виджет, чтобы не мешать им.
 */
export function WidgetBody({
  shapeId,
  children,
}: {
  shapeId: TLShapeId;
  children: ReactNode;
}) {
  const editor = useEditor();

  return (
    <HTMLContainer
      style={{ pointerEvents: "all" }}
      onPointerDownCapture={(event) => {
        if (event.button !== 0) return;

        // Клики по интерактивным элементам внутри виджета
        // (кнопки, инпуты, и кликабельным зонам) не выделяют фигуру.
        const target = event.target as HTMLElement | null;

        if (
          target &&
          target.closest(
            "button, input, select, textarea, [data-skip-select], .hydra-board-link__icon, .hydra-board-link__text"
          )
        )
          return;

        editor.select(shapeId);
      }}
    >
      {children}
    </HTMLContainer>
  );
}
