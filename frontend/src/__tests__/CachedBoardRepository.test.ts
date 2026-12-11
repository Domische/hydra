import { beforeEach, describe, expect, it } from "vitest";
import type { Board } from "../model/Board";
import { CachedBoardRepository } from "../repositories/CachedBoardRepository";
import type { IBoardRepository } from "../repositories/IBoardRepository";

const board = (id: string, title = "Board"): Board => ({
  id,
  title,
  createdAt: "2026-11-27T10:00:00.000Z",
  updatedAt: "2026-11-27T10:00:00.000Z",
  isFavorite: false,
});

function countingRepository(boards: Board[]) {
  const calls = { getAll: 0 };

  const inner: IBoardRepository = {
    getAll: async () => {
      calls.getAll += 1;
      return [...boards];
    },
    getById: async (id) => boards.find((item) => item.id === id) ?? null,
    save: async (item) => {
      const index = boards.findIndex((saved) => saved.id === item.id);

      if (index >= 0) boards[index] = item;
      else boards.push(item);
    },
    delete: async (id) => {
      const index = boards.findIndex((saved) => saved.id === id);

      if (index >= 0) boards.splice(index, 1);
    },
  };

  return { inner, calls };
}

describe("CachedBoardRepository", () => {
  let calls: { getAll: number };
  let repository: CachedBoardRepository;

  beforeEach(() => {
    const created = countingRepository([board("board-1")]);

    calls = created.calls;
    repository = new CachedBoardRepository(created.inner);
  });

  it("reads the storage once and then serves the cache", async () => {
    await expect(repository.getAll()).resolves.toEqual([board("board-1")]);
    await expect(repository.getAll()).resolves.toEqual([board("board-1")]);

    expect(calls.getAll).toBe(1);
  });

  it("loads the cache from getById", async () => {
    await expect(repository.getById("board-1")).resolves.toEqual(
      board("board-1")
    );
    await expect(repository.getById("unknown")).resolves.toBeNull();

    expect(calls.getAll).toBe(1);
  });

  it("does not cache a save before the first load", async () => {
    await repository.save(board("board-1", "Before"));

    await expect(repository.getById("board-1")).resolves.toEqual(
      board("board-1", "Before")
    );
    expect(calls.getAll).toBe(1);
  });

  it("updates the cache after a save", async () => {
    await repository.getAll();
    await repository.save(board("board-1", "After"));
    await repository.save(board("board-2"));
    await repository.save(board("board-2", "Other"));

    await expect(repository.getAll()).resolves.toEqual([
      board("board-1", "After"),
      board("board-2", "Other"),
    ]);
  });

  it("removes a deleted board from the cache", async () => {
    await repository.getAll();
    await repository.delete("board-1");

    await expect(repository.getAll()).resolves.toEqual([]);
    expect(calls.getAll).toBe(1);
  });
});
