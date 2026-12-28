import { useState } from "react";
import { Archive, Award, Castle, Droplets, FileCheck, FlaskConical, Ghost, Globe, Package, ScrollText, Swords, Trees, Wand2, type LucideIcon } from "lucide-react";

import { IS_MOD } from "../mod/mode";
import { useDatasetStore } from "../store/useDatasetStore";
import { useQuestStore } from "../store/useQuestStore";
import { questIcon } from "../lib/questIcon";

const RENDERS = `${import.meta.env.BASE_URL}renders/`;

const FALLBACK: Record<string, LucideIcon> = {
    biomes: Trees,
    structures: Castle,
    entities: Ghost,
    quests: ScrollText,
    predicates: FileCheck,
    advancements: Award,
    loot_tables: Archive,
    dimensions: Globe,
    fluids: Droplets,
    effects: FlaskConical,
    potions: FlaskConical,
    enchantments: Wand2,
    damage_types: Swords,
};

/** Chemin du rendu d'un objet vanilla dans public/renders, ou null si on ne peut pas en avoir. */
export function renderUrl(id: string, registryType = "items"): string | null {
    const [ns, raw] = id.includes(":") ? id.split(":", 2) : ["minecraft", id];
    if (IS_MOD) {
        // Dessiné par le jeu : marche aussi pour les objets des mods.
        return raw && ["items", "blocks", "entities"].includes(registryType) ? `/api/icon/${registryType}/${ns}/${raw}` : null;
    }
    if (ns !== "minecraft" || !raw) return null;
    if (!["items", "blocks", "entities"].includes(registryType)) return null;
    // Les entités sont représentées par leur œuf d'apparition.
    if (registryType === "entities") return `${RENDERS}${raw}_spawn_egg.png`;
    return `${RENDERS}${raw}.png`;
}

/** Ce qui n'a pas d'image est représenté par un objet, quand on en trouve un. */
function useIconSource(id: string, type: string): { id: string; type: string } {
    const quest = useQuestStore((s) => (type === "quests" ? s.quests.find((q) => q.id === id) : undefined));
    const items = useDatasetStore((s) => s.getRegistryItems);
    if (type === "quests") return (quest && questIcon(quest)) || { id, type };
    if (type === "advancements") {
        const icon = items(type).find((i) => i.id === id)?.icon;
        return icon ? { id: icon, type: "items" } : { id, type };
    }
    if (type === "recipes") return { id, type: "items" };
    if (type === "loot_tables") {
        const [, ns, folder, name] = /^([^:]+):(blocks|entities)\/([^/]+)/.exec(id) ?? [];
        if (folder) return { id: `${ns}:${name}`, type: folder };
    }
    return { id, type };
}

type Props = { id: string; registryType?: string; size?: number; className?: string };

/** Un tag est représenté par son premier élément, marqué d'un « # ». */
export function ItemIcon(props: Props) {
    return props.id.startsWith("#") ? <TagIcon {...props} /> : <SingleIcon {...props} />;
}

function TagIcon({ id, registryType = "items", size = 32, className = "" }: Props) {
    const first = useDatasetStore((s) => s.getTags(registryType)[id.slice(1)]?.[0]);
    return (
        <span className={`tag-icon ${className}`} style={{ width: size, height: size }}>
            <SingleIcon id={first ?? ""} registryType={registryType} size={size} />
            <span className="tag-mark" style={{ fontSize: Math.max(9, Math.round(size * 0.4)) }} aria-hidden>
                #
            </span>
        </span>
    );
}

function SingleIcon({ id, registryType = "items", size = 32, className = "" }: Props) {
    const source = useIconSource(id, registryType);
    const url = source.id.startsWith("#") ? null : renderUrl(source.id, source.type);
    const [failed, setFailed] = useState<string | null>(null);

    if (url && failed !== url) {
        return (
            <img
                className={`item-icon ${className}`}
                src={url}
                alt=""
                width={size}
                height={size}
                loading="lazy"
                draggable={false}
                onError={() => setFailed(url)}
            />
        );
    }
    const Icon = FALLBACK[registryType] ?? Package;
    return (
        <span className={`item-icon fallback ${className}`} style={{ width: size, height: size }} aria-hidden>
            <Icon size={Math.round(size * 0.6)} />
        </span>
    );
}
