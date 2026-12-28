import type { QuestData, TaskData } from "../types/QuestTypes";

/** Premier objet trouvé dans la quête, pour l'illustrer. */
export function questIcon(q: QuestData): { id: string; type: string } | null {
    const reward = q.rewards?.find((r) => r.reward === "questslib:item" && typeof r.item === "string");
    if (reward) return { id: reward.item as string, type: "items" };
    const walk = (tasks: TaskData[] = []): { id: string; type: string } | null => {
        for (const task of tasks) {
            if (task.task === "questslib:stat" && typeof task.target === "string") {
                const type = task.stat_type === "killed_mobs" ? "entities" : task.stat_type?.toString().includes("blocks") ? "blocks" : "items";
                return { id: task.target, type };
            }
            const sub = walk(task.subtasks);
            if (sub) return sub;
        }
        return null;
    };
    return walk(q.tasks);
}
