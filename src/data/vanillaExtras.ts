// Autres listes de Minecraft 1.21.1, produites par l'éditeur du mod (GameDataset).
// Une ligne : « identifiant|nom|objet qui sert d'icône », sans « minecraft: ». Le nom et l'icône sont facultatifs.
import type { GameRegistryItem } from "../types/QuestTypes";
import raw from "./vanillaExtras.json";

const full = (id: string) => (id.includes(":") ? id : `minecraft:${id}`);

function readItem(row: string): GameRegistryItem {
    const [path, name, icon] = row.split("|");
    const id = full(path);
    const [namespace, rest] = id.split(":");
    return { id, namespace, name: name || rest.replace(/_/g, " "), ...(icon && { icon: full(icon) }) };
}

export const EXTRA_REGISTRIES: Record<string, GameRegistryItem[]> = Object.fromEntries(Object.entries(raw.registries).map(([type, rows]) => [type, rows.map(readItem)]));

export const EXTRA_TAGS: Record<string, Record<string, string[]>> = Object.fromEntries(
    Object.entries(raw.tags as Record<string, Record<string, string[]>>).map(([type, table]) => [
        type,
        Object.fromEntries(Object.entries(table).map(([id, values]) => [full(id), values.map(full)])),
    ]),
);
