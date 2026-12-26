// JSON
export type RewardData = {
    reward: string;
    [key: string]: unknown;
};

export type TaskData = {
    task: string;
    id: string;
    name?: string;
    subtasks?: TaskData[];
    rewards?: RewardData[];
    [key: string]: unknown;
};

export type QuestData = {
    id: string;
    name: string;
    description?: string;
    tasks: TaskData[];
    rewards?: RewardData[];
    [key: string]: unknown;
};

// Registry & Fields
export type FieldType =
    | "text"
    | "number"
    | "boolean"
    | "select"
    | "taskList"
    | "rewardList"
    | "registrySelector";

export type FieldOption = { label: string; value: string };

export type FieldDefinition = {
    key: string;
    label: string;
    type: FieldType;
    required?: boolean;
    multiline?: boolean;
    /** Le texte est une clé de traduction (Component.translatable côté mod). */
    translatable?: boolean;
    defaultValue?: unknown;
    options?: FieldOption[];
    registryType?: string; // e.g. "items", "blocks", "biomes", "structures", "entities"
    /** Le registre dépend de la valeur d'un autre champ. */
    registryTypeBy?: { field: string; map: Record<string, string> };
    /** Accepte aussi un tag, écrit « #namespace:chemin ». */
    allowTags?: boolean;
    /** Champ utile seulement pour une tâche contenue dans une autre. */
    subtaskOnly?: boolean;
    min?: number;
    max?: number;
    registryTypeResolver?: (data: Record<string, any>) => string;
};

export type EntityDefinition = {
    typeId: string;
    label: string;
    fields: FieldDefinition[];
    /** Champs inconnus : on édite le JSON directement. */
    raw?: boolean;
};

export type ExtensionPackage = {
    id: string;
    name: string;
    version?: string;
    description?: string;
    enabled?: boolean;
    tasks?: EntityDefinition[];
    rewards?: EntityDefinition[];
};

// Minecraft & Game Registries
export type GameRegistryItem = {
    id: string;
    name?: string;
    namespace?: string;
};

export type GameDataset = {
    id: string;
    name: string;
    version?: string;
    isDefault?: boolean;
    registries: Record<string, GameRegistryItem[]>;
    /** registre -> tag (sans « # ») -> identifiants contenus, tags imbriqués dépliés */
    tags?: Record<string, Record<string, string[]>>;
};

// Multi-Projects
export type ProjectMetadata = {
    id: string;
    name: string;
    namespace?: string;
    description?: string;
    datasetId?: string;
    /** Fichier de quêtes correspondant dans le jeu (version du mod uniquement). */
    fileId?: string;
    createdAt: number;
    updatedAt: number;
    questCount: number;
};

/** locale (ex: fr_fr) -> clé -> texte */
export type Translations = Record<string, Record<string, string>>;

export type ProjectData = {
    metadata: ProjectMetadata;
    quests: QuestData[];
    translations?: Translations;
};