import { useState } from "react";
import { useWidgetRecord } from "../../viewmodel/useWidgetRecord";
import { widgetStore } from "../../services/WidgetStoreService";
import type { TaskListWidgetData } from "../../model/Widget";
import { WidgetTitle } from "./WidgetTitle";
import "./widgets.css";

function updateTasks(
  widgetId: string,
  updater: (data: TaskListWidgetData) => TaskListWidgetData
) {
  widgetStore.update(widgetId, (record) => {
    if (record.data.kind !== "tasks") return record;

    return { ...record, data: updater(record.data) };
  });
}

export function TaskListWidgetView({ widgetId }: { widgetId: string }) {
  const record = useWidgetRecord(widgetId);
  const [draft, setDraft] = useState("");

  if (!record || record.kind !== "tasks" || record.data.kind !== "tasks") {
    return (
      <div className="hydra-widget hydra-widget--missing">Список не найден</div>
    );
  }

  const tasks = record.data.tasks;
  const done = tasks.filter((task) => task.done).length;

  const addTask = () => {
    const text = draft.trim();

    if (!text) return;

    updateTasks(widgetId, (data) => ({
      ...data,
      tasks: [
        ...data.tasks,
        { id: crypto.randomUUID(), text, done: false },
      ],
    }));
    setDraft("");
  };

  const toggleTask = (taskId: string) =>
    updateTasks(widgetId, (data) => ({
      ...data,
      tasks: data.tasks.map((task) =>
        task.id === taskId ? { ...task, done: !task.done } : task
      ),
    }));

  const removeTask = (taskId: string) =>
    updateTasks(widgetId, (data) => ({
      ...data,
      tasks: data.tasks.filter((task) => task.id !== taskId),
    }));

  return (
    <div className="hydra-widget hydra-widget--tasks">
      <div className="hydra-widget__header">
        <WidgetTitle widgetId={widgetId} title={record.title} />
        <span className="hydra-widget__badge">
          {done} / {tasks.length}
        </span>
      </div>

      <ul
        className="hydra-tasks__list"
        onPointerDown={(event) => event.stopPropagation()}
      >
        {tasks.map((task) => (
          <li
            key={task.id}
            className={task.done ? "hydra-tasks__item is-done" : "hydra-tasks__item"}
            data-skip-select
          >
            <label className="hydra-tasks__label" data-skip-select>
              <input
                type="checkbox"
                checked={task.done}
                onChange={() => toggleTask(task.id)}
                onPointerDown={(event) => event.stopPropagation()}
              />
              <span>{task.text}</span>
            </label>

            <button
              className="hydra-tasks__remove"
              onClick={() => removeTask(task.id)}
              title="Удалить задачу"
              aria-label={`Удалить задачу ${task.text}`}
              onPointerDown={(event) => event.stopPropagation()}
            >
              ×
            </button>
          </li>
        ))}
      </ul>

      {tasks.length === 0 && (
        <p className="hydra-tasks__empty">Пока нет задач</p>
      )}

      <div
        className="hydra-widget__row"
        onPointerDown={(event) => event.stopPropagation()}
      >
        <input
          className="hydra-widget__input"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onPointerDown={(event) => event.stopPropagation()}
          onKeyDown={(event) => {
            if (event.key === "Enter") addTask();
          }}
          placeholder="Новая задача"
        />

        <button
          className="hydra-widget__button"
          onClick={addTask}
          onPointerDown={(event) => event.stopPropagation()}
        >
          Добавить
        </button>
      </div>
    </div>
  );
}
