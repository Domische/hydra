
import { storage } from "../adapters/workspaceStorage";
import type { TLEditorSnapshot } from "tldraw";

const storageKey = (boardId: string) =>
  `hydra-board-document:${boardId}`;

type BoardLinkRecord = {
  typeName?: string;
  type?: string;
  props?: {
    boardId?: unknown;
    [key: string]: unknown;
  };
};

export const elementRepository = {
  load(boardId: string): TLEditorSnapshot | null {
    try {
      const raw = storage.getItem(storageKey(boardId));
      return raw ? (JSON.parse(raw) as TLEditorSnapshot) : null;
    } catch {
      return null;
    }
  },

  save(boardId: string, snapshot: TLEditorSnapshot): void {
    storage.setItem(storageKey(boardId), JSON.stringify(snapshot));
  },

  remove(boardId: string): void {
  storage.removeItem(storageKey(boardId));
},

  copy(sourceBoardId: string, targetBoardId: string): void {
    const snapshot = elementRepository.load(sourceBoardId);

    if (!snapshot) return;

    elementRepository.save(targetBoardId, snapshot);
  },

  remapBoardLinks(
    boardId: string,
    boardIdMap: Map<string, string>
  ): void {
    const snapshot = elementRepository.load(boardId);

    if (!snapshot) return;

    const copiedSnapshot = JSON.parse(
      JSON.stringify(snapshot)
    ) as TLEditorSnapshot;

    const document = (
      copiedSnapshot as unknown as {
        document?: {
          store?: Record<string, BoardLinkRecord>;
        };
      }
    ).document;

    for (const record of Object.values(document?.store ?? {})) {
      if (
        record.typeName === "shape" &&
        record.type === "hydra-board-link" &&
        typeof record.props?.boardId === "string"
      ) {
        const newBoardId = boardIdMap.get(
          record.props.boardId
        );

        if (newBoardId) {
          record.props.boardId = newBoardId;
        }
      }
    }

    elementRepository.save(boardId, copiedSnapshot);
  },
};
