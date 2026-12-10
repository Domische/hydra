import type { TLUiAssetUrlOverrides } from "tldraw";
import { getAssetUrlsByImport } from "@tldraw/assets/imports.vite";
import { tldrawConfig } from "./config";
import "./theme.css";

export { TOOL_IDS, tldrawConfig } from "./config";
export type { TldrawAppConfig, TldrawComponentName, TldrawToolId } from "./config";
export { tldrawComponents } from "./components";
export { tldrawOverrides } from "./overrides";
export { applyNoteTheme } from "./theme";
export { hydraShapeUtils } from "./widgets/shapes";

/**
 * Ассеты tldraw отдаются из сборки, а не с `cdn.tldraw.com`:
 * иконки, шрифты, переводы и иконки встраиваемых сервисов.
 * Так интерфейс доски работает без доступа к внешнему CDN.
 * Свои иконки Hydra накладываются поверх стандартных.
 */
const localAssetUrls = getAssetUrlsByImport();

/** Пропсы для `<Tldraw />`, собранные из конфига. */
export const tldrawAssetUrls: TLUiAssetUrlOverrides = {
  ...localAssetUrls,
  icons: { ...localAssetUrls.icons, ...tldrawConfig.icons },
};
