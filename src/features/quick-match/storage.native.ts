import type { MMKV } from "react-native-mmkv";
import { checkRevision, type QuickMatch } from "./match";

let instance: MMKV | undefined;
async function storage() {
  if (instance) return instance;
  const { createMMKV } = await import("react-native-mmkv");
  return (instance ??= createMMKV({ id: "cric-kit-quick-matches" }));
}

function read(store: MMKV, id: string): QuickMatch | undefined {
  const json = store.getString(id);
  return json ? JSON.parse(json) : undefined;
}

export async function listMatches(): Promise<QuickMatch[]> {
  const store = await storage();
  return store.getAllKeys().flatMap((id) => read(store, id) ?? []);
}

export async function readMatch(id: string) {
  return read(await storage(), id);
}

export async function writeMatch(
  previous: QuickMatch | null,
  next: QuickMatch | null,
) {
  const store = await storage();
  const id = next?.id ?? previous!.id;
  checkRevision(read(store, id), previous);
  if (next) store.set(id, JSON.stringify(next));
  else if (!store.remove(id)) throw new Error("Could not delete this match.");
}
