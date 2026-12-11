import { storage } from "./workspaceStorage";

export class LocalStorageAdapter {
  get<T>(key: string): T | null {
    const value = storage.getItem(key);

    if (!value) {
      return null;
    }

    try {
      return JSON.parse(value) as T;
    } catch {
      return null;
    }
  }

  set<T>(key: string, value: T): void {
    storage.setItem(key, JSON.stringify(value));
  }

  remove(key: string): void {
    storage.removeItem(key);
  }
}
