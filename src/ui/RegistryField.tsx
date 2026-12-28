import { useEffect, useMemo, useRef, useState } from "react";
import { LayoutGrid, Pencil, Plus, Search } from "lucide-react";
import { useDatasetStore } from "../store/useDatasetStore";
import type { GameRegistryItem } from "../types/QuestTypes";
import { t } from "../i18n";
import { useQuestStore } from "../store/useQuestStore";
import { usePredicateStore } from "../store/usePredicateStore";
import { resolveText } from "../lib/translations";
import { conditionLabel, conditionsOf } from "../lib/predicateSchema";
import { ItemIcon } from "./ItemIcon";
import { PredicateModal, createPredicate } from "./PredicatesView";
import { Modal } from "./Modal";

const REGISTRY_NAMES: Record<string, string> = {
    items: "Objets",
    blocks: "Blocs",
    entities: "Entités",
    biomes: "Biomes",
    structures: "Structures",
    loot_tables: "Tables de butin",
    quests: "Quêtes",
    advancements: "Progrès",
    predicates: "Prédicats",
    dimensions: "Dimensions",
    recipes: "Recettes",
    effects: "Effets",
    enchantments: "Enchantements",
    fluids: "Fluides",
    damage_types: "Types de dégâts",
    potions: "Potions",
    attributes: "Attributs",
    trim_materials: "Matériaux de garniture",
    trim_patterns: "Motifs de garniture",
    jukebox_songs: "Musiques",
    custom_stats: "Statistiques",
    cat_variants: "Variantes de chat",
    frog_variants: "Variantes de grenouille",
    wolf_variants: "Variantes de loup",
    painting_variants: "Tableaux",
};
export const registryName = (type: string) => (REGISTRY_NAMES[type] ? t(REGISTRY_NAMES[type]) : type);

function useRegistry(registryType: string) {
    const datasets = useDatasetStore((s) => s.datasets);
    const activeDatasetId = useDatasetStore((s) => s.activeDatasetId);
    const getRegistryItems = useDatasetStore((s) => s.getRegistryItems);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const known = useMemo(() => getRegistryItems(registryType), [getRegistryItems, registryType, datasets, activeDatasetId]);
    const own = useProjectItems(registryType);
    return useMemo(() => {
        if (own.length === 0) return known;
        const ids = new Set(own.map((i) => i.id));
        return [...own, ...known.filter((i) => !ids.has(i.id))];
    }, [known, own]);
}

const NONE: GameRegistryItem[] = [];

/** Ce qui est en cours d'édition n'est pas encore dans les listes du jeu. */
function useProjectItems(registryType: string): GameRegistryItem[] {
    const quests = useQuestStore((s) => s.quests);
    const translations = useQuestStore((s) => s.translations);
    const locale = useQuestStore((s) => s.previewLocale);
    const predicates = usePredicateStore((s) => s.predicates);
    return useMemo(() => {
        if (registryType === "quests") return quests.map((q) => ({ id: q.id, name: resolveText(translations, locale, q.name).text }));
        if (registryType === "predicates") return Object.entries(predicates).map(([id, content]) => ({ id, name: conditionsOf(content).map(conditionLabel).join(", ") }));
        return NONE;
    }, [registryType, quests, translations, locale, predicates]);
}

/** Les autres listes n'ont pas une image par élément : elles s'affichent en lignes, avec leur nom. */
const WITH_IMAGES = ["items", "blocks", "entities"];

/** Tags du registre, sous la même forme que ses éléments (identifiant avec « # »). */
function useTags(registryType: string): Tag[] {
    const table = useDatasetStore((s) => s.getTags(registryType));
    return useMemo(
        () => Object.entries(table).map(([id, values]) => ({ id: `#${id}`, name: id.split(":").pop()!.replace(/[_/]/g, " "), namespace: id.split(":")[0], values })),
        [table],
    );
}

type Tag = GameRegistryItem & { values: string[] };

const isTagId = (id: string) => id.startsWith("#");

function matches(item: GameRegistryItem, query: string) {
    if (isTagId(item.id)) query = query.replace(/^#/, "");
    return item.id.toLowerCase().includes(query) || (item.name ?? "").toLowerCase().includes(query);
}

type Props = { registryType: string; allowTags?: boolean; /** Seulement des tags, toujours avec « # ». */ tagsOnly?: boolean; value: string; onChange: (v: string) => void };

export function RegistryField({ registryType, allowTags = false, tagsOnly = false, value, onChange }: Props) {
    const items = useRegistry(registryType);
    const tags = useTags(registryType);
    const [open, setOpen] = useState(false);
    const [picker, setPicker] = useState(false);
    const [active, setActive] = useState(0);
    const root = useRef<HTMLDivElement>(null);

    const selected = items.find((i) => i.id === value);
    const selectedTag = isTagId(value) ? tags.find((tag) => tag.id === value) : undefined;
    const hint = isTagId(value) ? (selectedTag ? t("{n} élément(s)", { n: selectedTag.values.length }) : t("Tag absent de la liste")) : selected?.name;
    const suggestions = useMemo(() => {
        const q = (value || "").toLowerCase().trim();
        // « # » cherche seulement parmi les tags.
        const list: GameRegistryItem[] = isTagId(q) || tagsOnly ? (allowTags || tagsOnly ? tags : []) : items;
        return (q ? list.filter((i) => matches(i, q)) : list).slice(0, 8);
    }, [items, tags, allowTags, tagsOnly, value]);

    useEffect(() => {
        if (!open) return;
        const close = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
        window.addEventListener("pointerdown", close);
        return () => window.removeEventListener("pointerdown", close);
    }, [open]);

    const pick = (id: string) => {
        onChange(id);
        setOpen(false);
    };

    return (
        <div className="registry-field" ref={root}>
            <button type="button" className="slot" onClick={() => setPicker(true)} title={t("Parcourir : {type}", { type: registryName(registryType) })}>
                {value ? <ItemIcon id={value} registryType={registryType} size={28} /> : <Search size={16} />}
            </button>
            <div className="registry-input">
                <input
                    className="mono"
                    value={value ?? ""}
                    placeholder={t(allowTags ? "Rechercher : {type} (# pour les tags)" : "Rechercher : {type}", { type: registryName(registryType) })}
                    onFocus={() => setOpen(true)}
                    onChange={(e) => {
                        onChange(e.target.value);
                        setOpen(true);
                        setActive(0);
                    }}
                    onKeyDown={(e) => {
                        if (!open || suggestions.length === 0) return;
                        if (e.key === "ArrowDown") {
                            e.preventDefault();
                            setActive((a) => Math.min(a + 1, suggestions.length - 1));
                        } else if (e.key === "ArrowUp") {
                            e.preventDefault();
                            setActive((a) => Math.max(a - 1, 0));
                        } else if (e.key === "Enter") {
                            e.preventDefault();
                            pick(suggestions[active].id);
                        } else if (e.key === "Escape") setOpen(false);
                    }}
                />
                {hint && <span className="registry-name">{hint}</span>}
                {open && suggestions.length > 0 && (
                    <ul className="suggestions" role="listbox">
                        {suggestions.map((item, i) => (
                            <li
                                key={item.id}
                                role="option"
                                aria-selected={i === active}
                                className={i === active ? "active" : ""}
                                onPointerDown={(e) => {
                                    e.preventDefault();
                                    pick(item.id);
                                }}
                                onPointerEnter={() => setActive(i)}
                            >
                                <ItemIcon id={item.id} registryType={registryType} size={22} />
                                <span className="sugg-name">{item.name || item.id}</span>
                                <span className="sugg-id mono">{item.id}</span>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
            <button type="button" className="btn icon" onClick={() => setPicker(true)} title={t("Ouvrir la grille")}>
                <LayoutGrid size={15} />
            </button>
            {registryType === "predicates" && <PredicateButton value={value} onCreate={onChange} />}
            {picker && (
                <ResourcePicker
                    registryType={registryType}
                    tagsOnly={tagsOnly}
                    allowTags={allowTags}
                    current={value}
                    onClose={() => setPicker(false)}
                    onSelect={(id) => {
                        onChange(id);
                        setPicker(false);
                    }}
                />
            )}
        </div>
    );
}

/** Crée un prédicat, ou ouvre celui qui est choisi. */
function PredicateButton({ value, onCreate }: { value: string; onCreate: (id: string) => void }) {
    const exists = usePredicateStore((s) => value in s.predicates);
    const [open, setOpen] = useState(false);
    const create = async () => {
        const id = await createPredicate();
        if (!id) return;
        onCreate(id);
        setOpen(true);
    };
    return (
        <>
            <button type="button" className="btn" onClick={() => (exists ? setOpen(true) : void create())}>
                {exists ? <Pencil size={14} /> : <Plus size={14} />} {exists ? t("Modifier") : t("Créer")}
            </button>
            {open && exists && <PredicateModal id={value} onClose={() => setOpen(false)} />}
        </>
    );
}

const PAGE = 120;

type PickerProps = { registryType: string; current: string; onSelect: (id: string) => void };

function ResourcePicker({ allowTags, tagsOnly, onClose, ...props }: PickerProps & { allowTags: boolean; tagsOnly: boolean; onClose: () => void }) {
    const [tab, setTab] = useState<"items" | "tags">(tagsOnly || (allowTags && isTagId(props.current)) ? "tags" : "items");
    return (
        <Modal title={registryName(props.registryType)} onClose={onClose} wide>
            {allowTags && (
                <div className="segmented picker-tabs" role="radiogroup">
                    <button type="button" role="radio" aria-checked={tab === "items"} className={tab === "items" ? "on" : ""} onClick={() => setTab("items")}>
                        {t("Éléments")}
                    </button>
                    <button type="button" role="radio" aria-checked={tab === "tags"} className={tab === "tags" ? "on" : ""} onClick={() => setTab("tags")}>
                        {t("Tags")}
                    </button>
                </div>
            )}
            {tab === "tags" ? <TagPicker {...props} /> : <ItemPicker {...props} />}
        </Modal>
    );
}

/** Liste des tags à gauche, contenu du tag choisi à droite. */
function TagPicker({ registryType, current, onSelect }: PickerProps) {
    const tags = useTags(registryType);
    const items = useRegistry(registryType);
    const [query, setQuery] = useState("");
    const [shownId, setShownId] = useState(isTagId(current) ? current : "");

    const filtered = useMemo(() => {
        const q = query.toLowerCase().trim();
        return q ? tags.filter((tag) => matches(tag, q)) : tags;
    }, [tags, query]);
    const shown = tags.find((tag) => tag.id === shownId);
    const names = useMemo(() => new Map(items.map((i) => [i.id, i.name])), [items]);

    // Un tag de mod absent de la liste peut être écrit à la main.
    const typed = query.trim() ? `#${query.trim().replace(/^#/, "")}` : "";
    const custom = /^#[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(typed) && !tags.some((tag) => tag.id === typed) ? typed : null;

    return (
        <>
            <div className="picker-bar">
                <label className="search">
                    <Search size={14} />
                    <input autoFocus value={query} placeholder={t("Rechercher un tag")} onChange={(e) => setQuery(e.target.value)} />
                </label>
                {custom && (
                    <button className="btn" onClick={() => onSelect(custom)}>
                        {t("Utiliser « {id} »", { id: custom })}
                    </button>
                )}
                <span className="muted small">{t("{n} résultat(s)", { n: filtered.length })}</span>
            </div>
            <div className="tag-picker">
                <div className="tag-list">
                    {filtered.map((tag) => (
                        <button key={tag.id} type="button" className={tag.id === shownId ? "on" : ""} onClick={() => setShownId(tag.id)} onDoubleClick={() => onSelect(tag.id)}>
                            <ItemIcon id={tag.id} registryType={registryType} size={24} />
                            <span className="mono">{tag.id}</span>
                            <span className="muted small">{tag.values.length}</span>
                        </button>
                    ))}
                    {filtered.length === 0 && <p className="muted empty-inline">{t("Aucun résultat.")}</p>}
                </div>
                <div className="tag-content">
                    {shown ? (
                        <>
                            <div className="tag-content-head">
                                <div>
                                    <strong className="mono">{shown.id}</strong>
                                    <div className="muted small">{t("{n} élément(s)", { n: shown.values.length })}</div>
                                </div>
                                <button className="btn primary" onClick={() => onSelect(shown.id)}>
                                    {t("Utiliser ce tag")}
                                </button>
                            </div>
                            <ul>
                                {shown.values.map((id) => (
                                    <li key={id} title={id}>
                                        <ItemIcon id={id} registryType={registryType} size={24} />
                                        <span>{names.get(id) || id}</span>
                                    </li>
                                ))}
                            </ul>
                            {shown.values.length === 0 && <p className="muted empty-inline">{t("Ce tag est vide.")}</p>}
                        </>
                    ) : (
                        <p className="muted empty-inline">{t("Cliquez sur un tag pour voir son contenu.")}</p>
                    )}
                </div>
            </div>
        </>
    );
}

function ItemPicker({
    registryType,
    current,
    onSelect,
}: PickerProps) {
    const items = useRegistry(registryType);
    const [query, setQuery] = useState("");
    const [ns, setNs] = useState("all");
    const [limit, setLimit] = useState(PAGE);
    const [hover, setHover] = useState<GameRegistryItem | null>(null);

    const namespaces = useMemo(() => [...new Set(items.map((i) => i.namespace || i.id.split(":")[0]))].sort(), [items]);
    const filtered = useMemo(() => {
        const q = query.toLowerCase().trim();
        return items.filter((i) => (ns === "all" || (i.namespace || i.id.split(":")[0]) === ns) && (!q || matches(i, q)));
    }, [items, query, ns]);

    const shown = hover ?? items.find((i) => i.id === current) ?? null;
    const images = WITH_IMAGES.includes(registryType);
    // Un identifiant absent de la liste peut être écrit à la main.
    const custom = query.includes(":") && !items.some((i) => i.id === query.trim()) ? query.trim() : null;

    return (
        <>
            <div className="picker-bar">
                <label className="search">
                    <Search size={14} />
                    <input
                        autoFocus
                        value={query}
                        placeholder={t("Rechercher par nom ou identifiant")}
                        onChange={(e) => {
                            setQuery(e.target.value);
                            setLimit(PAGE);
                        }}
                    />
                </label>
                {namespaces.length > 1 && (
                    <select value={ns} onChange={(e) => setNs(e.target.value)} style={{ width: "auto" }}>
                        <option value="all">{t("Tous les namespaces")}</option>
                        {namespaces.map((n) => (
                            <option key={n} value={n}>
                                {n}
                            </option>
                        ))}
                    </select>
                )}
                <span className="muted small">{t("{n} résultat(s)", { n: filtered.length })}</span>
            </div>
            {!images && (
                <div className="tag-list picker-rows">
                    {filtered.slice(0, limit).map((item) => (
                        <button key={item.id} type="button" className={item.id === current ? "on" : ""} onClick={() => onSelect(item.id)}>
                            <ItemIcon id={item.id} registryType={registryType} size={24} />
                            <strong>{item.name || item.id}</strong>
                            <span className="mono muted">{item.id}</span>
                        </button>
                    ))}
                    {filtered.length === 0 && <p className="muted empty-inline">{t("Aucun résultat.")}</p>}
                </div>
            )}
            {images && <div className="picker-grid" onPointerLeave={() => setHover(null)}>
                {filtered.slice(0, limit).map((item) => (
                    <button
                        key={item.id}
                        className={item.id === current ? "cell selected" : "cell"}
                        title={`${item.name ?? ""}\n${item.id}`}
                        onPointerEnter={() => setHover(item)}
                        onFocus={() => setHover(item)}
                        onClick={() => onSelect(item.id)}
                    >
                        <ItemIcon id={item.id} registryType={registryType} size={32} />
                    </button>
                ))}
                {filtered.length === 0 && <p className="muted empty-inline">{t("Aucun résultat.")}</p>}
            </div>}
            {filtered.length > limit && (
                <button className="btn ghost more" onClick={() => setLimit((l) => l + PAGE)}>
                    {t("Afficher plus ({n} restants)", { n: filtered.length - limit })}
                </button>
            )}
            {(images || custom) && <div className="picker-info">
                {shown && images ? (
                    <>
                        <ItemIcon id={shown.id} registryType={registryType} size={40} />
                        <div>
                            <strong>{shown.name || shown.id}</strong>
                            <div className="mono muted">{shown.id}</div>
                        </div>
                    </>
                ) : (
                    images && <span className="muted">{t("Survolez un élément pour voir ses détails.")}</span>
                )}
                {custom && (
                    <button className="btn spacer-left" onClick={() => onSelect(custom)}>
                        {t("Utiliser « {id} »", { id: custom })}
                    </button>
                )}
            </div>}
        </>
    );
}
