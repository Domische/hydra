import type { TLComponents } from "tldraw";
import { tldrawConfig } from "./config";
import { HydraToolbar } from "./HydraToolbar";
import { HydraContextMenu } from "./HydraContextMenu";
import { HydraStylePanel } from "./StylePanel";

function buildComponents(): TLComponents {
  const disabled: Record<string, null> = {};

  for (const name of tldrawConfig.hiddenComponents) {
    disabled[name] = null;
  }

  return {
    ...(disabled as unknown as TLComponents),
    Toolbar: HydraToolbar,
    ContextMenu: HydraContextMenu,
    StylePanel: HydraStylePanel,
  };
}

/**
 * Компоненты tldraw с учётом конфига.
 *
 * Свой компонент добавляется так:
 *
 * ```tsx
 * export const tldrawComponents: TLComponents = {
 *   ...buildComponents(),
 *   Toolbar: MyToolbar,
 * };
 * ```
 */
export const tldrawComponents = buildComponents();
