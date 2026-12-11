type BoardListener = (boardId: string) => void;

const listeners = new Set<BoardListener>();

/**
 * Переход между досками из фигур tldraw. Фигура не знает про React-состояние
 * приложения, поэтому только сообщает, какую доску нужно открыть.
 */
export const boardNavigation = {
  subscribe(listener: BoardListener): () => void {
    listeners.add(listener);

    return () => {
      listeners.delete(listener);
    };
  },

  openBoard(boardId: string): void {
    for (const listener of listeners) {
      listener(boardId);
    }
  },
};
