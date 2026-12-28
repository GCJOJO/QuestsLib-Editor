import type { EntityDefinition, FieldDefinition, QuestData, TaskData, RewardData, ConditionData, ExtensionPackage } from "../types/QuestTypes.ts";
import { setLabels } from "../i18n/labels";

/** Registre dans lequel un champ choisit sa valeur. */
export function registryTypeOf(field: FieldDefinition, data: Record<string, any>): string {
    if (field.registryTypeResolver) return field.registryTypeResolver(data);
    return (field.registryTypeBy && field.registryTypeBy.map[data[field.registryTypeBy.field]]) || field.registryType || "items";
}

/** Conditions du mod (quests/conditions). Celles d'un autre mod s'éditent en JSON. */
const CONDITIONS: EntityDefinition[] = [
    {
        typeId: "questslib:quest",
        label: "Quest State",
        fields: [
            { key: "quest", label: "Quest", type: "registrySelector", registryType: "quests", required: true },
            {
                key: "state",
                label: "State",
                type: "select",
                fallback: "completed",
                options: [
                    { value: "completed", label: "Completed" },
                    { value: "started", label: "Started or completed" },
                    { value: "none", label: "Not started" },
                ],
            },
        ],
    },
    { typeId: "questslib:level", label: "Minimum Level", fields: [{ key: "level", label: "Level", type: "number", required: true, min: 0, step: 1, defaultValue: 1 }] },
    {
        typeId: "questslib:advancement",
        label: "Advancement",
        fields: [{ key: "advancement", label: "Advancement", type: "registrySelector", registryType: "advancements", required: true }],
    },
    {
        typeId: "questslib:predicate",
        label: "Predicate",
        fields: [{ key: "predicate", label: "Predicate", type: "registrySelector", registryType: "predicates", required: true }],
    },
    { typeId: "questslib:any", label: "Any of...", fields: [{ key: "conditions", label: "Conditions", type: "conditionList", required: true }] },
    { typeId: "questslib:all", label: "All of...", fields: [{ key: "conditions", label: "Conditions", type: "conditionList", required: true }] },
    { typeId: "questslib:not", label: "Not", fields: [{ key: "term", label: "Reversed Condition", type: "condition", required: true }] },
];

class Registry {
    private baseTasks = new Map<string, EntityDefinition>();
    private baseRewards = new Map<string, EntityDefinition>();
    private conditions = new Map(CONDITIONS.map((d) => [d.typeId, d]));

    private extensionTasks = new Map<string, { extensionId: string; def: EntityDefinition }>();
    private extensionRewards = new Map<string, { extensionId: string; def: EntityDefinition }>();

    private listeners = new Set<() => void>();

    public readonly questDefinition: EntityDefinition = {
        typeId: "questslib:quest",
        label: "Quest",
        fields: [
            { key: "id", label: "Quest ID", type: "text", required: true },
            { key: "name", label: "Name", type: "text", required: true, translatable: true },
            { key: "description", label: "Description", type: "text", multiline: true, translatable: true },
            { key: "auto_start", label: "Auto Start", type: "boolean", defaultValue: false },
            { key: "requires", label: "Requires", type: "conditionList" },
            { key: "tasks", label: "Tasks", type: "taskList" },
            { key: "rewards", label: "Rewards", type: "rewardList" },
        ]
    };

    subscribe(listener: () => void) {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    private notify() {
        this.listeners.forEach((l) => l());
    }

    registerBaseTask(taskDef: EntityDefinition) {
        this.baseTasks.set(taskDef.typeId, taskDef);
        this.notify();
    }

    registerBaseReward(rewardDef: EntityDefinition) {
        this.baseRewards.set(rewardDef.typeId, rewardDef);
        this.notify();
    }

    /** Remplace les définitions fournies avec l'éditeur par celles du jeu. */
    replaceBase(tasks: EntityDefinition[], rewards: EntityDefinition[]) {
        this.baseTasks = new Map(tasks.map((d) => [d.typeId, d]));
        this.baseRewards = new Map(rewards.map((d) => [d.typeId, d]));
        this.notify();
    }

    registerExtension(pkg: ExtensionPackage) {
        setLabels(pkg.id, pkg.translations);
        if (pkg.tasks) {
            pkg.tasks.forEach((t) => {
                this.extensionTasks.set(t.typeId, { extensionId: pkg.id, def: t });
            });
        }
        if (pkg.rewards) {
            pkg.rewards.forEach((r) => {
                this.extensionRewards.set(r.typeId, { extensionId: pkg.id, def: r });
            });
        }
        this.notify();
    }

    unregisterExtension(extensionId: string) {
        setLabels(extensionId, undefined);
        for (const [key, item] of this.extensionTasks.entries()) {
            if (item.extensionId === extensionId) {
                this.extensionTasks.delete(key);
            }
        }
        for (const [key, item] of this.extensionRewards.entries()) {
            if (item.extensionId === extensionId) {
                this.extensionRewards.delete(key);
            }
        }
        this.notify();
    }

    clearExtensions() {
        this.extensionTasks.clear();
        this.extensionRewards.clear();
        this.notify();
    }

    getTaskDef(typeId: string): EntityDefinition | undefined {
        return this.extensionTasks.get(typeId)?.def || this.baseTasks.get(typeId);
    }

    getRewardDef(typeId: string): EntityDefinition | undefined {
        return this.extensionRewards.get(typeId)?.def || this.baseRewards.get(typeId);
    }

    getTaskTypes(): { typeId: string; label: string }[] {
        const types: { typeId: string; label: string }[] = [];
        this.baseTasks.forEach((t) => types.push({ typeId: t.typeId, label: t.label }));
        this.extensionTasks.forEach(({ def }) => types.push({ typeId: def.typeId, label: def.label }));
        return types;
    }

    getRewardTypes(): { typeId: string; label: string }[] {
        const types: { typeId: string; label: string }[] = [];
        this.baseRewards.forEach((r) => types.push({ typeId: r.typeId, label: r.label }));
        this.extensionRewards.forEach(({ def }) => types.push({ typeId: def.typeId, label: def.label }));
        return types;
    }

    getConditionDef(typeId: string): EntityDefinition | undefined {
        return this.conditions.get(typeId);
    }

    getConditionTypes(): { typeId: string; label: string }[] {
        return [...this.conditions.values()].map(({ typeId, label }) => ({ typeId, label }));
    }

    createDefaultCondition(typeId: string): ConditionData {
        const condition: ConditionData = { condition: typeId };
        this.getConditionDef(typeId)?.fields.forEach((f) => {
            if (f.type === "conditionList") condition[f.key] = [];
            else if (f.defaultValue !== undefined) condition[f.key] = f.defaultValue;
        });
        return condition;
    }

    createDefaultQuest(id: string): QuestData {
        return {
            id,
            name: "New Quest",
            description: "",
            tasks: [],
            rewards: [],
        };
    }

    createDefaultTask(typeId: string, customId: string): TaskData {
        const def = this.getTaskDef(typeId);
        const task: TaskData = { task: typeId, id: customId };

        if (def) {
            def.fields.forEach((f) => {
                if (f.defaultValue !== undefined && f.key !== "id" && !f.subtaskOnly) {
                    task[f.key] = f.defaultValue;
                }
            });
        }

        if (typeId === "questslib:all" || typeId === "questslib:any") {
            task.subtasks = [];
        }

        return task;
    }

    createDefaultReward(typeId: string): RewardData {
        const def = this.getRewardDef(typeId);
        const reward: RewardData = { reward: typeId };

        if (def) {
            def.fields.forEach((f) => {
                if (f.defaultValue !== undefined && f.key !== "reward") {
                    reward[f.key] = f.defaultValue;
                }
            });
        }

        return reward;
    }
}

export const registry = new Registry();

// Tâche Statistique
registry.registerBaseTask({
    typeId: "questslib:stat",
    label: "Stat Task",
    fields: [
        { key: "id", label: "Task ID", type: "text", required: true },
        { key: "name", label: "Name", type: "text", translatable: true },
        { key: "description", label: "Description", type: "text", multiline: true, translatable: true },
        { key: "required", label: "Required", type: "boolean", subtaskOnly: true, defaultValue: true },
        {
            key: "stat_type",
            label: "Type",
            type: "select",
            defaultValue: "item",
            options: [
                { value: "item", label: "Item" },
                { value: "craft", label: "Craft" },
                { value: "placed_blocks", label: "Placed Blocks" },
                { value: "broken_blocks", label: "Broken Blocks" },
                { value: "killed_mobs", label: "Killed Mobs" },
            ]
        },
        {
            key: "target",
            label: "Target",
            type: "registrySelector",
            defaultValue: "minecraft:dirt",
            allowTags: true,
            registryTypeResolver: (data: Record<string, any>) => {
                if (data.stat_type === "broken_blocks" || data.stat_type === "placed_blocks") return "blocks";
                if (data.stat_type === "killed_mobs") return "entities";
                return "items";
            },
        },
        { key: "amount", label: "Amount", type: "number", defaultValue: 1 },
        { key: "rewards", label: "Task Rewards", type: "rewardList" },
    ]
});

// Tâche Localisation
registry.registerBaseTask({
    typeId: "questslib:location",
    label: "Location Task",
    fields: [
        { key: "id", label: "Task ID", type: "text", required: true },
        { key: "name", label: "Name", type: "text", translatable: true },
        { key: "description", label: "Description", type: "text", multiline: true, translatable: true },
        { key: "required", label: "Required", type: "boolean", subtaskOnly: true, defaultValue: true },
        {
            key: "location_type",
            label: "Type",
            type: "select",
            defaultValue: "biome",
            options: [
                { value: "biome", label: "Biome" },
                { value: "structure", label: "Structure" },
            ]
        },
        {
            key: "location",
            label: "Location",
            type: "registrySelector",
            defaultValue: "minecraft:jungle",
            allowTags: true,
            registryTypeResolver: (data: Record<string, any>) => {
                return data.location_type === "structure" ? "structures" : "biomes";
            },
        },
        { key: "rewards", label: "Task Rewards", type: "rewardList" },
    ]
});

// Tâche Any of...
registry.registerBaseTask({
    typeId: "questslib:any",
    label: "Any of...",
    fields: [
        { key: "id", label: "Task ID", type: "text", required: true },
        { key: "name", label: "Name", type: "text", translatable: true },
        { key: "description", label: "Description", type: "text", multiline: true, translatable: true },
        { key: "required", label: "Required", type: "boolean", subtaskOnly: true, defaultValue: true },
        { key: "subtasks", label: "Subtasks", type: "taskList", required: true },
        { key: "rewards", label: "Task Rewards", type: "rewardList" },
    ]
});

// Tâche All of...
registry.registerBaseTask({
    typeId: "questslib:all",
    label: "All of...",
    fields: [
        { key: "id", label: "Task ID", type: "text", required: true },
        { key: "name", label: "Name", type: "text", translatable: true },
        { key: "description", label: "Description", type: "text", multiline: true, translatable: true },
        { key: "required", label: "Required", type: "boolean", subtaskOnly: true, defaultValue: true },
        { key: "subtasks", label: "Subtasks", type: "taskList", required: true },
        { key: "rewards", label: "Task Rewards", type: "rewardList" },
    ]
});

// Récompense Item
registry.registerBaseReward({
    typeId: "questslib:item",
    label: "Item",
    fields: [
        {
            key: "item",
            label: "Item",
            type: "registrySelector",
            registryType: "items",
            required: true,
            defaultValue: "minecraft:diamond",
        },
        { key: "amount", label: "Amount", type: "number", required: true, defaultValue: 1 }
    ]
});

// Récompense Loot Table
registry.registerBaseReward({
    typeId: "questslib:loot_table",
    label: "Loot Table",
    fields: [
        { key: "loot_table", label: "Loot Table", type: "registrySelector", registryType: "loot_tables", required: true, defaultValue: "minecraft:chests/simple_dungeon" },
        { key: "max_given_stacks", label: "Max Given Stacks", type: "number", min: 1 }
    ]
});

// Récompense Expérience
registry.registerBaseReward({
    typeId: "questslib:experience",
    label: "Experience",
    fields: [
        { key: "points", label: "Points", type: "number" },
        { key: "levels", label: "Levels", type: "number" },
    ]
});

// Tâche Manuelle (validée par une commande)
registry.registerBaseTask({
    typeId: "questslib:manual",
    label: "Manual Task",
    fields: [
        { key: "id", label: "Task ID", type: "text", required: true },
        { key: "name", label: "Name", type: "text", translatable: true },
        { key: "description", label: "Description", type: "text", multiline: true, translatable: true },
        { key: "required", label: "Required", type: "boolean", subtaskOnly: true, defaultValue: true },
        { key: "rewards", label: "Task Rewards", type: "rewardList" },
    ]
});

// Tâche Dialogue (BlablaLib)
registry.registerBaseTask({
    typeId: "questslib:dialogue",
    label: "Dialogue Task",
    fields: [
        { key: "id", label: "Task ID", type: "text", required: true },
        { key: "name", label: "Name", type: "text", translatable: true },
        { key: "description", label: "Description", type: "text", multiline: true, translatable: true },
        { key: "dialogue", label: "Dialogue", type: "text", required: true },
        { key: "required", label: "Required", type: "boolean", subtaskOnly: true, defaultValue: true },
        { key: "rewards", label: "Task Rewards", type: "rewardList" },
    ]
});

// Récompense Démarrer une quête
registry.registerBaseReward({
    typeId: "questslib:start_quest",
    label: "Start Quest",
    fields: [
        { key: "quest", label: "Quest", type: "registrySelector", registryType: "quests", required: true }
    ]
});
