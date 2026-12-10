import { DefaultStylePanel, useEditor } from "tldraw";
import type { Editor, TLUiStylePanelProps } from "tldraw";
import { useValue } from "@tldraw/state-react";

/** Виджеты с трансклюзией: у них нет стилей, кроме прозрачности. */
const isWidgetShape = (shape: { type: string }) =>
  shape.type.startsWith("hydra-") && shape.type !== "hydra-board-link";

const onlyWidgetShapesSelected = (editor: Editor) => {
  const shapes = editor.getSelectedShapes();

  return shapes.length > 0 && shapes.every(isWidgetShape);
};

/** Панель стилей скрыта, когда выделены только виджеты. */
export function HydraStylePanel(props: TLUiStylePanelProps) {
  const editor = useEditor();
  const hide = useValue(
    "hydra-style-panel",
    () => onlyWidgetShapesSelected(editor),
    [editor]
  );

  return hide ? null : <DefaultStylePanel {...props} />;
}
