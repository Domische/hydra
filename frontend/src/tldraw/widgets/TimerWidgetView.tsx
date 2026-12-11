import { useEffect, useRef, useState } from "react";
import { useWidgetRecord } from "../../viewmodel/useWidgetRecord";
import { widgetStore } from "../../services/WidgetStoreService";
import type { TimerWidgetData } from "../../model/Widget";
import {
  TIMER_PRESETS_MIN,
  formatDuration,
  parseDurationInput,
  timerRemaining,
} from "./timer";
import { WidgetTitle } from "./WidgetTitle";
import "./widgets.css";

function updateTimer(
  widgetId: string,
  updater: (data: TimerWidgetData) => TimerWidgetData
) {
  widgetStore.update(widgetId, (record) => {
    if (record.data.kind !== "timer") return record;

    return { ...record, data: updater(record.data) };
  });
}

export function TimerWidgetView({ widgetId }: { widgetId: string }) {
  const record = useWidgetRecord(widgetId);
  const [now, setNow] = useState(() => Date.now());
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [draftInvalid, setDraftInvalid] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const data = record?.data.kind === "timer" ? record.data : null;
  const running = data !== null && data.endAt !== null;

  useEffect(() => {
    if (!running) return;

    const interval = window.setInterval(() => setNow(Date.now()), 250);

    return () => window.clearInterval(interval);
  }, [running]);

  useEffect(() => {
    if (!editing) return;

    inputRef.current?.focus();
    inputRef.current?.select();
  }, [editing]);

  if (!record || record.kind !== "timer" || !data) {
    return <div className="hydra-widget hydra-widget--missing">Таймер не найден</div>;
  }

  const remaining = timerRemaining(data, now);
  const finished = remaining === 0 && data.endAt !== null;

  const start = () => {
    // `now` обновляем в момент старта: иначе до первого тика интервала
    // оставшееся время считается от устаревшего `now` и выглядит больше.
    const startedAt = Date.now();

    setNow(startedAt);

    updateTimer(widgetId, (timer) => {
      const base = timer.remainingMs > 0 ? timer.remainingMs : timer.durationMs;

      return { ...timer, remainingMs: base, endAt: startedAt + base };
    });
  };

  const pause = () => {
    const pausedAt = Date.now();

    setNow(pausedAt);

    updateTimer(widgetId, (timer) => ({
      ...timer,
      remainingMs: timerRemaining(timer, pausedAt),
      endAt: null,
    }));
  };

  const reset = () => {
    stopEditing();

    updateTimer(widgetId, (timer) => ({
      ...timer,
      remainingMs: timer.durationMs,
      endAt: null,
    }));
  };

  const applyDuration = (ms: number) =>
    updateTimer(widgetId, (timer) => ({
      ...timer,
      durationMs: ms,
      remainingMs: ms,
      endAt: null,
    }));

  const beginEdit = () => {
    setDraft(formatDuration(remaining));
    setDraftInvalid(false);
    setEditing(true);
  };

  const stopEditing = () => {
    setEditing(false);
    setDraftInvalid(false);
  };

  const commitEdit = (): boolean => {
    const parsed = parseDurationInput(draft);

    if (parsed === null) {
      setDraftInvalid(true);
      return false;
    }

    // Редактирование доступно только на остановленном таймере,
    // поэтому показанное время — это `remainingMs`.
    const changed = parsed !== data.remainingMs;

    stopEditing();

    // Если время не изменили, не трогаем сохранённую длительность.
    if (changed) applyDuration(parsed);

    return true;
  };

  const choosePreset = (minutes: number) => {
    stopEditing();
    applyDuration(minutes * 60_000);
  };

  return (
    <div className="hydra-widget hydra-widget--timer">
      <div className="hydra-widget__header">
        <WidgetTitle widgetId={widgetId} title={record.title} />
        <span className="hydra-widget__badge">таймер</span>
      </div>

      {editing ? (
        <input
          ref={inputRef}
          className={
            draftInvalid
              ? "hydra-timer__display hydra-timer__display-input hydra-timer__display-input--invalid"
              : "hydra-timer__display hydra-timer__display-input"
          }
          value={draft}
          maxLength={8}
          placeholder="мм:сс"
          inputMode="text"
          aria-label="Время таймера"
          aria-invalid={draftInvalid || undefined}
          title="мм:сс или ч:мм:сс. Число без двоеточия — минуты."
          onChange={(event) => {
            setDraft(event.target.value);
            setDraftInvalid(false);
          }}
          onBlur={stopEditing}
          onPointerDown={(event) => event.stopPropagation()}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commitEdit();
            }

            if (event.key === "Escape") {
              event.preventDefault();
              stopEditing();
            }
          }}
        />
      ) : (
        <button
          type="button"
          className={
            finished
              ? "hydra-timer__display hydra-timer__display--button hydra-timer__display--finished"
              : "hydra-timer__display hydra-timer__display--button"
          }
          disabled={running}
          onClick={beginEdit}
          onPointerDown={(event) => event.stopPropagation()}
          title={
            running
              ? undefined
              : "Нажмите, чтобы изменить время. Enter — сохранить, Esc — отмена."
          }
          aria-label={
            running
              ? `Время таймера ${formatDuration(remaining)}`
              : `Время таймера ${formatDuration(remaining)}. Нажмите, чтобы изменить`
          }
        >
          {formatDuration(remaining)}
        </button>
      )}

      <div
        className="hydra-widget__row"
        onPointerDown={(event) => event.stopPropagation()}
      >
        {running ? (
          <button className="hydra-widget__button" onClick={pause} onPointerDown={(event) => event.stopPropagation()}>
            Пауза
          </button>
        ) : (
          <button className="hydra-widget__button" onClick={start} onPointerDown={(event) => event.stopPropagation()}>
            Старт
          </button>
        )}

        <button className="hydra-widget__button" onClick={reset} onPointerDown={(event) => event.stopPropagation()}>
          Сброс
        </button>

        {TIMER_PRESETS_MIN.map((minutes) => (
          <button
            key={minutes}
            className={
              data.durationMs === minutes * 60_000
                ? "hydra-widget__button hydra-widget__button--active"
                : "hydra-widget__button"
            }
            onClick={() => choosePreset(minutes)}
            onPointerDown={(event) => event.stopPropagation()}
          >
            {minutes} мин
          </button>
        ))}
      </div>
    </div>
  );
}
