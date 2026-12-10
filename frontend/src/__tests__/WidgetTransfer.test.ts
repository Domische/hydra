import { beforeEach, describe, expect, it, vi } from "vitest";
import { widgetStore } from "../services/WidgetStoreService";
import {
  collectUsedWidgetIds,
  cleanupUnusedWidgets,
} from "../services/WidgetUsageService";
import { pendingShapeService } from "../services/PendingShapeService";
import { copyShapesToBoard } from "../services/WidgetCopyService";
import { boardNavigation } from "../services/BoardNavigation";

const timerData = {
  kind: "timer" as const,
  durationMs: 300000,
  remainingMs: 300000,
  endAt: null,
};

function saveBoardWithWidget(boardId: string, widgetId: string) {
  localStorage.setItem(
    `hydra-board-document:${boardId}`,
    JSON.stringify({
      document: {
        store: {
          "shape:one": {
            typeName: "shape",
            type: "hydra-timer",
            props: { w: 320, h: 210, widgetId },
          },
        },
      },
    })
  );
}

describe("widget records lifetime", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("removes a widget record and its index entry", () => {
    const created = widgetStore.create("timer", "Таймер", timerData);
    const listener = vi.fn();

    widgetStore.subscribe(created.widgetId, listener);
    widgetStore.remove(created.widgetId);

    expect(widgetStore.get(created.widgetId)).toBeNull();
    expect(widgetStore.list()).toEqual([]);
    expect(listener).toHaveBeenCalledWith(null);
  });

  it("keeps a widget that stands on another board", () => {
    const used = widgetStore.create("timer", "Нужный", timerData);
    const orphan = widgetStore.create("timer", "Лишний", timerData);

    saveBoardWithWidget("other-board", used.widgetId);

    expect(collectUsedWidgetIds()).toContain(used.widgetId);

    cleanupUnusedWidgets();

    expect(widgetStore.get(used.widgetId)).not.toBeNull();
    expect(widgetStore.get(orphan.widgetId)).toBeNull();
  });

  it("keeps a widget that waits in the copy queue", () => {
    const queued = widgetStore.create("timer", "В очереди", timerData);

    pendingShapeService.queue("target-board", [
      {
        type: "hydra-timer",
        x: 0,
        y: 0,
        rotation: 0,
        props: { w: 320, h: 210, widgetId: queued.widgetId },
      },
    ]);

    cleanupUnusedWidgets();

    expect(widgetStore.get(queued.widgetId)).not.toBeNull();
  });

  it("ignores broken documents and records without widgets", () => {
    const created = widgetStore.create("timer", "Таймер", timerData);

    localStorage.setItem("hydra-board-document:a", "{not-json");
    localStorage.setItem("hydra-board-document:b", JSON.stringify({}));
    localStorage.setItem(
      "hydra-board-document:c",
      JSON.stringify({
        document: {
          store: {
            "shape:doc": { typeName: "document", props: {} },
            "shape:empty": {
              typeName: "shape",
              props: { widgetId: "" },
            },
            "shape:number": {
              typeName: "shape",
              props: { widgetId: 7 },
            },
          },
        },
      })
    );

    expect([...collectUsedWidgetIds()]).toEqual([]);

    cleanupUnusedWidgets();

    expect(widgetStore.get(created.widgetId)).toBeNull();
  });
});

describe("copyShapesToBoard", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("queues the shape with the same widgetId and keeps it here", () => {
    const created = widgetStore.create("timer", "Таймер", timerData);
    const shape = {
      id: "shape:one",
      type: "hydra-timer",
      parentId: "page:page",
      x: 10,
      y: 20,
      rotation: 0,
      props: { w: 320, h: 210, widgetId: created.widgetId },
    };
    const deleteShapes = vi.fn();
    const selectNone = vi.fn();
    const editor = {
      getCurrentPageId: () => "page:page",
      getSelectedShapes: () => [shape],
      deleteShapes,
      selectNone,
    } as unknown as Parameters<typeof copyShapesToBoard>[0];

    copyShapesToBoard(editor, "target-board");

    expect(deleteShapes).not.toHaveBeenCalled();
    expect(selectNone).toHaveBeenCalled();
    expect(pendingShapeService.take("target-board")).toEqual([
      {
        type: "hydra-timer",
        x: 10,
        y: 20,
        rotation: 0,
        props: { w: 320, h: 210, widgetId: created.widgetId },
      },
    ]);
  });

  it("opens the target board right after the copy", () => {
    const opened: string[] = [];
    const unsubscribe = boardNavigation.subscribe((boardId) => {
      opened.push(boardId);
    });
    const editor = {
      getCurrentPageId: () => "page:page",
      getSelectedShapes: () => [
        {
          id: "shape:one",
          type: "hydra-timer",
          parentId: "page:page",
          x: 0,
          y: 0,
          rotation: 0,
          props: { w: 320, h: 210, widgetId: "widget-1" },
        },
      ],
      deleteShapes: vi.fn(),
      selectNone: vi.fn(),
    } as unknown as Parameters<typeof copyShapesToBoard>[0];

    copyShapesToBoard(editor, "target-board");
    unsubscribe();

    expect(opened).toEqual(["target-board"]);
  });

  it("ignores shapes that belong to a frame or a group", () => {
    const editor = {
      getCurrentPageId: () => "page:page",
      getSelectedShapes: () => [
        { id: "shape:child", parentId: "shape:frame", props: {} },
      ],
      deleteShapes: vi.fn(),
      selectNone: vi.fn(),
    } as unknown as Parameters<typeof copyShapesToBoard>[0];

    copyShapesToBoard(editor, "target-board");

    expect(pendingShapeService.take("target-board")).toEqual([]);
  });
});
