import { useEffect, useState } from "react";
import { useBoardStore } from "../viewmodel/useBoardStore";
import { useWidgetPanelStore } from "../viewmodel/useWidgetPanelStore";
import { buildWidgetGraph } from "../services/GraphService";
import type { WidgetGraph } from "../services/GraphService";
import { widgetStore } from "../services/WidgetStoreService";
import { ForceGraphView } from "./ForceGraphView";
import type { GraphLink, GraphNode } from "./ForceGraphView";
import "./WidgetGraphPanel.css";

interface WidgetGraphPanelProps {
  currentBoardId: string;
  /** Сколько копий каждого виджета стоит на открытой доске. */
  getLiveCounts: () => Map<string, number>;
}

const kindLabel = { timer: "Таймер", tasks: "Список задач" } as const;

const plural = (count: number, one: string, few: string, many: string) => {
  const mod10 = count % 10;
  const mod100 = count % 100;

  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;

  return many;
};

/** Граф виджета в правой панели: виджет в центре, доски вокруг. */
export function WidgetGraphPanel({
  currentBoardId,
  getLiveCounts,
}: WidgetGraphPanelProps) {
  const widgetId = useWidgetPanelStore((state) => state.widgetId);
  const isFullscreen = useWidgetPanelStore((state) => state.isFullscreen);
  const close = useWidgetPanelStore((state) => state.close);
  const setFullscreen = useWidgetPanelStore((state) => state.setFullscreen);
  const boards = useBoardStore((state) => state.boards);
  const selectBoard = useBoardStore((state) => state.selectBoard);

  const [graph, setGraph] = useState<WidgetGraph | null>(null);

  useEffect(() => {
    if (!widgetId) return;

    const timer = window.setTimeout(() => {
      setGraph(
        buildWidgetGraph(widgetId, boards, {
          boardId: currentBoardId,
          count: getLiveCounts().get(widgetId) ?? 0,
        })
      );
    }, 0);

    return () => window.clearTimeout(timer);
  }, [widgetId, boards, currentBoardId, getLiveCounts]);

  if (!widgetId) return null;

  // Данные прошлого виджета не показываем, пока не прочитаны новые.
  const current = graph && graph.widgetId === widgetId ? graph : null;
  const title = current?.title ?? widgetStore.get(widgetId)?.title ?? "Виджет";

  const nodes: GraphNode[] = current
    ? [
        {
          id: `widget:${current.widgetId}`,
          kind: "widget",
          label: current.title,
          refId: current.widgetId,
          meta: kindLabel[current.kind],
        },
        ...current.placements.map((placement) => ({
          id: `board:${placement.boardId}`,
          kind: "board" as const,
          label: placement.title,
          refId: placement.boardId,
          meta: `${placement.count} ${plural(
            placement.count,
            "копия",
            "копии",
            "копий"
          )}`,
        })),
      ]
    : [];

  const links: GraphLink[] = current
    ? current.placements.map((placement) => ({
        id: `widget:${current.widgetId}|board:${placement.boardId}`,
        source: `widget:${current.widgetId}`,
        target: `board:${placement.boardId}`,
        kind: "widget" as const,
        label: `доска «${placement.title}»`,
      }))
    : [];

  const openBoard = (boardId: string) => {
    selectBoard(boardId);
    close();
  };

  return (
    <aside
      className={`widget-graph-panel ${
        isFullscreen ? "widget-graph-panel--fullscreen" : ""
      }`}
      aria-label="Граф виджета"
    >
      <header className="widget-graph-panel__header">
        <div className="widget-graph-panel__titles">
          <span className="widget-graph-panel__eyebrow">Граф виджета</span>
          <h2>{title}</h2>
          <p>
            {current
              ? current.placements.length === 0
                ? "Ни одной доски"
                : `Стоит на ${current.placements.length} ${plural(
                    current.placements.length,
                    "доске",
                    "досках",
                    "досках"
                  )}`
              : "Загрузка"}
          </p>
        </div>

        <div className="widget-graph-panel__actions">
          <button
            onClick={() => setFullscreen(!isFullscreen)}
            title={isFullscreen ? "Свернуть панель" : "Открыть на весь экран"}
            aria-label={
              isFullscreen ? "Свернуть панель" : "Открыть на весь экран"
            }
          >
            {isFullscreen ? "❐" : "⛶"}
          </button>

          <button onClick={close} title="Закрыть" aria-label="Закрыть">
            ×
          </button>
        </div>
      </header>

      <div className="widget-graph-panel__canvas">
        {current && current.placements.length === 0 ? (
          <div className="widget-graph-panel__empty">
            <span>⏱</span>
            <h3>Пока ни на одной доске</h3>
            <p>Скопируйте виджет на другую доску, и она появится здесь.</p>
          </div>
        ) : (
          <ForceGraphView
            nodes={nodes}
            links={links}
            onOpenBoard={openBoard}
          />
        )}
      </div>

      <p className="widget-graph-panel__hint">
        Нажмите на доску, чтобы открыть её.
      </p>
    </aside>
  );
}
