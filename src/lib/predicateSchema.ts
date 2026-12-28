// Description des prédicats de Minecraft 1.21.1 (codecs de LootItemCondition et de *Predicate).
// Le formulaire (PredicateForm) est entièrement généré à partir d'ici. Chaque texte est écrit en français et en anglais.
import { getLang } from "../i18n";

export type Text = [fr: string, en: string];
export const tx = (text: Text) => text[getLang() === "fr" ? 0 : 1];

export type Option = { value: string; label?: Text };
export type Field = { key: string; label: Text; node: Node; required?: boolean };
export type Variant = { label: Text; fields: Field[]; /** Pourquoi elle ne sert à rien dans une quête. */ unavailable?: "never" | "error" };

export type Node =
    | { kind: "bool" }
    | { kind: "number"; integer?: boolean; min?: number; max?: number; initial?: number }
    | { kind: "text"; placeholder?: string }
    | { kind: "enum"; options: Option[] }
    /** Un seul identifiant. */
    | { kind: "id"; registry: string }
    /** Un identifiant, un « #tag » ou une liste d'identifiants. */
    | { kind: "ids"; registry: string }
    /** Un tag écrit sans « # ». */
    | { kind: "tag"; registry: string }
    /** Un nombre exact, ou { min, max }. */
    | { kind: "range"; integer?: boolean }
    /** Comme « range », mais les bornes peuvent être calculées. */
    | { kind: "computedRange" }
    | { kind: "object"; fields: Field[]; /** Les clés sont des identifiants : « minecraft: » est facultatif. */ namespaced?: boolean }
    /** Les champs dépendent du type. « scalar » : une valeur simple est acceptée à la place de l'objet. */
    | { kind: "dispatch"; key: string; variants: Record<string, Variant>; scalar?: { label: Text; node: Node }; untyped?: string }
    | { kind: "list"; item: Node; itemLabel: Text; nonEmpty?: boolean }
    | { kind: "map"; keyNode: Node; value: Node; itemLabel: Text }
    | { kind: "either"; options: { label: Text; node: Node; matches: (v: unknown) => boolean }[] }
    | { kind: "json" }
    | { kind: "snbt" }
    /** Pour les prédicats qui se contiennent eux-mêmes. */
    | { kind: "lazy"; get: () => Node };

export const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
export const fullId = (id: string) => (id.includes(":") ? id : `minecraft:${id}`);

// --- Raccourcis ---------------------------------------------------------------------------------

const BOOL: Node = { kind: "bool" };
const INTS: Node = { kind: "range", integer: true };
const DOUBLES: Node = { kind: "range" };
const SNBT: Node = { kind: "snbt" };
const id = (registry: string): Node => ({ kind: "id", registry });
const ids = (registry: string): Node => ({ kind: "ids", registry });
const obj = (...fields: Field[]): Node => ({ kind: "object", fields });
const values = (...list: string[]): Node => ({ kind: "enum", options: list.map((value) => ({ value })) });
const f = (key: string, fr: string, en: string, node: Node): Field => ({ key, label: [fr, en], node });
const req = (key: string, fr: string, en: string, node: Node): Field => ({ key, label: [fr, en], node, required: true });

const entity: Node = { kind: "lazy", get: () => ENTITY };
const condition: Node = { kind: "lazy", get: () => CONDITION };
const number: Node = { kind: "lazy", get: () => NUMBER };
const levelValue: Node = { kind: "lazy", get: () => LEVEL_VALUE };

const ENTITY_TARGET: Node = {
    kind: "enum",
    options: [
        { value: "this", label: ["Le joueur", "The player"] },
        { value: "attacker", label: ["L'attaquant", "The attacker"] },
        { value: "direct_attacker", label: ["L'attaquant direct (flèche…)", "The direct attacker (arrow…)"] },
        { value: "attacking_player", label: ["Le joueur attaquant", "The attacking player"] },
    ],
};

// --- Nombres ------------------------------------------------------------------------------------

const LEVEL_VALUE: Node = {
    kind: "dispatch",
    key: "type",
    scalar: { label: ["Nombre fixe", "Fixed number"], node: { kind: "number" } },
    variants: {
        "minecraft:linear": { label: ["Linéaire", "Linear"], fields: [req("base", "Base", "Base", { kind: "number" }), req("per_level_above_first", "Par niveau en plus", "Per extra level", { kind: "number" })] },
        "minecraft:clamped": { label: ["Limité", "Clamped"], fields: [req("value", "Valeur", "Value", levelValue), req("min", "Minimum", "Minimum", { kind: "number" }), req("max", "Maximum", "Maximum", { kind: "number" })] },
        "minecraft:fraction": { label: ["Fraction", "Fraction"], fields: [req("numerator", "Numérateur", "Numerator", levelValue), req("denominator", "Dénominateur", "Denominator", levelValue)] },
        "minecraft:levels_squared": { label: ["Niveau au carré", "Level squared"], fields: [req("added", "Ajouté", "Added", { kind: "number" })] },
        "minecraft:lookup": {
            label: ["Table par niveau", "Table per level"],
            fields: [req("values", "Valeurs", "Values", { kind: "list", item: { kind: "number" }, itemLabel: ["Ajouter une valeur", "Add a value"] }), req("fallback", "Au-delà", "Beyond", levelValue)],
        },
    },
};

const NUMBER: Node = {
    kind: "dispatch",
    key: "type",
    untyped: "minecraft:uniform",
    scalar: { label: ["Nombre fixe", "Fixed number"], node: { kind: "number" } },
    variants: {
        "minecraft:constant": { label: ["Constante", "Constant"], fields: [req("value", "Valeur", "Value", { kind: "number" })] },
        "minecraft:uniform": { label: ["Au hasard entre deux nombres", "Random between two numbers"], fields: [req("min", "Minimum", "Minimum", number), req("max", "Maximum", "Maximum", number)] },
        "minecraft:binomial": { label: ["Tirages répétés", "Repeated draws"], fields: [req("n", "Nombre de tirages", "Number of draws", number), req("p", "Chance de chaque tirage", "Chance of each draw", number)] },
        "minecraft:score": {
            label: ["Score", "Score"],
            fields: [
                req("target", "De qui", "Whose", {
                    kind: "dispatch",
                    key: "type",
                    scalar: { label: ["Une entité", "An entity"], node: ENTITY_TARGET },
                    variants: {
                        "minecraft:fixed": { label: ["Un nom précis", "A given name"], fields: [req("name", "Nom", "Name", { kind: "text" })] },
                        "minecraft:context": { label: ["Une entité (forme longue)", "An entity (long form)"], fields: [req("target", "Entité", "Entity", ENTITY_TARGET)] },
                    },
                }),
                req("score", "Objectif", "Objective", { kind: "text" }),
                f("scale", "Multiplié par", "Multiplied by", { kind: "number", initial: 1 }),
            ],
        },
        "minecraft:storage": { label: ["Stockage de commandes", "Command storage"], fields: [req("storage", "Stockage", "Storage", { kind: "text", placeholder: "namespace:id" }), req("path", "Chemin NBT", "NBT path", { kind: "text" })] },
        "minecraft:enchantment_level": { label: ["Niveau d'enchantement", "Enchantment level"], unavailable: "error", fields: [req("amount", "Valeur", "Value", levelValue)] },
    },
};

// --- Blocs, fluides et lieux --------------------------------------------------------------------

const STATE: Node = {
    kind: "map",
    keyNode: { kind: "text", placeholder: "facing" },
    itemLabel: ["Ajouter une propriété", "Add a property"],
    value: {
        kind: "either",
        options: [
            { label: ["Égale à", "Equal to"], node: { kind: "text", placeholder: "north" }, matches: (v) => typeof v === "string" },
            { label: ["Entre", "Between"], node: obj(f("min", "Minimum", "Minimum", { kind: "text" }), f("max", "Maximum", "Maximum", { kind: "text" })), matches: isObject },
        ],
    },
};

const LOCATION: Node = obj(
    f("dimension", "Dimension", "Dimension", id("dimensions")),
    f("biomes", "Biomes", "Biomes", ids("biomes")),
    f("structures", "Structures", "Structures", ids("structures")),
    f("position", "Position", "Position", obj(f("x", "X", "X", DOUBLES), f("y", "Y (hauteur)", "Y (height)", DOUBLES), f("z", "Z", "Z", DOUBLES))),
    f("block", "Bloc", "Block", obj(f("blocks", "Blocs", "Blocks", ids("blocks")), f("state", "Propriétés du bloc", "Block state", STATE), f("nbt", "NBT", "NBT", SNBT))),
    f("fluid", "Fluide", "Fluid", obj(f("fluids", "Fluides", "Fluids", ids("fluids")), f("state", "Propriétés du fluide", "Fluid state", STATE))),
    f("light", "Lumière", "Light", obj(f("light", "Niveau (0 à 15)", "Level (0 to 15)", INTS))),
    f("can_see_sky", "Voit le ciel", "Can see the sky", BOOL),
    f("smokey", "Au-dessus d'un feu de camp", "Above a campfire", BOOL),
);

// --- Objets -------------------------------------------------------------------------------------

const collection = (item: Node, itemLabel: Text): Node =>
    obj(
        f("contains", "Contient", "Contains", { kind: "list", item, itemLabel }),
        f("count", "Contient un certain nombre de", "Contains a number of", {
            kind: "list",
            itemLabel,
            item: obj(req("test", "Élément", "Element", item), req("count", "Nombre", "Count", INTS)),
        }),
        f("size", "Nombre total", "Total count", INTS),
    );

const ENCHANTMENTS: Node = {
    kind: "list",
    itemLabel: ["Ajouter un enchantement", "Add an enchantment"],
    item: obj(f("enchantments", "Enchantements", "Enchantments", ids("enchantments")), f("levels", "Niveau", "Level", INTS)),
};
const FIREWORK: Node = obj(
    f("shape", "Forme", "Shape", {
        kind: "enum",
        options: [
            { value: "small_ball", label: ["Petite boule", "Small ball"] },
            { value: "large_ball", label: ["Grosse boule", "Large ball"] },
            { value: "star", label: ["Étoile", "Star"] },
            { value: "creeper", label: ["Creeper", "Creeper"] },
            { value: "burst", label: ["Éclat", "Burst"] },
        ],
    }),
    f("has_twinkle", "Scintille", "Twinkles", BOOL),
    f("has_trail", "Laisse une traînée", "Has a trail", BOOL),
);
const item: Node = { kind: "lazy", get: () => ITEM };
const ADD_ITEM: Text = ["Ajouter un objet", "Add an item"];
const ADD_PAGE: Text = ["Ajouter une page", "Add a page"];

const ITEM: Node = obj(
    f("items", "Objets", "Items", ids("items")),
    f("count", "Quantité dans la pile", "Stack size", INTS),
    f("predicates", "Détails de l'objet", "Item details", {
        kind: "object",
        namespaced: true,
        fields: [
            f("minecraft:enchantments", "Enchantements", "Enchantments", ENCHANTMENTS),
            f("minecraft:stored_enchantments", "Enchantements du livre", "Book enchantments", ENCHANTMENTS),
            f("minecraft:damage", "Usure", "Durability", obj(f("durability", "Durabilité restante", "Durability left", INTS), f("damage", "Dégâts subis", "Damage taken", INTS))),
            f("minecraft:potion_contents", "Potion", "Potion", ids("potions")),
            f("minecraft:trim", "Garniture d'armure", "Armor trim", obj(f("material", "Matériau", "Material", ids("trim_materials")), f("pattern", "Motif", "Pattern", ids("trim_patterns")))),
            f(
                "minecraft:attribute_modifiers",
                "Modificateurs d'attributs",
                "Attribute modifiers",
                obj(
                    f(
                        "modifiers",
                        "Modificateurs",
                        "Modifiers",
                        collection(
                            obj(
                                f("attribute", "Attribut", "Attribute", ids("attributes")),
                                f("id", "Identifiant", "Identifier", { kind: "text", placeholder: "namespace:id" }),
                                f("amount", "Valeur", "Amount", DOUBLES),
                                f("operation", "Opération", "Operation", values("add_value", "add_multiplied_base", "add_multiplied_total")),
                                f("slot", "Emplacement", "Slot", values("any", "mainhand", "offhand", "hand", "feet", "legs", "chest", "head", "armor", "body")),
                            ),
                            ["Ajouter un modificateur", "Add a modifier"],
                        ),
                    ),
                ),
            ),
            f("minecraft:container", "Contenu (coffre, shulker)", "Container content", obj(f("items", "Objets", "Items", collection(item, ADD_ITEM)))),
            f("minecraft:bundle_contents", "Contenu du sac", "Bundle content", obj(f("items", "Objets", "Items", collection(item, ADD_ITEM)))),
            f("minecraft:firework_explosion", "Étoile de feu d'artifice", "Firework star", FIREWORK),
            f(
                "minecraft:fireworks",
                "Fusée de feu d'artifice",
                "Firework rocket",
                obj(f("explosions", "Explosions", "Explosions", collection(FIREWORK, ["Ajouter une explosion", "Add an explosion"])), f("flight_duration", "Durée de vol", "Flight duration", INTS)),
            ),
            f("minecraft:writable_book_content", "Livre et plume", "Book and quill", obj(f("pages", "Pages", "Pages", collection({ kind: "text" }, ADD_PAGE)))),
            f(
                "minecraft:written_book_content",
                "Livre écrit",
                "Written book",
                obj(
                    f("title", "Titre", "Title", { kind: "text" }),
                    f("author", "Auteur", "Author", { kind: "text" }),
                    f("generation", "Génération (0 : original)", "Generation (0: original)", INTS),
                    f("resolved", "Texte résolu", "Resolved text", BOOL),
                    f("pages", "Pages", "Pages", collection({ kind: "json" }, ADD_PAGE)),
                ),
            ),
            f("minecraft:jukebox_playable", "Disque", "Music disc", obj(f("song", "Musiques", "Songs", ids("jukebox_songs")))),
            f("minecraft:custom_data", "Données personnalisées (NBT)", "Custom data (NBT)", SNBT),
        ],
    }),
    f("components", "Composants exacts", "Exact components", {
        kind: "map",
        keyNode: { kind: "text", placeholder: "minecraft:custom_name" },
        value: { kind: "json" },
        itemLabel: ["Ajouter un composant", "Add a component"],
    }),
);

// --- Entités ------------------------------------------------------------------------------------

const EFFECTS: Node = {
    kind: "map",
    keyNode: id("effects"),
    itemLabel: ["Ajouter un effet", "Add an effect"],
    value: obj(
        f("amplifier", "Amplificateur (0 : niveau I)", "Amplifier (0: level I)", INTS),
        f("duration", "Durée restante (20 = 1 s)", "Time left (20 = 1 s)", INTS),
        f("ambient", "Vient d'une balise", "From a beacon", BOOL),
        f("visible", "Particules visibles", "Visible particles", BOOL),
    ),
};

const SLOT_NAMES = [
    "weapon", "weapon.mainhand", "weapon.offhand", "weapon.*", "armor.head", "armor.chest", "armor.legs", "armor.feet", "armor.body", "armor.*",
    "hotbar.*", "hotbar.0", "inventory.*", "inventory.0", "enderchest.*", "enderchest.0", "player.cursor", "player.crafting.*", "container.*", "contents", "villager.*", "horse.saddle", "horse.chest", "horse.*",
];

const stat = (registry: string): Field[] => [req("stat", "Quoi", "What", id(registry)), f("value", "Valeur", "Value", INTS)];
const STATS: Node = {
    kind: "list",
    itemLabel: ["Ajouter une statistique", "Add a statistic"],
    item: {
        kind: "dispatch",
        key: "type",
        variants: {
            "minecraft:custom": { label: ["Générale", "General"], fields: stat("custom_stats") },
            "minecraft:mined": { label: ["Blocs minés", "Blocks mined"], fields: stat("blocks") },
            "minecraft:crafted": { label: ["Objets fabriqués", "Items crafted"], fields: stat("items") },
            "minecraft:used": { label: ["Objets utilisés", "Items used"], fields: stat("items") },
            "minecraft:broken": { label: ["Objets cassés", "Items broken"], fields: stat("items") },
            "minecraft:picked_up": { label: ["Objets ramassés", "Items picked up"], fields: stat("items") },
            "minecraft:dropped": { label: ["Objets jetés", "Items dropped"], fields: stat("items") },
            "minecraft:killed": { label: ["Créatures tuées", "Mobs killed"], fields: stat("entities") },
            "minecraft:killed_by": { label: ["Tué par", "Killed by"], fields: stat("entities") },
        },
    },
};

const variant = (...list: string[]): Field[] => [req("variant", "Variante", "Variant", values(...list))];
const holderVariant = (registry: string): Field[] => [req("variant", "Variantes", "Variants", ids(registry))];
const ENTITY_DETAILS: Node = {
    kind: "dispatch",
    key: "type",
    variants: {
        "minecraft:player": {
            label: ["Joueur", "Player"],
            fields: [
                f("level", "Niveau d'expérience", "Experience level", INTS),
                f("gamemode", "Mode de jeu", "Game mode", {
                    kind: "list",
                    itemLabel: ["Ajouter un mode", "Add a mode"],
                    item: {
                        kind: "enum",
                        options: [
                            { value: "survival", label: ["Survie", "Survival"] },
                            { value: "creative", label: ["Créatif", "Creative"] },
                            { value: "adventure", label: ["Aventure", "Adventure"] },
                            { value: "spectator", label: ["Spectateur", "Spectator"] },
                        ],
                    },
                }),
                f("stats", "Statistiques", "Statistics", STATS),
                f("recipes", "Recettes débloquées", "Unlocked recipes", { kind: "map", keyNode: id("recipes"), value: BOOL, itemLabel: ["Ajouter une recette", "Add a recipe"] }),
                f("advancements", "Progrès", "Advancements", {
                    kind: "map",
                    keyNode: id("advancements"),
                    itemLabel: ["Ajouter un progrès", "Add an advancement"],
                    value: {
                        kind: "either",
                        options: [
                            { label: ["Obtenu ou non", "Obtained or not"], node: BOOL, matches: (v) => typeof v === "boolean" },
                            { label: ["Selon ses critères", "By criteria"], node: { kind: "map", keyNode: { kind: "text" }, value: BOOL, itemLabel: ["Ajouter un critère", "Add a criterion"] }, matches: isObject },
                        ],
                    },
                }),
                f("looking_at", "Regarde une entité", "Looking at an entity", entity),
            ],
        },
        "minecraft:fishing_hook": { label: ["Hameçon", "Fishing hook"], fields: [f("in_open_water", "En eau libre", "In open water", BOOL)] },
        "minecraft:lightning": { label: ["Éclair", "Lightning"], fields: [f("blocks_set_on_fire", "Blocs enflammés", "Blocks set on fire", INTS), f("entity_struck", "Entité frappée", "Entity struck", entity)] },
        "minecraft:raider": { label: ["Pillard", "Raider"], fields: [f("has_raid", "Participe à un raid", "In a raid", BOOL), f("is_captain", "Capitaine", "Captain", BOOL)] },
        "minecraft:slime": { label: ["Slime", "Slime"], fields: [f("size", "Taille", "Size", INTS)] },
        "minecraft:axolotl": { label: ["Axolotl", "Axolotl"], fields: variant("lucy", "wild", "gold", "cyan", "blue") },
        "minecraft:boat": { label: ["Bateau", "Boat"], fields: variant("oak", "spruce", "birch", "jungle", "acacia", "cherry", "dark_oak", "mangrove", "bamboo") },
        "minecraft:cat": { label: ["Chat", "Cat"], fields: holderVariant("cat_variants") },
        "minecraft:fox": { label: ["Renard", "Fox"], fields: variant("red", "snow") },
        "minecraft:frog": { label: ["Grenouille", "Frog"], fields: holderVariant("frog_variants") },
        "minecraft:horse": { label: ["Cheval", "Horse"], fields: variant("white", "creamy", "chestnut", "brown", "black", "gray", "dark_brown") },
        "minecraft:llama": { label: ["Lama", "Llama"], fields: variant("creamy", "white", "brown", "gray") },
        "minecraft:mooshroom": { label: ["Champimeuh", "Mooshroom"], fields: variant("red", "brown") },
        "minecraft:painting": { label: ["Tableau", "Painting"], fields: holderVariant("painting_variants") },
        "minecraft:parrot": { label: ["Perroquet", "Parrot"], fields: variant("red_blue", "blue", "green", "yellow_blue", "gray") },
        "minecraft:rabbit": { label: ["Lapin", "Rabbit"], fields: variant("brown", "white", "black", "white_splotched", "gold", "salt", "evil") },
        "minecraft:tropical_fish": {
            label: ["Poisson tropical", "Tropical fish"],
            fields: variant("kob", "sunstreak", "snooper", "dasher", "brinely", "spotty", "flopper", "stripey", "glitter", "blockfish", "betty", "clayfish"),
        },
        "minecraft:villager": { label: ["Villageois", "Villager"], fields: variant(...["desert", "jungle", "plains", "savanna", "snow", "swamp", "taiga"].map((v) => `minecraft:${v}`)) },
        "minecraft:wolf": { label: ["Loup", "Wolf"], fields: holderVariant("wolf_variants") },
    },
};

const ENTITY: Node = obj(
    f("type", "Type d'entité", "Entity type", ids("entities")),
    f("type_specific", "Détails du joueur ou de l'entité", "Player or entity details", ENTITY_DETAILS),
    f(
        "equipment",
        "Équipement",
        "Equipment",
        obj(
            f("mainhand", "Main principale", "Main hand", ITEM),
            f("offhand", "Main secondaire", "Off hand", ITEM),
            f("head", "Tête", "Head", ITEM),
            f("chest", "Torse", "Chest", ITEM),
            f("legs", "Jambes", "Legs", ITEM),
            f("feet", "Pieds", "Feet", ITEM),
            f("body", "Corps (loup, cheval)", "Body (wolf, horse)", ITEM),
        ),
    ),
    f("slots", "Inventaire", "Inventory", { kind: "map", keyNode: values(...SLOT_NAMES), value: ITEM, itemLabel: ["Ajouter un emplacement", "Add a slot"] }),
    f("effects", "Effets", "Effects", EFFECTS),
    f(
        "flags",
        "État",
        "State",
        obj(
            f("is_on_ground", "Au sol", "On the ground", BOOL),
            f("is_sneaking", "Accroupi", "Sneaking", BOOL),
            f("is_sprinting", "Court", "Sprinting", BOOL),
            f("is_swimming", "Nage", "Swimming", BOOL),
            f("is_flying", "Vole", "Flying", BOOL),
            f("is_on_fire", "En feu", "On fire", BOOL),
            f("is_baby", "Bébé", "Baby", BOOL),
        ),
    ),
    f("location", "Lieu", "Location", LOCATION),
    f("stepping_on", "Bloc sous les pieds", "Block under the feet", LOCATION),
    f("movement_affected_by", "Bloc qui agit sur le déplacement", "Block affecting movement", LOCATION),
    f(
        "distance",
        "Distance",
        "Distance",
        obj(f("absolute", "Totale", "Total", DOUBLES), f("horizontal", "Horizontale", "Horizontal", DOUBLES), f("x", "X", "X", DOUBLES), f("y", "Y", "Y", DOUBLES), f("z", "Z", "Z", DOUBLES)),
    ),
    f(
        "movement",
        "Mouvement (blocs par seconde)",
        "Movement (blocks per second)",
        obj(
            f("speed", "Vitesse", "Speed", DOUBLES),
            f("horizontal_speed", "Vitesse horizontale", "Horizontal speed", DOUBLES),
            f("vertical_speed", "Vitesse verticale", "Vertical speed", DOUBLES),
            f("fall_distance", "Hauteur de chute", "Fall distance", DOUBLES),
            f("x", "X", "X", DOUBLES),
            f("y", "Y", "Y", DOUBLES),
            f("z", "Z", "Z", DOUBLES),
        ),
    ),
    f("vehicle", "Monture ou véhicule", "Vehicle", entity),
    f("passenger", "Passager", "Passenger", entity),
    f("targeted_entity", "Entité ciblée", "Targeted entity", entity),
    f("team", "Équipe", "Team", { kind: "text" }),
    f("periodic_tick", "Seulement tous les N ticks", "Only every N ticks", { kind: "number", integer: true, min: 1, initial: 20 }),
    f("nbt", "NBT", "NBT", SNBT),
);

const DAMAGE: Node = obj(
    f("tags", "Tags du type de dégâts", "Damage type tags", {
        kind: "list",
        itemLabel: ["Ajouter un tag", "Add a tag"],
        item: obj(req("id", "Tag", "Tag", { kind: "tag", registry: "damage_types" }), req("expected", "Attendu", "Expected", BOOL)),
    }),
    f("source_entity", "Entité responsable", "Source entity", entity),
    f("direct_entity", "Entité directe (flèche…)", "Direct entity (arrow…)", entity),
    f("is_direct", "Dégâts directs", "Direct damage", BOOL),
);

// --- Conditions ---------------------------------------------------------------------------------

export const ADD_CONDITION: Text = ["Ajouter une condition", "Add a condition"];
const TERMS: Field[] = [req("terms", "Conditions", "Conditions", { kind: "list", item: condition, itemLabel: ADD_CONDITION })];

export const CONDITION: Extract<Node, { kind: "dispatch" }> = {
    kind: "dispatch",
    key: "condition",
    variants: {
        "minecraft:entity_properties": { label: ["Joueur ou entité", "Player or entity"], fields: [req("entity", "Entité", "Entity", ENTITY_TARGET), f("predicate", "Critères", "Criteria", entity)] },
        "minecraft:location_check": {
            label: ["Lieu", "Location"],
            fields: [
                f("predicate", "Critères", "Criteria", LOCATION),
                f("offsetX", "Décalage X", "X offset", { kind: "number", integer: true }),
                f("offsetY", "Décalage Y", "Y offset", { kind: "number", integer: true }),
                f("offsetZ", "Décalage Z", "Z offset", { kind: "number", integer: true }),
            ],
        },
        "minecraft:weather_check": { label: ["Météo", "Weather"], fields: [f("raining", "Il pleut", "Raining", BOOL), f("thundering", "Orage", "Thundering", BOOL)] },
        "minecraft:time_check": {
            label: ["Heure", "Time"],
            fields: [req("value", "Ticks", "Ticks", { kind: "computedRange" }), f("period", "Recommence tous les (24000 = 1 jour)", "Repeats every (24000 = 1 day)", { kind: "number", integer: true, min: 1, initial: 24000 })],
        },
        "minecraft:entity_scores": {
            label: ["Scores", "Scores"],
            fields: [
                req("entity", "Entité", "Entity", ENTITY_TARGET),
                req("scores", "Objectifs", "Objectives", { kind: "map", keyNode: { kind: "text" }, value: { kind: "computedRange" }, itemLabel: ["Ajouter un objectif", "Add an objective"] }),
            ],
        },
        "minecraft:all_of": { label: ["Toutes…", "All of..."], fields: TERMS },
        "minecraft:any_of": { label: ["L'une de…", "Any of..."], fields: TERMS },
        "minecraft:inverted": { label: ["Inverse", "Not"], fields: [req("term", "Condition inversée", "Reversed condition", condition)] },
        "minecraft:reference": { label: ["Autre prédicat", "Other predicate"], fields: [req("name", "Prédicat", "Predicate", id("predicates"))] },
        "minecraft:random_chance": { label: ["Hasard", "Random chance"], fields: [req("chance", "Chance (0 à 1)", "Chance (0 to 1)", number)] },
        "minecraft:value_check": { label: ["Comparer un nombre", "Compare a number"], fields: [req("value", "Nombre", "Number", number), req("range", "Doit être", "Must be", { kind: "computedRange" })] },
        "minecraft:random_chance_with_enchanted_bonus": {
            label: ["Hasard avec bonus d'enchantement", "Random chance with enchantment bonus"],
            fields: [
                req("enchantment", "Enchantement", "Enchantment", id("enchantments")),
                req("unenchanted_chance", "Chance sans enchantement", "Chance without enchantment", { kind: "number", min: 0, max: 1 }),
                req("enchanted_chance", "Chance avec", "Chance with", levelValue),
            ],
        },
        "minecraft:table_bonus": {
            label: ["Chance selon l'enchantement", "Chance by enchantment level"],
            fields: [
                req("enchantment", "Enchantement", "Enchantment", id("enchantments")),
                req("chances", "Chance par niveau", "Chance per level", { kind: "list", item: { kind: "number", min: 0, max: 1 }, itemLabel: ["Ajouter un niveau", "Add a level"], nonEmpty: true }),
            ],
        },
        "minecraft:survives_explosion": { label: ["Survit à l'explosion", "Survives the explosion"], fields: [] },
        "minecraft:killed_by_player": { label: ["Tué par un joueur", "Killed by a player"], unavailable: "never", fields: [] },
        "minecraft:match_tool": { label: ["Outil utilisé", "Tool used"], unavailable: "never", fields: [f("predicate", "Critères", "Criteria", ITEM)] },
        "minecraft:block_state_property": {
            label: ["Bloc cassé", "Broken block"],
            unavailable: "never",
            fields: [req("block", "Bloc", "Block", id("blocks")), f("properties", "Propriétés", "Properties", STATE)],
        },
        "minecraft:damage_source_properties": { label: ["Dégâts reçus", "Damage taken"], unavailable: "never", fields: [f("predicate", "Critères", "Criteria", DAMAGE)] },
        "minecraft:enchantment_active_check": { label: ["Enchantement actif", "Active enchantment"], unavailable: "error", fields: [req("active", "Actif", "Active", BOOL)] },
    },
};

// --- Outils -------------------------------------------------------------------------------------

export const resolve = (node: Node): Exclude<Node, { kind: "lazy" }> => {
    let n = node;
    while (n.kind === "lazy") n = n.get();
    return n;
};

/** Type d'une valeur « dispatch » ; undefined pour une valeur simple. */
export function variantOf(node: Extract<Node, { kind: "dispatch" }>, value: unknown): { type: string; variant?: Variant } | undefined {
    if (!isObject(value)) return undefined;
    const raw = value[node.key] ?? node.untyped;
    const type = typeof raw === "string" ? fullId(raw) : "";
    return { type, variant: node.variants[type] };
}

/** Clé réellement écrite dans l'objet pour ce champ. */
export function keyIn(node: Extract<Node, { kind: "object" }>, value: Record<string, unknown>, field: Field): string {
    return node.namespaced && !(field.key in value) ? field.key.replace("minecraft:", "") : field.key;
}

const requiredDefaults = (fields: Field[]) => Object.fromEntries(fields.filter((x) => x.required).map((x) => [x.key, defaultOf(x.node)]));

export function createVariant(node: Extract<Node, { kind: "dispatch" }>, type: string, previous?: unknown): Record<string, unknown> {
    const fields = node.variants[type]?.fields ?? [];
    // Passer de « toutes » à « l'une de » garde le contenu.
    const kept = isObject(previous) ? Object.fromEntries(fields.filter((x) => x.key in previous).map((x) => [x.key, previous[x.key]])) : {};
    // Les critères sont ce qu'on vient remplir : autant les ouvrir tout de suite.
    const criteria = fields.filter((x) => x.key === "predicate").map((x) => [x.key, defaultOf(x.node)]);
    return { [node.key]: type, ...requiredDefaults(fields), ...Object.fromEntries(criteria), ...kept };
}

export function defaultOf(node: Node): unknown {
    const n = resolve(node);
    switch (n.kind) {
        case "bool":
            return true;
        case "number":
            return n.initial ?? n.min ?? 0;
        case "enum":
            return n.options[0].value;
        case "text":
        case "id":
        case "ids":
        case "tag":
            return "";
        case "list":
            return [];
        case "snbt":
            return "{}";
        case "object":
            return requiredDefaults(n.fields);
        case "dispatch":
            return n.scalar ? defaultOf(n.scalar.node) : createVariant(n, Object.keys(n.variants)[0]);
        case "either":
            return defaultOf(n.options[0].node);
        default:
            return {};
    }
}

/** Champs vides que Minecraft refuserait, avec leur emplacement. */
export function emptyFields(node: Node, value: unknown, where: string[] = []): string[] {
    const n = resolve(node);
    const here = [where.join(" › ")];
    const fields = (list: Field[], data: Record<string, unknown>, key: (x: Field) => string) =>
        list.flatMap((x) => {
            const v = data[key(x)];
            if (v === undefined) return x.required ? [[...where, tx(x.label)].join(" › ")] : [];
            return emptyFields(x.node, v, [...where, tx(x.label)]);
        });
    switch (n.kind) {
        case "id":
        case "tag":
            return value === "" || value === undefined ? here : [];
        case "ids":
            return value === "" || value === undefined || (Array.isArray(value) && value.includes("")) ? here : [];
        case "number":
            return value === undefined ? here : [];
        case "object":
            return isObject(value) ? fields(n.fields, value, (x) => keyIn(n, value, x)) : [];
        case "dispatch": {
            const found = variantOf(n, value);
            if (!found) return n.scalar ? emptyFields(n.scalar.node, value, where) : here;
            return found.variant ? fields(found.variant.fields, value as Record<string, unknown>, (x) => x.key) : [];
        }
        case "list":
            if (!Array.isArray(value)) return [];
            if (n.nonEmpty && value.length === 0) return here;
            return value.flatMap((v, i) => emptyFields(n.item, v, [...where, String(i + 1)]));
        case "map":
            return isObject(value) ? Object.entries(value).flatMap(([k, v]) => (k === "" ? here : emptyFields(n.value, v, [...where, k]))) : [];
        case "computedRange":
            return isObject(value) ? ["min", "max"].flatMap((k) => (value[k] === undefined ? [] : emptyFields(NUMBER, value[k], [...where, k]))) : [];
        case "either": {
            const option = n.options.find((o) => o.matches(value));
            return option ? emptyFields(option.node, value, where) : [];
        }
        default:
            return [];
    }
}

export { NUMBER };

/** Conditions et nombres que Minecraft ne peut pas évaluer hors d'un butin, donc dans une quête. */
export function unavailableIn(value: unknown): { label: string; reason: "never" | "error" }[] {
    const out = new Map<string, "never" | "error">();
    const walk = (v: unknown) => {
        if (Array.isArray(v)) return v.forEach(walk);
        if (!isObject(v)) return;
        const found = typeof v.condition === "string" ? CONDITION.variants[fullId(v.condition)] : undefined;
        if (found?.unavailable) out.set(tx(found.label), found.unavailable);
        else if (found && "entity" in v && v.entity !== "this") out.set(`${tx(found.label)} (${String(v.entity)})`, "never");
        if (typeof v.type === "string" && fullId(v.type) === "minecraft:enchantment_level" && "amount" in v) out.set(tx(["Niveau d'enchantement", "Enchantment level"]), "error");
        Object.values(v).forEach(walk);
    };
    walk(value);
    return [...out].map(([label, reason]) => ({ label, reason }));
}

/** Contenu d'un fichier de prédicat, vu comme une liste : un tableau veut dire « toutes ces conditions ». */
export const conditionsOf = (predicate: unknown): unknown[] => (Array.isArray(predicate) ? predicate : [predicate]);
export const toPredicate = (conditions: unknown[]): unknown => (conditions.length === 1 ? conditions[0] : conditions);

export function conditionLabel(value: unknown): string {
    const found = variantOf(CONDITION, value);
    return found?.variant ? tx(found.variant.label) : (found?.type ?? "?");
}
