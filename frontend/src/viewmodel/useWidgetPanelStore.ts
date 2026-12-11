import { create } from "zustand";

interface WidgetPanelState {
  /** Виджет, чей граф показан в правой панели. */
  widgetId: string | null;
  isFullscreen: boolean;
  open: (widgetId: string) => void;
  close: () => void;
  setFullscreen: (value: boolean) => void;
}

/** Панель с графом виджета. */
export const useWidgetPanelStore = create<WidgetPanelState>()((set) => ({
  widgetId: null,
  isFullscreen: false,
  // Повторные вызовы не меняют состояние: выделение меняется часто.
  open: (widgetId) =>
    set((state) =>
      state.widgetId === widgetId ? state : { widgetId }
    ),
  close: () =>
    set((state) =>
      state.widgetId === null
        ? state
        : { widgetId: null, isFullscreen: false }
    ),
  setFullscreen: (value) =>
    set((state) =>
      state.isFullscreen === value ? state : { isFullscreen: value }
    ),
}));
