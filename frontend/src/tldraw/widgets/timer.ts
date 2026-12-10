import type { TimerWidgetData } from "../../model/Widget";

export const TIMER_PRESETS_MIN = [5, 15, 25] as const;

/** Больше суток в таймер не вводим: это защита от опечаток. */
export const MAX_TIMER_MS = 24 * 60 * 60 * 1000;

export function timerRemaining(data: TimerWidgetData, now: number): number {
  if (data.endAt !== null) {
    return Math.max(0, data.endAt - now);
  }

  return Math.max(0, data.remainingMs);
}

export function formatDuration(ms: number): string {
  const totalSeconds = Math.ceil(ms / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (value: number) => String(value).padStart(2, "0");

  return hours > 0
    ? `${hours}:${pad(minutes)}:${pad(seconds)}`
    : `${pad(minutes)}:${pad(seconds)}`;
}

/**
 * Разбирает время, введённое вручную:
 * `10:00` и `1:02:03` — минуты и часы с секундами,
 * `7` и `0.5` — минуты (можно дробные).
 * Возвращает миллисекунды или `null`, если значение некорректно.
 */
export function parseDurationInput(value: string): number | null {
  const raw = value.trim().replace(",", ".");

  if (!raw) return null;

  const parts = raw.split(":");

  if (parts.length > 3) return null;

  const numbers = parts.map((part) => Number(part.trim()));

  if (numbers.some((number) => !Number.isFinite(number) || number < 0)) {
    return null;
  }

  let totalSeconds: number;

  if (parts.length === 1) {
    totalSeconds = numbers[0] * 60;
  } else {
    // В формате с двоеточиями допускаем только целые части.
    if (!parts.every((part) => /^\d+$/.test(part.trim()))) return null;

    if (parts.length === 2) {
      const [minutes, seconds] = numbers;

      if (seconds >= 60) return null;

      totalSeconds = minutes * 60 + seconds;
    } else {
      const [hours, minutes, seconds] = numbers;

      if (minutes >= 60 || seconds >= 60) return null;

      totalSeconds = hours * 3600 + minutes * 60 + seconds;
    }
  }

  const ms = Math.round(totalSeconds * 1000);

  if (ms <= 0 || ms > MAX_TIMER_MS) return null;

  return ms;
}
