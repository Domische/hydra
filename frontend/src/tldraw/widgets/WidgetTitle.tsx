import { useEffect, useRef, useState } from "react";
import { widgetStore } from "../../services/WidgetStoreService";

/**
 * Заголовок виджета. По клику превращается в поле ввода:
 * Enter или потеря фокуса сохраняют новое название, Escape отменяет.
 * Название хранится в общей записи виджета, поэтому меняется
 * сразу на всех досках, где он стоит.
 */
export function WidgetTitle({
  widgetId,
  title,
}: {
  widgetId: string;
  title: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(title);
  const inputRef = useRef<HTMLInputElement>(null);
  const cancelledRef = useRef(false);

  useEffect(() => {
    if (!editing) return;

    inputRef.current?.focus();
    inputRef.current?.select();
  }, [editing]);

  const commit = () => {
    if (cancelledRef.current) {
      cancelledRef.current = false;
      setEditing(false);
      return;
    }

    widgetStore.rename(widgetId, draft);
    setEditing(false);
  };

  if (editing) {
    return (
      <input
        ref={inputRef}
        className="hydra-widget__title-input"
        value={draft}
        aria-label="Название виджета"
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onPointerDown={(event) => event.stopPropagation()}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            inputRef.current?.blur();
          }

          if (event.key === "Escape") {
            event.preventDefault();
            cancelledRef.current = true;
            inputRef.current?.blur();
          }
        }}
      />
    );
  }

  return (
    <button
      type="button"
      className="hydra-widget__title hydra-widget__title--editable"
      title="Нажмите, чтобы изменить название"
      aria-label={`Переименовать виджет «${title}»`}
      onPointerDown={(event) => event.stopPropagation()}
      onClick={() => {
        cancelledRef.current = false;
        setDraft(title);
        setEditing(true);
      }}
    >
      {title}
    </button>
  );
}
