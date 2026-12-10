import {
  DefaultContextMenu,
  DefaultContextMenuContent,
  TldrawUiMenuGroup,
  TldrawUiMenuItem,
  TldrawUiMenuSubmenu,
  useEditor,
  useValue,
} from "tldraw";
import { useBoardStore } from "../viewmodel/useBoardStore";
import { copyShapesToBoard } from "../services/WidgetCopyService";
import { createBoardLinkShape } from "./widgets/createWidget";

/** Стандартное контекстное меню плюс копирование на доску и ссылка на доску. */
export function HydraContextMenu() {
  return (
    <DefaultContextMenu>
      <DefaultContextMenuContent />
      <CopyToBoardMenu />
      <InsertBoardLinkMenu />
    </DefaultContextMenu>
  );
}

function useTargetBoards() {
  const boards = useBoardStore((state) => state.boards);
  const selectedBoardId = useBoardStore((state) => state.selectedBoardId);

  return boards.filter((board) => board.id !== selectedBoardId);
}

/**
 * Копирует выделенные фигуры на выбранную доску и сразу открывает её.
 * Виджеты копируются по `widgetId`, поэтому на обеих досках это один
 * и тот же виджет.
 */
function CopyToBoardMenu() {
  const editor = useEditor();
  const boards = useTargetBoards();
  const selectedCount = useValue(
    "selected shapes",
    () => editor.getSelectedShapes().length,
    [editor]
  );

  if (!selectedCount || !boards.length) return null;

  return (
    <TldrawUiMenuGroup id="hydra-copy-to-board">
      <TldrawUiMenuSubmenu
        id="hydra-copy-to-board-menu"
        label="context-menu.hydra-copy-to-board"
        size="small"
      >
        {boards.map((board) => (
          <TldrawUiMenuItem
            key={board.id}
            id={`hydra-copy-to-board-${board.id}`}
            label={board.title}
            onSelect={() => copyShapesToBoard(editor, board.id)}
          />
        ))}
      </TldrawUiMenuSubmenu>
    </TldrawUiMenuGroup>
  );
}

function InsertBoardLinkMenu() {
  const editor = useEditor();
  const boards = useTargetBoards();

  if (!boards.length) return null;

  const point = editor.inputs.getCurrentPagePoint();

  return (
    <TldrawUiMenuGroup id="hydra-board-link">
      <TldrawUiMenuSubmenu
        id="hydra-board-link-menu"
        label="context-menu.hydra-board-link"
        size="small"
      >
        {boards.map((board) => (
          <TldrawUiMenuItem
            key={board.id}
            id={`hydra-board-link-${board.id}`}
            label={board.title}
            onSelect={() =>
              createBoardLinkShape(editor, board, { x: point.x, y: point.y })
            }
          />
        ))}
      </TldrawUiMenuSubmenu>
    </TldrawUiMenuGroup>
  );
}
