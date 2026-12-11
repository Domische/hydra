import { useCallback, useEffect, useMemo, useRef } from "react";
import { Tldraw, useEditor } from "tldraw";
import { useValue } from "@tldraw/state-react";
import type { Editor, TLEditorSnapshot } from "tldraw";
import "tldraw/tldraw.css";
import { useBoardStore } from "../viewmodel/useBoardStore";
import { useWidgetPanelStore } from "../viewmodel/useWidgetPanelStore";
import { boardDocumentService } from "../services/BoardDocumentService";
import { applyPendingShapes } from "../services/PendingShapeService";
import { cleanupUnusedWidgets } from "../services/WidgetUsageService";
import {
  applyNoteTheme,
  hydraShapeUtils,
  tldrawAssetUrls,
  tldrawComponents,
  tldrawConfig,
  tldrawOverrides,
} from "../tldraw";
import { WidgetGraphPanel } from "./WidgetGraphPanel";
import "./BoardEditor.css";

const SAVE_DELAY_MS = 400;

// Одна страница на доску: кнопка страниц и пункт «Перенести на страницу»
// в tldraw скрываются, когда `maxPages` равно 1.
const tldrawOptions = { maxPages: 1 };

/**
 * Панель графа виджета открывается вместе с рамкой изменения размера:
 * она следует за выделением ровно одного виджета.
 */
function WidgetPanelSync() {
  const editor = useEditor();
  const widgetId = useValue(
    "hydra-selected-widget",
    () => {
      const shapes = editor.getSelectedShapes();
      const shape = shapes.length === 1 ? shapes[0] : null;
      const id = shape
        ? (shape.props as { widgetId?: unknown }).widgetId
        : null;

      return typeof id === "string" && id ? id : null;
    },
    [editor]
  );

  useEffect(() => {
    if (widgetId) useWidgetPanelStore.getState().open(widgetId);
    else useWidgetPanelStore.getState().close();
  }, [widgetId]);

  return null;
}

export function BoardEditor() {
  const selectedBoardId = useBoardStore(
    (state) => state.selectedBoardId
  );
  const boards = useBoardStore((state) => state.boards);
  const closeWidgetPanel = useWidgetPanelStore((state) => state.close);

  const editorRef = useRef<Editor | null>(null);

  const selectedBoard = boards.find(
    (board) => board.id === selectedBoardId
  );

  const initialSnapshot = useMemo<TLEditorSnapshot | undefined>(
    () =>
      selectedBoardId
        ? boardDocumentService.load(selectedBoardId) ?? undefined
        : undefined,
    [selectedBoardId]
  );

  // Число копий виджетов прямо из открытого документа: файл доски
  // сохраняется с задержкой, поэтому localStorage может отставать.
  const getLiveCounts = useCallback(() => {
    const counts = new Map<string, number>();
    const editor = editorRef.current;

    if (!editor) return counts;

    for (const shape of editor.getCurrentPageShapes()) {
      const widgetId = (shape.props as { widgetId?: unknown }).widgetId;

      if (typeof widgetId === "string" && widgetId) {
        counts.set(widgetId, (counts.get(widgetId) ?? 0) + 1);
      }
    }

    return counts;
  }, []);

  // Граф виджета относится к конкретной доске, поэтому при смене доски
  // панель закрывается.
  useEffect(() => {
    closeWidgetPanel();
  }, [selectedBoardId, closeWidgetPanel]);

  if (!selectedBoardId || !selectedBoard) {
    return (
      <main className="board-editor-empty">
        <h2>Выберите доску</h2>
        <p>Или создайте новую, чтобы начать работу.</p>
      </main>
    );
  }

  const handleMount = (editor: Editor) => {
    editorRef.current = editor;
    applyNoteTheme(editor);

    // Фигуры, скопированные с другой доски, появляются при открытии.
    // Записи виджетов здесь не чистим: snapshot доски ещё не сохранён.
    applyPendingShapes(editor, selectedBoardId);

    let saveTimeout: number | undefined;

    const save = () => {
      boardDocumentService.save(
        selectedBoardId,
        editor.getSnapshot()
      );
      // Виджет живёт, пока стоит хотя бы на одной доске.
      cleanupUnusedWidgets();
    };

    const flushPending = () => {
      if (saveTimeout !== undefined) {
        window.clearTimeout(saveTimeout);
        saveTimeout = undefined;
        save();
      }
    };
    window.addEventListener("beforeunload", flushPending, true);
    const unsubscribe = editor.store.listen(
      () => {
        window.clearTimeout(saveTimeout);
        saveTimeout = window.setTimeout(flushPending, SAVE_DELAY_MS);
      },
      { scope: "document", source: "user" }
    );

    return () => {
      window.removeEventListener("beforeunload", flushPending, true);
      flushPending();
      unsubscribe();
      editorRef.current = null;
    };
  };

  return (
    <main className="board-editor">
      <div className="board-canvas">
        <Tldraw
          key={selectedBoardId}
          snapshot={initialSnapshot}
          onMount={handleMount}
          locale={tldrawConfig.locale}
          colorScheme={tldrawConfig.colorScheme}
          overrides={tldrawOverrides}
          components={tldrawComponents}
          assetUrls={tldrawAssetUrls}
          shapeUtils={hydraShapeUtils}
          options={tldrawOptions}
        >
          <WidgetPanelSync />
        </Tldraw>
      </div>

      <WidgetGraphPanel
        currentBoardId={selectedBoardId}
        getLiveCounts={getLiveCounts}
      />
    </main>
  );
}
