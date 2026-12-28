// Lien avec le mod : lit l'état du jeu au démarrage, puis renvoie les fichiers modifiés.
import { create } from "zustand";
import type { EntityDefinition, GameDataset, ProjectData, ProjectMetadata, Predicates, QuestData, Translations } from "../types/QuestTypes";
import { registry } from "../lib/Registry";
import { onStorageChange, peek, set as storageSet } from "../lib/storage";
import { collectKeyUsages } from "../lib/translations";
import { ACTIVE_PROJECT_KEY, PROJECTS_INDEX_KEY, PROJECT_DATA_PREFIX, useProjectStore } from "../store/useProjectStore";
import { ACTIVE_DATASET_KEY, DATASETS_STORAGE_KEY, useDatasetStore } from "../store/useDatasetStore";
import { flushQuests } from "../store/useQuestStore";
import { PREDICATES_KEY, usePredicateStore } from "../store/usePredicateStore";
import { t } from "../i18n";
import { setLabels } from "../i18n/labels";

type GameState = {
    world: string;
    dataset: GameDataset;
    schemas: { tasks: EntityDefinition[]; rewards: EntityDefinition[]; labels?: Translations };
    files: { id: string; source: string; edited: boolean; quests?: QuestData[]; error?: string }[];
    /** Un fichier par prédicat. « edited » : enregistré par l'éditeur, et non fourni par un mod ou un autre datapack. */
    predicateFiles?: { id: string; source: string; edited: boolean; predicate?: unknown; error?: string }[];
    translations: Translations;
};

type Snapshot = { quests: string; translations: Translations };

export const useModStore = create<{ world: string; dirty: boolean; saving: boolean; brokenFiles: string[]; predicateSources: Record<string, string> }>(() => ({
    world: "",
    dirty: false,
    saving: false,
    brokenFiles: [],
    predicateSources: {},
}));

const TOKEN_KEY = "questslib-editor.token";
/** Contenu de chaque fichier tel qu'il est dans le jeu, par identifiant de fichier. */
let saved = new Map<string, Snapshot>();
let savedTranslations: Translations = {};
/** Fichiers fournis par un mod ou un autre datapack, avec leur source : l'éditeur peut les remplacer, pas les déplacer. */
let providedFiles = new Map<string, string>();
/** Prédicats du jeu, en texte pour les comparer. */
let savedPredicates = new Map<string, string>();

function readToken(): string {
    const fromUrl = new URLSearchParams(location.hash.slice(1)).get("token");
    if (fromUrl) {
        sessionStorage.setItem(TOKEN_KEY, fromUrl);
        history.replaceState(null, "", location.pathname);
    }
    return fromUrl ?? sessionStorage.getItem(TOKEN_KEY) ?? "";
}

async function api(path: string, body?: unknown): Promise<GameState> {
    let response: Response;
    try {
        response = await fetch(`/api/${path}`, {
            method: body ? "POST" : "GET",
            headers: { "X-QuestsLib-Token": sessionStorage.getItem(TOKEN_KEY) ?? "" },
            body: body ? JSON.stringify(body) : undefined,
        });
    } catch {
        throw new Error(t("Le jeu ne répond pas. Le monde est-il toujours ouvert ?"));
    }
    if (response.status === 401) throw new Error(t("Lien expiré. Relancez /quests editor dans le jeu."));
    const json = await response.json();
    if (!response.ok) throw new Error(json.error ?? response.statusText);
    return json;
}

/** Retient l'état des prédicats dans le jeu. */
function rememberPredicates(state: GameState): Predicates {
    const files = (state.predicateFiles ?? []).filter((f) => f.predicate !== undefined);
    savedPredicates = new Map(files.map((f) => [f.id, JSON.stringify(f.predicate)]));
    useModStore.setState({ predicateSources: Object.fromEntries(files.filter((f) => !f.edited).map((f) => [f.id, f.source])) });
    return Object.fromEntries(files.map((f) => [f.id, f.predicate]));
}

const readPredicates = () => peek<Predicates>(PREDICATES_KEY) ?? {};
const changedPredicates = (now: Predicates) => Object.entries(now).filter(([id, content]) => savedPredicates.get(id) !== JSON.stringify(content));
const removedPredicates = (now: Predicates) => [...savedPredicates.keys()].filter((id) => !(id in now));

/** Les traductions du jeu utilisées par ces quêtes. Chaque langue est présente, même vide. */
function translationsOf(quests: QuestData[], all: Translations): Translations {
    const keys = new Set(collectKeyUsages(quests).map((u) => u.key));
    return Object.fromEntries(
        Object.entries(all).map(([locale, table]) => [locale, Object.fromEntries(Object.entries(table).filter(([key]) => keys.has(key)))]),
    );
}

export async function connectToGame(): Promise<void> {
    readToken();
    const state = await api("state");

    setLabels("game", state.schemas.labels);
    registry.replaceBase(state.schemas.tasks, state.schemas.rewards);
    await storageSet(DATASETS_STORAGE_KEY, [state.dataset]);
    await storageSet(ACTIVE_DATASET_KEY, state.dataset.id);

    const predicates = rememberPredicates(state);
    await storageSet(PREDICATES_KEY, predicates);
    usePredicateStore.getState().load(predicates);

    savedTranslations = state.translations;
    saved = new Map();
    providedFiles = new Map(state.files.filter((f) => !f.edited).map((f) => [f.id, f.source]));
    const index: ProjectMetadata[] = [];
    const addProject = async (fileId: string, quests: QuestData[]) => {
        const meta: ProjectMetadata = {
            id: `file:${fileId}`,
            fileId,
            name: fileId,
            namespace: fileId.split(":")[0],
            createdAt: Date.now(),
            updatedAt: Date.now(),
            questCount: quests.length,
        };
        index.push(meta);
        const data: ProjectData = { metadata: meta, quests, translations: translationsOf(quests, state.translations) };
        await storageSet(PROJECT_DATA_PREFIX + meta.id, data);
    };
    for (const file of state.files) {
        if (!file.quests) continue;
        saved.set(file.id, { quests: JSON.stringify(file.quests), translations: translationsOf(file.quests, state.translations) });
        await addProject(file.id, file.quests);
    }
    if (index.length === 0) await addProject("questslib:quests", []);
    await storageSet(PROJECTS_INDEX_KEY, index);
    const lastProject = sessionStorage.getItem(ACTIVE_PROJECT_KEY);
    await storageSet(ACTIVE_PROJECT_KEY, index.some((p) => p.id === lastProject) ? lastProject : index[0].id);

    useModStore.setState({ world: state.world, dirty: false, brokenFiles: [...state.files.filter((f) => !f.quests), ...(state.predicateFiles ?? []).filter((f) => f.predicate === undefined)].map((f) => f.id) });
    onStorageChange(() => {
        const dirty = isDirty();
        if (dirty !== useModStore.getState().dirty) useModStore.setState({ dirty });
    });
    window.addEventListener("beforeunload", (e) => {
        if (useModStore.getState().dirty) e.preventDefault();
    });
}

function readProjects(): ProjectData[] {
    return (peek<ProjectMetadata[]>(PROJECTS_INDEX_KEY) ?? []).flatMap((meta) => {
        const data = peek<ProjectData>(PROJECT_DATA_PREFIX + meta.id);
        return data ? [{ ...data, metadata: meta }] : [];
    });
}

const sameTable = (a: Translations = {}, b: Translations = {}) => {
    const flat = (tr: Translations) =>
        JSON.stringify(Object.entries(tr).flatMap(([locale, table]) => Object.entries(table).map(([k, v]) => [locale, k, v].join("\n"))).sort());
    return flat(a) === flat(b);
};

const removedFiles = (projects: ProjectData[]) => [...saved.keys()].filter((id) => !projects.some((p) => p.metadata.fileId === id));

function isDirty(): boolean {
    const projects = readProjects();
    if (removedFiles(projects).length > 0) return true;
    const predicates = readPredicates();
    if (changedPredicates(predicates).length > 0 || removedPredicates(predicates).length > 0) return true;
    return projects.some((p) => {
        if (p.metadata.fileId && saved.has(p.metadata.fileId) && wantedFileId(p.metadata) !== p.metadata.fileId) return true;
        const old = p.metadata.fileId ? saved.get(p.metadata.fileId) : undefined;
        if (!old) return p.quests.length > 0;
        return old.quests !== JSON.stringify(p.quests) || !sameTable(old.translations, p.translations);
    });
}

/** Retire de la table du jeu ce que chaque fichier contenait, puis y remet son contenu actuel. */
function mergeTranslations(projects: ProjectData[]): Translations {
    const merged: Translations = JSON.parse(JSON.stringify(savedTranslations));
    for (const { translations } of saved.values())
        for (const [locale, table] of Object.entries(translations)) for (const key of Object.keys(table)) delete merged[locale]?.[key];
    for (const { translations } of projects)
        for (const [locale, table] of Object.entries(translations ?? {})) if (Object.keys(table).length) merged[locale] = { ...merged[locale], ...table };
    return Object.fromEntries(Object.entries(merged).filter(([, table]) => Object.keys(table).length > 0));
}

function checkDuplicates(projects: ProjectData[]) {
    const owners = new Map<string, string>();
    for (const { metadata, quests } of projects)
        for (const { id } of quests) {
            if (owners.has(id)) throw new Error(t("La quête {id} existe en double ({a}, {b}).", { id, a: owners.get(id)!, b: metadata.name }));
            owners.set(id, metadata.name);
        }
}

const toPath = (text: string) =>
    text
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9_/-]+/g, "_")
        .replace(/^[_/]+|[_/]+$/g, "") || "quests";

/** Le fichier voulu par le nom et le namespace du projet. Le nom peut être un simple texte ou « namespace:chemin ». */
function wantedFileId({ fileId, name, namespace }: ProjectMetadata): string {
    const [oldNamespace, oldPath] = fileId?.split(":") ?? [];
    const [, nameNamespace, namePath] = /^([a-z0-9_.-]+):(.+)$/.exec(name) ?? [undefined, undefined, name];
    const path = name === fileId ? oldPath : toPath(namePath!);
    // Le champ namespace l'emporte sur celui écrit dans le nom, sauf s'il n'a pas été modifié
    const changed = namespace && namespace !== (oldNamespace ?? "questslib");
    return `${changed ? namespace : (nameNamespace ?? namespace ?? "questslib")}:${path}`;
}

/** Donne un nom de fichier aux projets créés dans l'éditeur, et suit les changements de nom et de namespace des autres. */
async function assignFileIds() {
    const store = useProjectStore.getState();
    const renamed = store.projects.filter((p) => p.fileId !== wantedFileId(p));
    for (const { fileId } of renamed)
        if (fileId && providedFiles.has(fileId))
            throw new Error(t("Le fichier {id} vient de {source} : son nom et son namespace ne peuvent pas être modifiés ici.", { id: fileId, source: providedFiles.get(fileId)! }));

    const used = new Set([...providedFiles.keys(), ...useModStore.getState().brokenFiles, ...store.projects.flatMap((p) => p.fileId ?? [])]);
    for (const project of renamed) {
        const base = wantedFileId(project);
        let fileId = base;
        for (let n = 2; used.has(fileId); n++) fileId = `${base}_${n}`;
        used.add(fileId);
        // Le nom affiché est celui du fichier, comme à l'ouverture de l'éditeur
        await useProjectStore.getState().updateProjectMetadata(project.id, { fileId, name: fileId, namespace: fileId.split(":")[0] });
    }
}

export async function saveToGame(): Promise<void> {
    if (useModStore.getState().saving) return;
    useModStore.setState({ saving: true });
    try {
        await flushQuests();
        await assignFileIds();
        const projects = readProjects();
        checkDuplicates(projects);

        const changed = projects.filter((p) => saved.get(p.metadata.fileId!)?.quests !== JSON.stringify(p.quests));
        const removed = removedFiles(projects);
        const predicates = readPredicates();
        const withoutPredicates = removedPredicates(predicates);
        const state = await api("save", {
            files: changed.map((p) => ({ id: p.metadata.fileId, quests: p.quests })),
            removed,
            predicateFiles: changedPredicates(predicates).map(([id, predicate]) => ({ id, predicate })),
            removedPredicates: withoutPredicates,
            translations: mergeTranslations(projects),
        });

        if (removed.length > 0 || withoutPredicates.length > 0) {
            // Un fichier supprimé peut laisser réapparaître celui du mod : on repart de l'état du jeu.
            useModStore.setState({ dirty: false });
            const { projects: all, activeProjectId } = useProjectStore.getState();
            sessionStorage.setItem(ACTIVE_PROJECT_KEY, `file:${all.find((p) => p.id === activeProjectId)?.fileId}`);
            location.reload();
            return;
        }
        saved = new Map(projects.map((p) => [p.metadata.fileId!, { quests: JSON.stringify(p.quests), translations: p.translations ?? {} }]));
        savedTranslations = state.translations;
        savedPredicates = new Map(Object.entries(predicates).map(([id, content]) => [id, JSON.stringify(content)]));
        useModStore.setState((s) => ({ predicateSources: Object.fromEntries(Object.entries(s.predicateSources).filter(([id]) => (state.predicateFiles ?? []).some((f) => f.id === id && !f.edited))) }));
        await useDatasetStore.getState().importDataset(state.dataset);
        useModStore.setState({ dirty: isDirty() }); // on a pu continuer à écrire pendant l'enregistrement
    } finally {
        useModStore.setState({ saving: false });
    }
}
