import { beforeEach, describe, expect, it } from "vitest";
import type { Board } from "../model/Board";
import { widgetStore } from "../services/WidgetStoreService";
import {
  buildGeneralGraph,
  buildWidgetGraph,
  buildWidgetList,
} from "../services/GraphService";

const now = new Date().toISOString();

const boards: Board[] = [
  { id: "a", title: "Доска А", createdAt: now, updatedAt: now, isFavorite: false },
  { id: "b", title: "Доска Б", createdAt: now, updatedAt: now, isFavorite: false },
  { id: "c", title: "Доска В", createdAt: now, updatedAt: now, isFavorite: false },
];

function saveBoard(boardId: string, widgetIds: string[]) {
  const store = Object.fromEntries(
    widgetIds.map((widgetId, index) => [
      `shape:${index}`,
      {
        typeName: "shape",
        type: "hydra-timer",
        props: { w: 320, h: 210, widgetId },
      },
    ])
  );

  localStorage.setItem(
    `hydra-board-document:${boardId}`,
    JSON.stringify({ document: { store } })
  );
}

describe("general graph", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("shows widgets and boards as nodes with dashed links", () => {
    const shared = widgetStore.create("timer", "Таймер", {
      kind: "timer",
      durationMs: 1,
      remainingMs: 1,
      endAt: null,
    });

    saveBoard("a", [shared.widgetId]);
    saveBoard("b", [shared.widgetId]);
    saveBoard("c", []);

    const graph = buildGeneralGraph(boards);

    expect(graph.nodes.filter((node) => node.kind === "board")).toHaveLength(3);
    expect(graph.nodes.filter((node) => node.kind === "widget")).toHaveLength(1);
    expect(graph.links).toHaveLength(2);
    expect(graph.links.every((link) => link.kind === "widget")).toBe(true);
    expect(graph.links.map((link) => link.target).sort()).toEqual([
      "board:a",
      "board:b",
    ]);
  });

  it("reads board links from board link shapes", () => {
    saveBoard("a", []);
    saveBoard("b", []);

    localStorage.setItem(
      "hydra-board-document:a",
      JSON.stringify({
        document: {
          store: {
            "shape:link": {
              typeName: "shape",
              type: "hydra-board-link",
              props: { boardId: "b", title: "Доска Б" },
            },
          },
        },
      })
    );

    const graph = buildGeneralGraph(boards);
    const boardLink = graph.links.find((link) => link.kind === "link");

    expect(boardLink).toBeDefined();
    expect(boardLink?.source).toBe("board:a");
    expect(boardLink?.target).toBe("board:b");
    expect(graph.links.filter((link) => link.kind === "link")).toHaveLength(1);
  });

  it("does not duplicate a board link from two shapes", () => {
    saveBoard("a", []);
    saveBoard("b", []);

    localStorage.setItem(
      "hydra-board-document:a",
      JSON.stringify({
        document: {
          store: {
            "shape:ab": {
              typeName: "shape",
              type: "hydra-board-link",
              props: { boardId: "b", title: "Доска Б" },
            },
          },
        },
      })
    );
    localStorage.setItem(
      "hydra-board-document:b",
      JSON.stringify({
        document: {
          store: {
            "shape:ba": {
              typeName: "shape",
              type: "hydra-board-link",
              props: { boardId: "a", title: "Доска А" },
            },
          },
        },
      })
    );

    const graph = buildGeneralGraph(boards);
    const boardLinks = graph.links.filter((link) => link.kind === "link");

    expect(boardLinks).toHaveLength(1);
  });

  it("limits a project graph to its boards and placed widgets", () => {
    const onA = widgetStore.create("timer", "Таймер А", {
      kind: "timer",
      durationMs: 1,
      remainingMs: 1,
      endAt: null,
    });
    const onC = widgetStore.create("timer", "Таймер В", {
      kind: "timer",
      durationMs: 1,
      remainingMs: 1,
      endAt: null,
    });

    saveBoard("a", [onA.widgetId]);
    saveBoard("b", []);
    saveBoard("c", [onC.widgetId]);

    localStorage.setItem(
      "hydra-board-document:a",
      JSON.stringify({
        document: {
          store: {
            "shape:widget": {
              typeName: "shape",
              type: "hydra-timer",
              props: { widgetId: onA.widgetId },
            },
            "shape:link": {
              typeName: "shape",
              type: "hydra-board-link",
              props: { boardId: "c", title: "Доска В" },
            },
          },
        },
      })
    );

    const projectBoards = boards.filter((board) => board.id !== "c");
    const graph = buildGeneralGraph(projectBoards, {
      includeUnplacedWidgets: false,
    });

    expect(graph.nodes.filter((node) => node.kind === "board")).toHaveLength(2);
    expect(graph.nodes.filter((node) => node.kind === "widget")).toEqual([
      expect.objectContaining({ refId: onA.widgetId }),
    ]);
    expect(graph.links.filter((link) => link.kind === "link")).toHaveLength(0);
  });
});

describe("widget graph", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("lists the boards where the widget stands", () => {
    const shared = widgetStore.create("timer", "Таймер", {
      kind: "timer",
      durationMs: 1,
      remainingMs: 1,
      endAt: null,
    });

    saveBoard("a", [shared.widgetId, shared.widgetId]);
    saveBoard("b", [shared.widgetId]);

    const graph = buildWidgetGraph(shared.widgetId, boards);

    expect(graph.title).toBe("Таймер");
    expect(graph.placements).toEqual([
      { boardId: "a", title: "Доска А", count: 2 },
      { boardId: "b", title: "Доска Б", count: 1 },
    ]);

    const list = buildWidgetList();

    expect(list[0].boardCount).toBe(2);
    expect(list[0].copyCount).toBe(3);
  });

  it("adds and removes a live count from the open board", () => {
    const widget = widgetStore.create("timer", "Таймер", {
      kind: "timer",
      durationMs: 1,
      remainingMs: 1,
      endAt: null,
    });

    saveBoard("a", [widget.widgetId]);

    const added = buildWidgetGraph(widget.widgetId, boards, {
      boardId: "b",
      count: 2,
    });

    expect(added.placements).toEqual([
      { boardId: "a", title: "Доска А", count: 1 },
      { boardId: "b", title: "Доска Б", count: 2 },
    ]);

    const removed = buildWidgetGraph(widget.widgetId, boards, {
      boardId: "a",
      count: 0,
    });

    expect(removed.placements).toEqual([]);
  });

  it("falls back for an unknown widget", () => {
    const graph = buildWidgetGraph("missing", boards);

    expect(graph).toEqual({
      widgetId: "missing",
      title: "Виджет",
      kind: "timer",
      placements: [],
    });
  });

  it("lists a widget that stands nowhere", () => {
    const widget = widgetStore.create("tasks", "Задачи", {
      kind: "tasks",
      tasks: [],
    });

    expect(buildWidgetList()).toEqual([
      {
        widgetId: widget.widgetId,
        title: "Задачи",
        kind: "tasks",
        boardCount: 0,
        copyCount: 0,
      },
    ]);
  });

  it("marks a board without widgets", () => {
    saveBoard("a", []);

    const graph = buildGeneralGraph(boards);
    const node = graph.nodes.find((item) => item.refId === "a");

    expect(node?.meta).toBe("без виджетов");
  });

  it("counts a widget that waits in the copy queue", () => {
    localStorage.setItem(
      "hydra-pending-shapes:a",
      JSON.stringify([
        { typeName: "shape", type: "hydra-timer", props: { widgetId: "w" } },
      ])
    );

    const counts = buildWidgetList();

    expect(counts).toEqual([]);

    const links = buildGeneralGraph(boards).links;

    expect(links).toEqual([
      expect.objectContaining({
        source: "widget:w",
        target: "board:a",
        kind: "widget",
      }),
    ]);
    expect(
      buildWidgetGraph("w", boards).placements
    ).toEqual([{ boardId: "a", title: "Доска А", count: 1 }]);
  });

  it("reads a board link from the copy queue", () => {
    saveBoard("a", []);
    saveBoard("b", []);

    localStorage.setItem(
      "hydra-pending-shapes:a",
      JSON.stringify([
        {
          typeName: "shape",
          type: "hydra-board-link",
          props: { boardId: "b" },
        },
      ])
    );

    const links = buildGeneralGraph(boards).links.filter(
      (link) => link.kind === "link"
    );

    expect(links).toHaveLength(1);
    expect(links[0].source).toBe("board:a");
    expect(links[0].target).toBe("board:b");
  });

  it("skips links to itself and to unknown boards", () => {
    saveBoard("a", []);

    localStorage.setItem(
      "hydra-board-document:a",
      JSON.stringify({
        document: {
          store: {
            "shape:1": {
              typeName: "shape",
              type: "hydra-board-link",
              props: { boardId: "a" },
            },
            "shape:2": {
              typeName: "shape",
              type: "hydra-board-link",
              props: { boardId: "unknown" },
            },
            "shape:3": {
              typeName: "shape",
              type: "hydra-board-link",
              props: { boardId: 5 },
            },
          },
        },
      })
    );
    localStorage.setItem(
      "hydra-board-document:unknown",
      JSON.stringify({
        document: {
          store: {
            "shape:4": {
              typeName: "shape",
              type: "hydra-board-link",
              props: { boardId: "a" },
            },
          },
        },
      })
    );

    expect(buildGeneralGraph(boards).links).toEqual([]);
  });

  it("uses a placeholder title for a widget without a record", () => {
    localStorage.setItem(
      "hydra-board-document:a",
      JSON.stringify({
        document: {
          store: {
            "shape:lost": {
              typeName: "shape",
              type: "hydra-timer",
              props: { widgetId: "lost-widget" },
            },
          },
        },
      })
    );

    const graph = buildGeneralGraph(boards);

    expect(graph.nodes.every((node) => node.kind === "board")).toBe(true);
    expect(graph.links[0].label).toBe("Виджет «Виджет»");
  });

  it("ignores broken documents and queues", () => {
    localStorage.setItem("hydra-board-document:a", "{not-json");
    localStorage.setItem("hydra-board-document:b", JSON.stringify({}));
    localStorage.setItem("hydra-pending-shapes:c", "{not-json");
    localStorage.setItem("hydra-pending-shapes:d", JSON.stringify({}));
    localStorage.setItem(
      "hydra-pending-shapes:e",
      JSON.stringify([{ typeName: "shape", props: { widgetId: "" } }])
    );

    const graph = buildGeneralGraph(boards);

    expect(graph.nodes.every((node) => node.kind === "board")).toBe(true);
    expect(graph.links).toEqual([]);
    expect(buildWidgetList()).toEqual([]);
  });
});
