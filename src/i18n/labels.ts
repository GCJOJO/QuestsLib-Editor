// Les libellés du registre (types de tâches, champs…) sont écrits en anglais, comme dans le mod.
// En français, on les traduit ici. Ceux d'un autre mod sont des clés traduites dans ses fichiers de langue
// (envoyées par le jeu), ou dans « translations » pour une extension. Un texte simple reste tel quel.
import type { Translations } from "../types/QuestTypes";
import { getLang } from "./index";

const FR: Record<string, string> = {
    "Quest": "Quête",
    "Quest ID": "Identifiant de la quête",
    "Task ID": "Identifiant de la tâche",
    "Name": "Nom",
    "Description": "Description",
    "Tasks": "Tâches",
    "Rewards": "Récompenses",
    "Task Rewards": "Récompenses de la tâche",
    "Subtasks": "Sous-tâches",
    "Stat Task": "Statistique",
    "Location Task": "Lieu",
    "Manual Task": "Manuelle",
    "Dialogue Task": "Dialogue",
    "Start Quest": "Démarrer une quête",
    "Required": "Obligatoire",
    "Max Given Stacks": "Piles données au maximum",
    "Any of...": "L'une de…",
    "All of...": "Toutes…",
    "Type": "Type",
    "Item": "Objet",
    "Craft": "Fabrication",
    "Placed Blocks": "Blocs posés",
    "Broken Blocks": "Blocs cassés",
    "Killed Mobs": "Créatures tuées",
    "Target": "Cible",
    "Amount": "Quantité",
    "Biome": "Biome",
    "Structure": "Structure",
    "Location": "Lieu",
    "Loot Table": "Table de butin",
    "Experience": "Expérience",
    "Points": "Points",
    "Levels": "Niveaux",
    "Auto Start": "Démarrage automatique",
    "Requires": "Conditions requises",
    "Conditions": "Conditions",
    "Quest State": "État d'une quête",
    "State": "État",
    "Completed": "Terminée",
    "Started or completed": "Commencée ou terminée",
    "Not started": "Pas commencée",
    "Minimum Level": "Niveau minimum",
    "Level": "Niveau",
    "Advancement": "Progrès",
    "Predicate": "Prédicat",
    "Not": "Inverse",
    "Reversed Condition": "Condition inversée",
};

export function tl(label: string): string {
    const locale = getLang() === "fr" ? "fr_fr" : "en_us";
    for (const code of [locale, "en_us"]) for (const table of tables.values()) if (table[code]?.[label]) return table[code][label];
    return getLang() === "fr" ? (FR[label] ?? label) : label;
}

const tables = new Map<string, Translations>();

/** Traductions données par le jeu ou par une extension ; undefined les retire. */
export function setLabels(source: string, labels: Translations | undefined) {
    if (labels) tables.set(source, labels);
    else tables.delete(source);
}
