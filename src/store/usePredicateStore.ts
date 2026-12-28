import { create } from "zustand";
import type { Predicates, ProjectData, ProjectMetadata } from "../types/QuestTypes";
import * as storage from "../lib/storage";
import { fullId, isObject } from "../lib/predicateSchema";
import { IS_MOD } from "../mod/mode";
import { saveProject, useQuestStore } from "./useQuestStore";
import { PROJECT_DATA_PREFIX, PROJECTS_INDEX_KEY, useProjectStore } from "./useProjectStore";

/** Dans le mod, les prédicats sont ceux du monde ; sur le site, ceux du projet ouvert. */
export const PREDICATES_KEY = "questslib:predicates";

type PredicateStore = {
    predicates: Predicates;
    selected: string | null;
    load: (predicates: Predicates | undefined) => void;
    select: (id: string | null) => void;
    put: (id: string, content: unknown) => void;
    putAll: (files: Predicates) => void;
    remove: (id: string) => void;
    rename: (id: string, next: string) => Promise<void>;
};

const sorted = (predicates: Predicates): Predicates => Object.fromEntries(Object.entries(predicates).sort(([a], [b]) => a.localeCompare(b)));

export const usePredicateStore = create<PredicateStore>((set, get) => {
    const update = (predicates: Predicates, selected = get().selected) => {
        set({ predicates, selected });
        if (IS_MOD) void storage.set(PREDICATES_KEY, predicates);
        else saveProject();
    };
    return {
        predicates: {},
        selected: null,
        load: (predicates) => set({ predicates: sorted(predicates ?? {}), selected: Object.keys(sorted(predicates ?? {}))[0] ?? null }),
        select: (id) => set({ selected: id }),
        put: (id, content) => update(id in get().predicates ? { ...get().predicates, [id]: content } : sorted({ ...get().predicates, [id]: content }), id),
        putAll: (files) => update(sorted({ ...get().predicates, ...files }), Object.keys(files)[0] ?? get().selected),
        remove: (id) => {
            const next = { ...get().predicates };
            delete next[id];
            update(next, Object.keys(next)[0] ?? null);
        },
        rename: async (id, next) => {
            const { predicates } = get();
            update(sorted(Object.fromEntries(Object.entries(predicates).map(([k, v]) => [k === id ? next : k, renameIn(v, id, next)]))), next);
            useQuestStore.setState((s) => ({ quests: renameIn(s.quests, id, next) as typeof s.quests }));
            saveProject();
            if (!IS_MOD) return;
            // Les autres fichiers de quêtes du monde peuvent aussi l'utiliser.
            const active = useProjectStore.getState().activeProjectId;
            for (const meta of storage.peek<ProjectMetadata[]>(PROJECTS_INDEX_KEY) ?? []) {
                const data = storage.peek<ProjectData>(PROJECT_DATA_PREFIX + meta.id);
                if (meta.id !== active && data) await storage.set(PROJECT_DATA_PREFIX + meta.id, { ...data, quests: renameIn(data.quests, id, next) });
            }
        },
    };
});

/** Champ qui cite un prédicat dans cet objet : une condition de quête, ou « reference » dans un prédicat. */
function referenceKey(value: Record<string, unknown>): string | null {
    if (value.condition === "questslib:predicate") return "predicate";
    return typeof value.condition === "string" && fullId(value.condition) === "minecraft:reference" ? "name" : null;
}

function renameIn(value: unknown, id: string, next: string): unknown {
    if (Array.isArray(value)) return value.map((v) => renameIn(v, id, next));
    if (!isObject(value)) return value;
    const key = referenceKey(value);
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, k === key && v === id ? next : renameIn(v, id, next)]));
}

/** Prédicats cités dans des quêtes ou dans un prédicat. */
export function citedPredicates(value: unknown, out = new Set<string>()): Set<string> {
    if (Array.isArray(value)) value.forEach((v) => citedPredicates(v, out));
    else if (isObject(value)) {
        const key = referenceKey(value);
        if (key && typeof value[key] === "string" && value[key]) out.add(value[key]);
        Object.values(value).forEach((v) => citedPredicates(v, out));
    }
    return out;
}
