// JSON
export type RewardData = {
    reward: string;
    [key: string]: unknown;
};

export type ConditionData = {
    condition: string;
    /** Contenu de « any » et « all ». */
    conditions?: ConditionData[];
    /** Condition inversée par « not ». */
    term?: ConditionData;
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
    /** Toutes doivent être remplies pour que la quête puisse démarrer. */
    requires?: ConditionData[];
    /** Démarre toute seule dès que « requires » est rempli. */
    auto_start?: boolean;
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
    | "conditionList"
    /** Une seule condition, et non une liste. */
    | "condition"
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
    /** Valeur que le mod utilise quand le champ est absent. */
    fallback?: string;
    /** Liste du jeu : "items", "blocks", "quests", "predicates"… (GameDataset côté mod) */
    registryType?: string;
    /** Le registre dépend de la valeur d'un autre champ. */
    registryTypeBy?: { field: string; map: Record<string, string> };
    /** Accepte aussi un tag, écrit « #namespace:chemin ». */
    allowTags?: boolean;
    /** Champ utile seulement pour une tâche contenue dans une autre. */
    subtaskOnly?: boolean;
    min?: number;
    max?: number;
    step?: number;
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
    /** Traduction des « label » : langue -> label -> texte. */
    translations?: Translations;
};

// Minecraft & Game Registries
export type GameRegistryItem = {
    id: string;
    name?: string;
    namespace?: string;
    /** Objet qui représente un progrès. */
    icon?: string;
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

/** identifiant -> contenu du fichier, tel que Minecraft le lit */
export type Predicates = Record<string, unknown>;

export type ProjectData = {
    metadata: ProjectMetadata;
    quests: QuestData[];
    translations?: Translations;
    /** Fichiers data/<namespace>/predicate, par identifiant. */
    predicates?: Predicates;
};