import { useEffect, useMemo, useState } from "react";
import { useBoardStore } from "../viewmodel/useBoardStore";
import { buildGeneralGraph } from "../services/GraphService";
import type { GeneralGraph } from "../services/GraphService";
import { ForceGraphView } from "./ForceGraphView";
import "./Graph.css";

interface GraphProps {
  onOpenBoard: (boardId: string) => void;
  /** Если задан — в графе только доски этого проекта. */
  projectId?: string;
}

const plural = (count: number, one: string, few: string, many: string) => {
  const mod10 = count % 10;
  const mod100 = count % 100;

  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;

  return many;
};

const GENERAL_DESCRIPTION =
  "Доски и виджеты в одном поле. Виджет соединён пунктиром с каждой " +
  "доской, где он стоит. Доски соединены фигурами «Ссылка на доску».";

export function Graph({ onOpenBoard, projectId }: GraphProps) {
  const allBoards = useBoardStore((state) => state.boards);
  const boards = useMemo(
    () =>
      projectId
        ? allBoards.filter((board) => board.projectId === projectId)
        : allBoards,
    [allBoards, projectId]
  );

  // Данные читаются в эффекте, а не при отрисовке: доска при уходе
  // с неё успевает сохранить документ, и граф видит свежие связи.
  const [graph, setGraph] = useState<GeneralGraph>({
    nodes: [],
    links: [],
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setGraph(
        buildGeneralGraph(boards, {
          // В графе проекта не показываем виджеты из других проектов.
          includeUnplacedWidgets: !projectId,
        })
      );
    }, 0);

    return () => window.clearTimeout(timer);
  }, [boards, projectId]);

  const isProjectGraph = Boolean(projectId);
  const boardCount = graph.nodes.filter((node) => node.kind === "board").length;
  const widgetCount = graph.nodes.length - boardCount;
  const linkCount = graph.links.filter((link) => link.kind === "link").length;

  return (
    <div className="graph-page">
      <header className="graph-header">
        <div>
          <h1>{isProjectGraph ? "Граф связей проекта" : "Граф связей"}</h1>
          <p>
            {isProjectGraph
              ? "Доски и виджеты проекта. Виджет соединён пунктиром с досками, где он стоит, а доски — фигурами «Ссылка на доску»."
              : GENERAL_DESCRIPTION}
          </p>
        </div>

        <div className="graph-legend">
          <span className="graph-legend__item graph-legend__item--board">
            Доски <b>{boardCount}</b>
          </span>
          <span className="graph-legend__item graph-legend__item--widget">
            Виджеты <b>{widgetCount}</b>
          </span>
          <span className="graph-legend__item graph-legend__item--link">
            Связи досок <b>{linkCount}</b>
          </span>
        </div>
      </header>

      <section className="graph-canvas-wrap">
        {graph.nodes.length === 0 ? (
          <div className="graph-empty">
            <span>▦</span>
            <h2>
              {isProjectGraph ? "В проекте пока нет досок" : "Пока нет досок"}
            </h2>
            <p>
              {isProjectGraph
                ? "Создайте доску в проекте, чтобы она появилась в графе."
                : "Создайте доску, чтобы она появилась в графе."}
            </p>
          </div>
        ) : (
          <ForceGraphView
            nodes={graph.nodes.map((node) => ({
              id: node.id,
              kind: node.kind,
              label: node.label,
              refId: node.refId,
              meta: node.meta,
            }))}
            links={graph.links.map((link) => ({
              id: link.id,
              source: link.source,
              target: link.target,
              kind: link.kind,
              label: link.label,
            }))}
            onOpenBoard={onOpenBoard}
          />
        )}
      </section>

      <p className="graph-hint">
        {widgetCount} {plural(widgetCount, "виджет", "виджета", "виджетов")} ·{" "}
        {graph.links.length} {plural(graph.links.length, "связь", "связи", "связей")}.
        Нажмите на доску, чтобы открыть её.
      </p>
    </div>
  );
}
