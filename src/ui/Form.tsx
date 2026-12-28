import { useState } from "react";
import {
    Archive,
    ArrowDown,
    ArrowUp,
    Award,
    Ban,
    BarChart3,
    ChevronDown,
    ChevronRight,
    Copy,
    FileCheck,
    Gem,
    GitBranch,
    Languages,
    ListChecks,
    Hand,
    MapPin,
    MessageCircle,
    Play,
    Puzzle,
    ScrollText,
    Sparkles,
    Trash2,
    Wand2,
    type LucideIcon,
} from "lucide-react";
import type { ConditionData, EntityDefinition, FieldDefinition, RewardData, TaskData } from "../types/QuestTypes";
import { registry, registryTypeOf } from "../lib/Registry";
import { useQuestStore } from "../store/useQuestStore";
import { useProjectStore } from "../store/useProjectStore";
import { useExtensionStore } from "../extensions/useExtensionStore";
import { looksLikeKey, resolveText, suggestKey } from "../lib/translations";
import { isRtl, localeInfo } from "../data/mcLocales";
import { t } from "../i18n";
import { tl } from "../i18n/labels";
import { ItemIcon } from "./ItemIcon";
import { RegistryField } from "./RegistryField";
import { RawJson } from "./RawJson";
import { AddMenu } from "./AddMenu";
import { Choice } from "./Choice";
import { askText } from "./Modal";

type Path = (string | number)[];
type Data = Record<string, any>;

const TYPE_ICONS: Record<string, LucideIcon> = {
    "questslib:stat": BarChart3,
    "questslib:location": MapPin,
    "questslib:any": GitBranch,
    "questslib:all": ListChecks,
    "questslib:manual": Hand,
    "questslib:dialogue": MessageCircle,
    "questslib:start_quest": Play,
    "questslib:item": Gem,
    "questslib:loot_table": Archive,
    "questslib:experience": Sparkles,
    "questslib:quest": ScrollText,
    "questslib:level": Sparkles,
    "questslib:advancement": Award,
    "questslib:predicate": FileCheck,
    "questslib:not": Ban,
};
export const typeIcon = (typeId: string): LucideIcon => TYPE_ICONS[typeId] ?? Puzzle;

type Kind = "task" | "reward" | "condition";
const LIST_KINDS: Partial<Record<FieldDefinition["type"], Kind>> = { taskList: "task", rewardList: "reward", conditionList: "condition", condition: "condition" };

/** Formulaire généré à partir d'une définition du registre. */
export function DynamicForm({ definition, data, path, depth = 0, skip = [] }: { definition: EntityDefinition; data: Data; path: Path; depth?: number; skip?: string[] }) {
    const update = useQuestStore((s) => s.updateValueAt);
    const simple = definition.fields.filter((f) => !LIST_KINDS[f.type] && !skip.includes(f.key) && (!f.subtaskOnly || depth > 1));
    const lists = definition.fields.filter((f) => LIST_KINDS[f.type]);

    return (
        <div className="form">
            {simple.length > 0 && (
                <div className="field-grid">
                    {simple.map((field) => (
                        <Field key={field.key} field={field} value={data[field.key]} parent={data} onChange={(v) => update([...path, field.key], v)} />
                    ))}
                </div>
            )}
            {definition.raw && <RawJson data={data} onChange={(v) => update(path, v)} />}
            {lists.map((field) => {
                const value = data[field.key];
                const single = field.type === "condition";
                return (
                    <EntityList
                        key={field.key}
                        kind={LIST_KINDS[field.type]!}
                        label={tl(field.label)}
                        single={single}
                        items={single ? (value ? [value] : []) : Array.isArray(value) ? value : []}
                        path={[...path, field.key]}
                        depth={depth}
                    />
                );
            })}
        </div>
    );
}

function Field({ field, value, parent, onChange }: { field: FieldDefinition; value: any; parent: Data; onChange: (v: any) => void }) {
    const wide = field.multiline || field.type === "registrySelector" || field.translatable;
    const registryType = registryTypeOf(field, parent);

    let control;
    if (field.translatable) {
        control = <TranslatableInput field={field} value={value ?? ""} ownerId={parent.id ?? ""} onChange={onChange} />;
    } else if (field.type === "text") {
        control = field.multiline ? (
            <textarea rows={3} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />
        ) : (
            <input className={field.key === "id" || field.key.endsWith("table") ? "mono" : ""} value={value ?? ""} onChange={(e) => onChange(e.target.value)} />
        );
    } else if (field.type === "number") {
        control = (
            <input
                type="number"
                min={field.min}
                max={field.max}
                step={field.step}
                value={value ?? ""}
                onChange={(e) => onChange(e.target.value === "" ? undefined : Number(e.target.value))}
            />
        );
    } else if (field.type === "boolean") {
        control = (
            <label className="switch">
                <input type="checkbox" checked={Boolean(value ?? field.defaultValue)} onChange={(e) => onChange(e.target.checked)} />
                <span />
            </label>
        );
    } else if (field.type === "select") {
        control = <Choice options={(field.options ?? []).map((o) => ({ value: o.value, label: tl(o.label) }))} value={value ?? field.fallback} onChange={onChange} />;
    } else if (field.type === "registrySelector") {
        control = <RegistryField registryType={registryType} allowTags={field.allowTags} value={value ?? ""} onChange={onChange} />;
    }

    return (
        <div className={wide ? "field wide" : "field"}>
            <span className="field-label">
                {tl(field.label)}
                {field.required && <span className="required">*</span>}
            </span>
            {control}
        </div>
    );
}

/** Champ dont la valeur est une clé de traduction : on édite la clé et sa traduction dans la langue de prévisualisation. */
function TranslatableInput({ field, value, ownerId, onChange }: { field: FieldDefinition; value: string; ownerId: string; onChange: (v: string) => void }) {
    const locale = useQuestStore((s) => s.previewLocale);
    const translations = useQuestStore((s) => s.translations);
    const setTranslation = useQuestStore((s) => s.setTranslation);
    const translated = translations[locale]?.[value];
    const fallback = resolveText(translations, locale, value);
    const isPlainText = value !== "" && !looksLikeKey(value);

    const convert = () => {
        const key = suggestKey(ownerId || "questslib:quest", field.key);
        setTranslation(locale, key, value);
        onChange(key);
    };

    return (
        <div className="translatable">
            <div className="key-row">
                <input className="mono" value={value} placeholder={t("clé.de.traduction")} onChange={(e) => onChange(e.target.value)} />
                {isPlainText && (
                    <button type="button" className="btn small" onClick={convert} title={t("Remplace ce texte par une clé et le range dans la langue {lang}", { lang: locale })}>
                        <Wand2 size={13} /> {t("En faire une clé")}
                    </button>
                )}
            </div>
            {value !== "" && !isPlainText && (
                <div className="translation-row">
                    <span className="locale-chip" title={localeInfo(locale).name}>
                        <Languages size={12} /> {locale}
                    </span>
                    {field.multiline ? (
                        <textarea
                            rows={2}
                            dir={isRtl(locale) ? "rtl" : "ltr"}
                            value={translated ?? ""}
                            placeholder={fallback.text !== value ? fallback.text : t("Pas encore traduit")}
                            onChange={(e) => setTranslation(locale, value, e.target.value)}
                        />
                    ) : (
                        <input
                            dir={isRtl(locale) ? "rtl" : "ltr"}
                            value={translated ?? ""}
                            placeholder={fallback.text !== value ? fallback.text : t("Pas encore traduit")}
                            onChange={(e) => setTranslation(locale, value, e.target.value)}
                        />
                    )}
                </div>
            )}
        </div>
    );
}

/** Liste de tâches, de récompenses ou de conditions, avec cartes repliables. « single » : une seule condition, rangée directement dans le champ. */
function EntityList({ kind, label, items, path, depth, single = false }: { kind: Kind; label: string; items: (TaskData | RewardData | ConditionData)[]; path: Path; depth: number; single?: boolean }) {
    useExtensionStore((s) => s.extensions); // re-rendu quand les extensions changent
    const updateValue = useQuestStore((s) => s.updateValueAt);
    const update = (at: Path, next: (TaskData | RewardData | ConditionData)[]) =>
        // Une liste de conditions vide n'est pas écrite sur la quête, mais « any » et « all » en ont besoin.
        updateValue(at, single ? next[0] : kind === "condition" && depth === 0 && next.length === 0 ? undefined : next);
    const translations = useQuestStore((s) => s.translations);
    const locale = useQuestStore((s) => s.previewLocale);
    const getNs = useProjectStore((s) => s.getActiveNamespace);
    const [collapsed, setCollapsed] = useState<Record<number, boolean>>({});

    const types = kind === "task" ? registry.getTaskTypes() : kind === "reward" ? registry.getRewardTypes() : registry.getConditionTypes();
    const getDef = (typeId: string) => (kind === "task" ? registry.getTaskDef(typeId) : kind === "reward" ? registry.getRewardDef(typeId) : registry.getConditionDef(typeId));

    const add = async (typeId: string) => {
        if (kind === "task") {
            const ns = getNs();
            const id = await askText(t("Nouvelle tâche"), `${ns}:task_${items.length + 1}`, t("Identifiant de la tâche (namespace:chemin)"));
            if (!id) return;
            update(path, [...items, registry.createDefaultTask(typeId, id.includes(":") ? id : `${ns}:${id}`)]);
        } else {
            update(path, [...items, kind === "reward" ? registry.createDefaultReward(typeId) : registry.createDefaultCondition(typeId)]);
        }
    };

    const move = (i: number, d: number) => {
        const j = i + d;
        if (j < 0 || j >= items.length) return;
        const next = [...items];
        [next[i], next[j]] = [next[j], next[i]];
        update(path, next);
    };

    const duplicate = (i: number) => {
        const copy = JSON.parse(JSON.stringify(items[i]));
        if (kind === "task") {
            const bump = (task: TaskData) => {
                task.id = `${task.id}_copy`;
                task.subtasks?.forEach(bump);
            };
            bump(copy);
        }
        const next = [...items];
        next.splice(i + 1, 0, copy);
        update(path, next);
    };

    return (
        <section className={`entity-list ${kind}`} style={{ ["--depth" as string]: depth }}>
            <header className="entity-list-head">
                <h3>
                    {label} {!single && <span className="count-pill">{items.length}</span>}
                </h3>
                {!(single && items.length > 0) && (
                    <AddMenu
                        label={t(ADD_TEXT[kind])}
                        options={types.map(({ typeId, label: name }) => {
                            const Icon = typeIcon(typeId);
                            return { id: typeId, label: tl(name), hint: typeId, icon: <Icon size={15} /> };
                        })}
                        onPick={add}
                    />
                )}
            </header>
            {items.length === 0 && <p className="empty-inline muted">{t(EMPTY_TEXT[kind])}</p>}
            {items.map((it: any, i) => {
                const typeId = it[kind];
                const def = getDef(typeId);
                const itemPath = single ? path : [...path, i];
                const Icon = typeIcon(typeId);
                const isCollapsed = collapsed[i];
                const targetType = def?.fields.find((f) => f.type === "registrySelector");
                const target = targetType && it[targetType.key];
                const regType = targetType ? registryTypeOf(targetType, it) : "items";
                const title = kind === "task" ? resolveText(translations, locale, it.name).text || it.id : kind === "reward" ? summaryOf(it) : conditionSummary(it);

                return (
                    <article key={i} className={isCollapsed ? "card collapsed" : "card"}>
                        <header className="card-head" onClick={() => setCollapsed((c) => ({ ...c, [i]: !c[i] }))}>
                            <span className="chevron">{isCollapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}</span>
                            <span className={`type-badge ${kind}`}>
                                <Icon size={13} /> {def ? tl(def.label) : typeId}
                            </span>
                            {typeof target === "string" && target && <ItemIcon id={target} registryType={regType} size={20} />}
                            <span className="card-title">{title}</span>
                            {kind === "task" && <span className="card-sub mono">{it.id}</span>}
                            <span className="row-tools" onClick={(e) => e.stopPropagation()}>
                                {!single && (
                                    <>
                                        <button className="icon-btn" title={t("Monter")} disabled={i === 0} onClick={() => move(i, -1)}>
                                            <ArrowUp size={14} />
                                        </button>
                                        <button className="icon-btn" title={t("Descendre")} disabled={i === items.length - 1} onClick={() => move(i, 1)}>
                                            <ArrowDown size={14} />
                                        </button>
                                        <button className="icon-btn" title={t("Dupliquer")} onClick={() => duplicate(i)}>
                                            <Copy size={14} />
                                        </button>
                                    </>
                                )}
                                <button className="icon-btn danger" title={t("Supprimer")} onClick={() => update(path, items.filter((_, j) => j !== i))}>
                                    <Trash2 size={14} />
                                </button>
                            </span>
                        </header>
                        {!isCollapsed && (
                            <div className="card-body">
                                {def ? (
                                    <DynamicForm definition={def} data={it} path={itemPath} depth={depth + 1} />
                                ) : kind === "condition" ? (
                                    <RawJson data={it} onChange={(v) => updateValue(itemPath, v)} />
                                ) : (
                                    <p className="warn-text">{t("Type inconnu : {type}. Installez l'extension qui le définit.", { type: typeId })}</p>
                                )}
                            </div>
                        )}
                    </article>
                );
            })}
        </section>
    );
}

const EMPTY_TEXT: Record<Kind, string> = { task: "Aucune tâche.", reward: "Aucune récompense.", condition: "Aucune condition." };
const ADD_TEXT: Record<Kind, string> = { task: "Ajouter une tâche", reward: "Ajouter une récompense", condition: "Ajouter une condition" };

function conditionSummary(c: any): string {
    if (c.condition === "questslib:quest") {
        const state = registry.getConditionDef(c.condition)?.fields.find((f) => f.key === "state")?.options?.find((o) => o.value === (c.state ?? "completed"));
        return `${c.quest || "?"} : ${state ? tl(state.label) : c.state}`;
    }
    if (c.condition === "questslib:level") return t("{n} niveau(x)", { n: c.level ?? "?" });
    if (c.condition === "questslib:any" || c.condition === "questslib:all") return t("{n} condition(s)", { n: Array.isArray(c.conditions) ? c.conditions.length : 0 });
    return c.advancement ?? c.predicate ?? "";
}

function summaryOf(reward: any): string {
    if (reward.reward === "questslib:item") return `${reward.amount ?? 1} × ${reward.item ?? "?"}`;
    if (reward.reward === "questslib:experience") {
        const parts = [];
        if (reward.levels) parts.push(t("{n} niveau(x)", { n: reward.levels }));
        if (reward.points) parts.push(t("{n} point(s)", { n: reward.points }));
        return parts.join(" + ") || t("Expérience");
    }
    if (reward.reward === "questslib:loot_table") return reward.loot_table ?? "";
    if (reward.reward === "questslib:start_quest") return reward.quest ?? "";
    return "";
}
