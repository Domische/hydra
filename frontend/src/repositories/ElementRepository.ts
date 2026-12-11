import { storage } from "../adapters/workspaceStorage";
import type { TLEditorSnapshot } from "tldraw";

const storageKey = (boardId: string) => `hydra-board-document:${boardId}`;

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

  copy(sourceBoardId: string, targetBoardId: string): void {
    const snapshot = elementRepository.load(sourceBoardId);

    if (!snapshot) return;

    elementRepository.save(targetBoardId, snapshot);
  },
};
