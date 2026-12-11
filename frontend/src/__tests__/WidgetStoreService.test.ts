import { beforeEach, describe, expect, it, vi } from "vitest";
import { widgetStore } from "../services/WidgetStoreService";

const tasksData = {
  kind: "tasks" as const,
  tasks: [{ id: "task-1", text: "Проверить трансклюзию", done: false }],
};

describe("widgetStore", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("creates a widget and returns it from get", () => {
    const created = widgetStore.create("tasks", "Мои задачи", tasksData);

    expect(widgetStore.get(created.widgetId)).toEqual(created);
  });

  it("keeps data for the same widgetId across boards", () => {
    const created = widgetStore.create("tasks", "Мои задачи", tasksData);

    widgetStore.update(created.widgetId, (record) => ({
      ...record,
      data: {
        kind: "tasks",
        tasks: [{ id: "task-1", text: "Проверить трансклюзию", done: true }],
      },
    }));

    const shared = widgetStore.get(created.widgetId);

    expect(shared?.data).toMatchObject({
      tasks: [{ done: true }],
    });
  });

  it("notifies subscribers and supports unsubscribe", () => {
    const created = widgetStore.create("timer", "Таймер", {
      kind: "timer",
      durationMs: 300000,
      remainingMs: 300000,
      endAt: null,
    });
    const listener = vi.fn();
    const unsubscribe = widgetStore.subscribe(created.widgetId, listener);

    widgetStore.save({ ...created, title: "Новый таймер" });
    unsubscribe();
    widgetStore.save({ ...created, title: "Ещё один" });

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0][0].title).toBe("Новый таймер");
  });

  it("lists widgets with updated titles", () => {
    const created = widgetStore.create("timer", "Таймер", {
      kind: "timer",
      durationMs: 300000,
      remainingMs: 300000,
      endAt: null,
    });

    widgetStore.save({ ...created, title: "Обратный отсчёт" });

    expect(widgetStore.list()).toEqual([
      expect.objectContaining({
        widgetId: created.widgetId,
        title: "Обратный отсчёт",
      }),
    ]);
  });

  it("renames a widget and trims the title", () => {
    const created = widgetStore.create("timer", "Таймер", {
      kind: "timer",
      durationMs: 300000,
      remainingMs: 300000,
      endAt: null,
    });

    const renamed = widgetStore.rename(created.widgetId, "  Помодоро  ");

    expect(renamed?.title).toBe("Помодоро");
    expect(widgetStore.get(created.widgetId)?.title).toBe("Помодоро");
    expect(widgetStore.list()[0].title).toBe("Помодоро");
  });

  it("does not rename a widget to an empty title", () => {
    const created = widgetStore.create("tasks", "Список задач", tasksData);

    expect(widgetStore.rename(created.widgetId, "   ")).toBeNull();
    expect(widgetStore.get(created.widgetId)?.title).toBe("Список задач");
  });

  it("returns null for an unknown widget", () => {
    expect(widgetStore.get("unknown")).toBeNull();
    expect(widgetStore.update("unknown", (record) => record)).toBeNull();
  });

  it("reacts to storage events from another tab", () => {
    const created = widgetStore.create("tasks", "Мои задачи", tasksData);
    const listener = vi.fn();

    widgetStore.subscribe(created.widgetId, listener);

    window.dispatchEvent(
      new StorageEvent("storage", {
        key: `hydra-widget:${created.widgetId}`,
        newValue: JSON.stringify({ ...created, title: "Из другой вкладки" }),
      })
    );

    expect(listener).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Из другой вкладки" })
    );
  });
});
