export type WidgetKind = "timer" | "tasks";

export interface TimerWidgetData {
  kind: "timer";
  /** Заданная длительность в миллисекундах. */
  durationMs: number;
  /** Сколько осталось на паузе. Во время работы считается по `endAt`. */
  remainingMs: number;
  /** Время окончания (мс). `null` — таймер на паузе или не запущен. */
  endAt: number | null;
}

export interface TaskItem {
  id: string;
  text: string;
  done: boolean;
}

export interface TaskListWidgetData {
  kind: "tasks";
  tasks: TaskItem[];
}

export type WidgetData = TimerWidgetData | TaskListWidgetData;

/** Общие данные виджета. Хранятся отдельно от snapshot доски. */
export interface WidgetRecord {
  widgetId: string;
  kind: WidgetKind;
  title: string;
  createdAt: string;
  data: WidgetData;
}

/** Краткая запись для списка виджетов (без данных). */
export interface WidgetSummary {
  widgetId: string;
  kind: WidgetKind;
  title: string;
  createdAt: string;
}
