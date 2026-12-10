import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Editor } from "tldraw";
import {
  applyPendingShapes,
  pendingShapeService,
} from "../services/PendingShapeService";

const shape = {
  type: "hydra-timer",
  x: 10,
  y: 20,
  rotation: 0,
  props: { w: 320, h: 210, widgetId: "widget-1" },
};

function fakeEditor(options: { disposed?: boolean } = {}) {
  const createShapes = vi.fn();

  const editor = {
    timers: {
      requestAnimationFrame: (callback: () => void) => {
        callback();
        return 0;
      },
    },
    isDisposed: options.disposed ?? false,
    createShapes,
  } as unknown as Editor;

  return { editor, createShapes };
}

describe("pendingShapeService", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("keeps an empty queue without writing to storage", () => {
    pendingShapeService.queue("board-1", []);

    expect(localStorage.getItem("hydra-pending-shapes:board-1")).toBeNull();
    expect(pendingShapeService.list("board-1")).toEqual([]);
  });

  it("returns queued shapes and removes them with take", () => {
    pendingShapeService.queue("board-1", [shape]);

    expect(pendingShapeService.list("board-1")).toEqual([shape]);
    expect(pendingShapeService.take("board-1")).toEqual([shape]);
    expect(pendingShapeService.list("board-1")).toEqual([]);
  });

  it("clears a queue", () => {
    pendingShapeService.queue("board-1", [shape]);

    pendingShapeService.clear("board-1");

    expect(pendingShapeService.list("board-1")).toEqual([]);
  });

  it("ignores a broken queue", () => {
    localStorage.setItem("hydra-pending-shapes:broken", "{not-json");
    localStorage.setItem("hydra-pending-shapes:object", JSON.stringify({}));

    expect(pendingShapeService.list("broken")).toEqual([]);
    expect(pendingShapeService.list("object")).toEqual([]);
  });

  it("collects widget ids from the queue only", () => {
    const used = new Set<string>();

    localStorage.setItem("other-key", "{}");
    localStorage.setItem(
      "hydra-pending-shapes:board-1",
      JSON.stringify([
        shape,
        { type: "hydra-tasklist", props: { widgetId: 42 } },
        { type: "hydra-tasklist", props: {} },
      ])
    );

    pendingShapeService.collectWidgetIds(used);

    expect([...used]).toEqual(["widget-1"]);
  });
});

describe("applyPendingShapes", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("creates the queued shapes and clears the queue", () => {
    const { editor, createShapes } = fakeEditor();

    pendingShapeService.queue("board-1", [shape]);
    applyPendingShapes(editor, "board-1");

    expect(createShapes).toHaveBeenCalledTimes(1);
    expect(createShapes.mock.calls[0][0]).toEqual([
      expect.objectContaining({
        type: "hydra-timer",
        x: 10,
        y: 20,
        rotation: 0,
        props: shape.props,
      }),
    ]);
    expect(pendingShapeService.list("board-1")).toEqual([]);
  });

  it("does nothing without a queue", () => {
    const { editor, createShapes } = fakeEditor();

    applyPendingShapes(editor, "board-1");

    expect(createShapes).not.toHaveBeenCalled();
  });

  it("does nothing when the editor is disposed", () => {
    const { editor, createShapes } = fakeEditor({ disposed: true });

    pendingShapeService.queue("board-1", [shape]);
    applyPendingShapes(editor, "board-1");

    expect(createShapes).not.toHaveBeenCalled();
    expect(pendingShapeService.list("board-1")).toEqual([shape]);
  });
});
