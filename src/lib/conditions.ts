import type { ConditionData, QuestData } from "../types/QuestTypes";
import { registry } from "./Registry";

export type ConditionIssues = {
    /** Le mod refuserait toute la quête. */
    incomplete: boolean;
    /** Quêtes citées qui ne sont ni dans le projet, ni dans le jeu. */
    unknownQuests: string[];
    /** Prédicats cités qui n'existent ni dans le projet, ni dans le jeu : toujours faux. */
    unknownPredicates: string[];
    /** Quêtes qui s'attendent en boucle, ou « any » vide. */
    unreachable: boolean;
};

const listOf = (value: unknown): ConditionData[] => (Array.isArray(value) ? value : []);

function walk(conditions: ConditionData[], visit: (c: ConditionData) => void) {
    for (const c of conditions) {
        if (!c || typeof c !== "object") continue;
        visit(c);
        walk(listOf(c.conditions), visit);
        if (c.term) walk([c.term], visit);
    }
}

/** Même calcul que canBeMet dans le mod ; une quête d'un autre fichier est supposée faisable. */
function canBeMet(c: ConditionData, reachable: Set<string>, inProject: Set<string>): boolean {
    if (!c || typeof c !== "object") return true;
    if (c.condition === "questslib:quest") return c.state === "none" || reachable.has(c.quest as string) || !inProject.has(c.quest as string);
    if (c.condition === "questslib:any") return listOf(c.conditions).some((x) => canBeMet(x, reachable, inProject));
    if (c.condition === "questslib:all") return listOf(c.conditions).every((x) => canBeMet(x, reachable, inProject));
    return true;
}

function reachableQuests(quests: QuestData[]): Set<string> {
    const inProject = new Set(quests.map((q) => q.id));
    const reachable = new Set<string>();
    for (let changed = true; changed; ) {
        changed = false;
        for (const q of quests) {
            if (reachable.has(q.id) || !listOf(q.requires).every((c) => canBeMet(c, reachable, inProject))) continue;
            reachable.add(q.id);
            changed = true;
        }
    }
    return reachable;
}

export function conditionIssues(quest: QuestData, quests: QuestData[], gameQuests: string[], predicates: Set<string>): ConditionIssues {
    const known = new Set([...quests.map((q) => q.id), ...gameQuests]);
    const unknownQuests = new Set<string>();
    const unknownPredicates = new Set<string>();
    let incomplete = quest.requires !== undefined && !Array.isArray(quest.requires);

    walk(listOf(quest.requires), (c) => {
        const missing = registry.getConditionDef(c.condition)?.fields.some((f) => f.required && (c[f.key] === undefined || c[f.key] === ""));
        if (missing) incomplete = true;
        if (c.condition === "questslib:quest" && c.quest && !known.has(c.quest as string)) unknownQuests.add(c.quest as string);
        if (c.condition === "questslib:predicate" && c.predicate && !predicates.has(c.predicate as string)) unknownPredicates.add(c.predicate as string);
    });

    return { incomplete, unknownQuests: [...unknownQuests], unknownPredicates: [...unknownPredicates], unreachable: !reachableQuests(quests).has(quest.id) };
}
