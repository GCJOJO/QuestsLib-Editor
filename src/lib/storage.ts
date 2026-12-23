// Stockage des projets. Le site utilise IndexedDB ; dans le mod, c'est le monde Minecraft qui fait foi,
// donc tout reste en mémoire jusqu'à « Enregistrer dans le jeu ».
import * as idb from "idb-keyval";
import { IS_MOD } from "../mod/mode";

const memory = new Map<string, unknown>();
const listeners = new Set<() => void>();

export const onStorageChange = (listener: () => void) => {
    listeners.add(listener);
};

export async function get<T = unknown>(key: string): Promise<T | undefined> {
    return IS_MOD ? (memory.get(key) as T | undefined) : idb.get<T>(key);
}

export async function set(key: string, value: unknown): Promise<void> {
    if (!IS_MOD) return idb.set(key, value);
    memory.set(key, value);
    listeners.forEach((l) => l());
}

export async function del(key: string): Promise<void> {
    if (!IS_MOD) return idb.del(key);
    memory.delete(key);
    listeners.forEach((l) => l());
}

/** Lecture directe de la mémoire (mode mod uniquement). */
export const peek = <T>(key: string) => memory.get(key) as T | undefined;
