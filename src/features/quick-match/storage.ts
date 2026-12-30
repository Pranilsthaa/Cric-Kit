import { checkRevision, type QuickMatch } from "./match";

const table = "matches";

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("cric-kit-quick-matches", 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore(table, { keyPath: "id" });
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

// Report success only once the whole transaction commits, including any write.
async function transact<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
  change?: (value: T, store: IDBObjectStore) => void,
): Promise<T> {
  const db = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(table, mode);
      const store = tx.objectStore(table);
      const request = run(store);
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error ?? new Error("Storage unavailable."));
      request.onsuccess = () => {
        try {
          change?.(request.result, store);
        } catch (error) {
          tx.abort();
          reject(error);
        }
      };
    });
  } finally {
    db.close();
  }
}

export function listMatches(): Promise<QuickMatch[]> {
  return transact("readonly", (store) => store.getAll());
}

export function readMatch(id: string): Promise<QuickMatch | undefined> {
  return transact("readonly", (store) => store.get(id));
}

export async function writeMatch(
  previous: QuickMatch | null,
  next: QuickMatch | null,
) {
  const id = next?.id ?? previous!.id;
  await transact<QuickMatch | undefined>(
    "readwrite",
    (store) => store.get(id),
    (saved, store) => {
      checkRevision(saved, previous);
      if (next) store.put(next);
      else store.delete(id);
    },
  );
}
