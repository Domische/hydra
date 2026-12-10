import { useSyncExternalStore } from "react";
import { widgetStore } from "../services/WidgetStoreService";
import type { WidgetRecord } from "../model/Widget";

/**
 * Подписка на общие данные виджета. Одна и та же запись читается
 * на всех досках, где стоит ссылка на `widgetId`.
 */
export function useWidgetRecord(widgetId: string): WidgetRecord | null {
  return useSyncExternalStore(
    (onChange) => widgetStore.subscribe(widgetId, onChange),
    () => widgetStore.get(widgetId)
  );
}
