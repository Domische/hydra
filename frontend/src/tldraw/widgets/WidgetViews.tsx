import { useEditor } from "tldraw";
import type { TLShapeId } from "tldraw";
import { TaskListWidgetView } from "./TaskListWidgetView";
import { TimerWidgetView } from "./TimerWidgetView";
import { useWidgetRecord } from "../../viewmodel/useWidgetRecord";
import { useBoardStore } from "../../viewmodel/useBoardStore";
import { boardNavigation } from "../../services/BoardNavigation";
import "./widgets.css";

export function WidgetRefView({ widgetId }: { widgetId: string }) {
  const record = useWidgetRecord(widgetId);

  if (!record) {
    return (
      <div className="hydra-widget hydra-widget--missing">
        Виджет не найден
      </div>
    );
  }

  return record.kind === "timer" ? (
    <TimerWidgetView widgetId={widgetId} />
  ) : (
    <TaskListWidgetView widgetId={widgetId} />
  );
}

export function BoardLinkView({
  shapeId,
  boardId,
}: {
  shapeId: TLShapeId;
  boardId: string;
}) {
  const editor = useEditor();
  const boards = useBoardStore((state) => state.boards);
  const selectedBoardId = useBoardStore((state) => state.selectedBoardId);
  const board = boards.find((item) => item.id === boardId);

  // Не настроенная ссылка: выбор доски вместо перехода.
  // Фигура остаётся перетаскиваемой: tldraw получает pointerdown на
  // фоне вокруг иконки/текста и начинает перетаскивание.
  if (!board) {
    const targets = boards.filter((item) => item.id !== selectedBoardId);

    return (
      <div className="hydra-board-link hydra-board-link--picker">
        <span
          className="hydra-board-link__icon"
          onPointerDown={(event) => event.stopPropagation()}
        >
          ▦
        </span>

        <span
          className="hydra-board-link__text"
          onPointerDown={(event) => event.stopPropagation()}
        >
          <span className="hydra-board-link__hint">
            {targets.length > 0
              ? "Выберите доску для ссылки"
              : "Нет других досок"}
          </span>

          {targets.length > 0 && (
            <select
              className="hydra-board-link__select"
              value=""
              aria-label="Доска для ссылки"
              onPointerDown={(event) => event.stopPropagation()}
              onChange={(event) => {
                const target = targets.find(
                  (item) => item.id === event.target.value
                );

                if (!target) return;

                editor.updateShape({
                  id: shapeId,
                  type: "hydra-board-link",
                  props: { boardId: target.id, title: target.title },
                });
              }}
            >
              <option value="" disabled>
                Доска…
              </option>

              {targets.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title}
                </option>
              ))}
            </select>
          )}
        </span>
      </div>
    );
  }

  // Настроенная ссылка: переход только по иконке и тексту.
  // Остальная площадь фигуры доступна для перетаскивания.
  return (
    <div className="hydra-board-link">
      <span
        className="hydra-board-link__action"
        title={`Открыть доску «${board.title}»`}
      >
        <span
          className="hydra-board-link__icon"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => boardNavigation.openBoard(board.id)}
          aria-hidden="true"
        >
          ▦
        </span>

        <span
          className="hydra-board-link__text"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={() => boardNavigation.openBoard(board.id)}
        >
          <span className="hydra-board-link__title">{board.title}</span>
          <span className="hydra-board-link__hint">Ссылка на доску</span>
        </span>
      </span>
    </div>
  );
}
