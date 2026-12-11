import {
  ArrowDownToolbarItem,
  ArrowLeftToolbarItem,
  ArrowRightToolbarItem,
  ArrowToolbarItem,
  ArrowUpToolbarItem,
  AssetToolbarItem,
  CheckBoxToolbarItem,
  CloudToolbarItem,
  DefaultToolbar,
  DiamondToolbarItem,
  DrawToolbarItem,
  EllipseToolbarItem,
  EraserToolbarItem,
  FrameToolbarItem,
  HandToolbarItem,
  HeartToolbarItem,
  HexagonToolbarItem,
  HighlightToolbarItem,
  LaserToolbarItem,
  LineToolbarItem,
  NoteToolbarItem,
  OvalToolbarItem,
  RectangleToolbarItem,
  RhombusToolbarItem,
  SelectToolbarItem,
  StarToolbarItem,
  TextToolbarItem,
  TldrawUiMenuGroup,
  ToolbarItem,
  TriangleToolbarItem,
  XBoxToolbarItem,
} from "tldraw";
import { WIDGET_TOOL_IDS } from "./config";

/**
 * Стандартная панель tldraw плюс инструменты Hydra.
 * Все виджеты Hydra собраны в одну группу. В разметке она идёт после
 * стрелки, а на экране всегда показывается последней (перенос по order
 * в BoardEditor.css). Так группа целиком остаётся в видимой части панели.
 */
export function HydraToolbar() {
  return (
    <DefaultToolbar minItems={8} maxItems={12} maxSizePx={760}>
      <SelectToolbarItem />
      <HandToolbarItem />
      <DrawToolbarItem />
      <EraserToolbarItem />
      <ArrowToolbarItem />

      <TldrawUiMenuGroup id="hydra-widgets">
        <ToolbarItem tool={WIDGET_TOOL_IDS.boardLink} />
        <ToolbarItem tool={WIDGET_TOOL_IDS.timer} />
        <ToolbarItem tool={WIDGET_TOOL_IDS.tasks} />
      </TldrawUiMenuGroup>

      <TextToolbarItem />
      <NoteToolbarItem />
      <AssetToolbarItem />
      <RectangleToolbarItem />
      <EllipseToolbarItem />
      <TriangleToolbarItem />
      <DiamondToolbarItem />
      <HexagonToolbarItem />
      <OvalToolbarItem />
      <RhombusToolbarItem />
      <StarToolbarItem />
      <CloudToolbarItem />
      <HeartToolbarItem />
      <XBoxToolbarItem />
      <CheckBoxToolbarItem />
      <ArrowLeftToolbarItem />
      <ArrowUpToolbarItem />
      <ArrowDownToolbarItem />
      <ArrowRightToolbarItem />
      <LineToolbarItem />
      <HighlightToolbarItem />
      <LaserToolbarItem />
      <FrameToolbarItem />
    </DefaultToolbar>
  );
}
