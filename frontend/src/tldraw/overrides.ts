import type { TLUiOverrides } from "tldraw";
import { WIDGET_TOOL_IDS, tldrawConfig } from "./config";
import {
  createBoardLinkShape,
  createWidgetShape,
} from "./widgets/createWidget";

/** Убирает из UI выключенные в конфиге инструменты. */
export const tldrawOverrides: TLUiOverrides = {
  tools(editor, tools) {
    for (const toolId of tldrawConfig.hiddenTools) {
      delete tools[toolId];
    }

    tools[WIDGET_TOOL_IDS.timer] = {
      id: WIDGET_TOOL_IDS.timer,
      label: "tool.hydra-timer",
      icon: "hydra-timer",
      onSelect() {
        createWidgetShape(editor, "timer");
        editor.setCurrentTool("select");
      },
    };

    tools[WIDGET_TOOL_IDS.tasks] = {
      id: WIDGET_TOOL_IDS.tasks,
      label: "tool.hydra-tasklist",
      icon: "hydra-tasklist",
      onSelect() {
        createWidgetShape(editor, "tasks");
        editor.setCurrentTool("select");
      },
    };

    // Ссылка на доску создаётся без цели: доску выбирают прямо в фигуре.
    tools[WIDGET_TOOL_IDS.boardLink] = {
      id: WIDGET_TOOL_IDS.boardLink,
      label: "tool.hydra-board-link",
      icon: "hydra-board-link",
      onSelect() {
        createBoardLinkShape(editor);
        editor.setCurrentTool("select");
      },
    };

    return tools;
  },

  translations: tldrawConfig.translations,
};
