import { createContext, useContext, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Copy, FileCheck, Plus, Trash2, X } from "lucide-react";
import {
    ADD_CONDITION,
    CONDITION,
    conditionLabel,
    conditionsOf,
    createVariant,
    defaultOf,
    emptyFields,
    isObject,
    keyIn,
    NUMBER,
    resolve,
    toPredicate,
    tx,
    unavailableIn,
    variantOf,
    type Field,
    type Node,
} from "../lib/predicateSchema";
import { t } from "../i18n";
import { AddMenu } from "./AddMenu";
import { Choice } from "./Choice";
import { RegistryField } from "./RegistryField";

type Kind<K extends Node["kind"]> = Extract<Node, { kind: K }>;
type EditorProps<N = Node> = { node: N; value: unknown; onChange: (v: unknown) => void };

/** Formulaire d'un fichier de prédicat. */
export function PredicateForm({ value, onChange }: { value: unknown; onChange: (v: unknown) => void }) {
    const conditions = conditionsOf(value);
    const empty = conditions.flatMap((c, i) => emptyFields(CONDITION, c, conditions.length > 1 ? [String(i + 1), conditionLabel(c)] : []));
    return (
        <div className="form">
            {empty.length > 0 && <p className="warn-text">{t("À remplir, sinon Minecraft refusera ce prédicat : {fields}", { fields: empty.join(", ") })}</p>}
            {unavailableIn(value).map(({ label, reason }) => (
                <p key={label} className={reason === "error" ? "field-error" : "warn-text"}>
                    {reason === "never"
                        ? t("« {label} » est toujours faux dans une quête : Minecraft ne connaît que le joueur et sa position.", { label })
                        : t("« {label} » fait planter le serveur dans une quête : Minecraft ne le connaît que pendant un enchantement. Retire-le.", { label })}
                </p>
            ))}
            {conditions.length > 1 && <p className="muted small">{t("Toutes ces conditions doivent être vraies.")}</p>}
            <ListEditor node={{ kind: "list", item: CONDITION, itemLabel: ADD_CONDITION }} value={conditions} onChange={(v) => onChange(toPredicate(v as unknown[]))} />
        </div>
    );
}

function NodeEditor({ node, value, onChange }: EditorProps) {
    const n = resolve(node);
    // Une valeur que le formulaire ne sait pas lire reste modifiable, et n'est jamais remplacée sans rien dire.
    const json = <JsonInput value={value} onChange={onChange} />;
    switch (n.kind) {
        case "bool":
            return typeof value === "boolean" ? (
                <Choice
                    options={[
                        { value: "true", label: t("Oui") },
                        { value: "false", label: t("Non") },
                    ]}
                    value={String(value)}
                    onChange={(v) => onChange(v === "true")}
                />
            ) : (
                json
            );
        case "number":
            return value === undefined || typeof value === "number" ? <NumberInput value={value} onChange={onChange} integer={n.integer} min={n.min} max={n.max} /> : json;
        case "text":
            return typeof value === "string" ? <input className="mono" value={value} placeholder={n.placeholder} onChange={(e) => onChange(e.target.value)} /> : json;
        case "enum":
            return typeof value === "string" ? <Choice options={n.options.map((o) => ({ value: o.value, label: o.label ? tx(o.label) : o.value }))} value={value} onChange={onChange} /> : json;
        case "id":
            return typeof value === "string" ? <RegistryField registryType={n.registry} value={value} onChange={onChange} /> : json;
        case "tag":
            return typeof value === "string" ? <RegistryField registryType={n.registry} tagsOnly value={value && `#${value}`} onChange={(v) => onChange(v.replace(/^#/, ""))} /> : json;
        case "ids":
            return typeof value === "string" || (Array.isArray(value) && value.every((v) => typeof v === "string")) ? <IdsEditor registry={n.registry} value={value} onChange={onChange} /> : json;
        case "range":
            return typeof value === "number" || isObject(value) ? <RangeEditor integer={n.integer} value={value} onChange={onChange} /> : json;
        case "computedRange":
            return typeof value === "number" || isObject(value) ? <ComputedRange value={value} onChange={onChange} /> : json;
        case "object":
            return isObject(value) ? <ObjectEditor node={n} value={value} onChange={onChange} /> : json;
        case "dispatch":
            return <DispatchEditor node={n} value={value} onChange={onChange} />;
        case "list":
            return Array.isArray(value) ? <ListEditor node={n} value={value} onChange={onChange} /> : json;
        case "map":
            return isObject(value) ? <MapEditor node={n} value={value} onChange={onChange} /> : json;
        case "either":
            return <EitherEditor node={n} value={value} onChange={onChange} />;
        case "snbt":
            return typeof value === "string" ? <textarea className="mono" rows={2} spellCheck={false} value={value} placeholder="{Tags:[boss]}" onChange={(e) => onChange(e.target.value)} /> : json;
        default:
            return json;
    }
}

// --- Valeurs simples ----------------------------------------------------------------------------

function NumberInput({ value, onChange, integer, min, max, placeholder }: { value: unknown; onChange: (v: number | undefined) => void; integer?: boolean; min?: number; max?: number; placeholder?: string }) {
    return (
        <input
            type="number"
            min={min}
            max={max}
            step={integer ? 1 : "any"}
            placeholder={placeholder}
            value={typeof value === "number" ? value : ""}
            onChange={(e) => {
                const n = e.target.value === "" ? undefined : Number(e.target.value);
                onChange(n !== undefined && integer ? Math.trunc(n) : n);
            }}
        />
    );
}

function JsonInput({ value, onChange }: { value: unknown; onChange: (v: unknown) => void }) {
    const [draft, setDraft] = useState<string | null>(null);
    const [invalid, setInvalid] = useState(false);
    const commit = () => {
        if (draft === null) return;
        try {
            onChange(JSON.parse(draft));
            setDraft(null);
            setInvalid(false);
        } catch {
            setInvalid(true);
        }
    };
    const text = draft ?? JSON.stringify(value, null, 2) ?? "";
    return (
        <>
            <textarea className={invalid ? "mono invalid" : "mono"} rows={Math.min(8, text.split("\n").length + 1)} spellCheck={false} value={text} onChange={(e) => setDraft(e.target.value)} onBlur={commit} />
            {invalid && <span className="field-error">{t("JSON invalide : la modification n'est pas prise en compte.")}</span>}
        </>
    );
}

/** Un nombre exact s'écrit { 5 }, un intervalle { min, max } ; une borne vide veut dire « sans limite ». */
function RangeEditor({ value, integer, onChange }: { value: number | Record<string, unknown>; integer?: boolean; onChange: (v: unknown) => void }) {
    const min = typeof value === "number" ? value : value.min;
    const max = typeof value === "number" ? value : value.max;
    const write = (a: unknown, b: unknown) => onChange(a !== undefined && a === b ? a : { ...(a !== undefined && { min: a }), ...(b !== undefined && { max: b }) });
    return (
        <div className="range">
            <NumberInput integer={integer} value={min} placeholder={t("min")} onChange={(v) => write(v, max)} />
            <span className="muted">{t("à")}</span>
            <NumberInput integer={integer} value={max} placeholder={t("max")} onChange={(v) => write(min, v)} />
        </div>
    );
}

function ComputedRange({ value, onChange }: { value: number | Record<string, unknown>; onChange: (v: unknown) => void }) {
    const simple = typeof value === "number" || [value.min, value.max].every((v) => v === undefined || typeof v === "number");
    const [asked, setAsked] = useState(false);
    if (simple && !asked)
        return (
            <div className="range">
                <RangeEditor integer value={value} onChange={onChange} />
                <button type="button" className="btn small ghost" title={t("Utiliser un score ou un nombre au hasard comme limite")} onClick={() => setAsked(true)}>
                    {t("Calculer")}
                </button>
            </div>
        );
    const bounds = typeof value === "number" ? { min: value, max: value } : value;
    return (
        <div className="pred-group">
            <ObjectEditor
                node={{
                    kind: "object",
                    fields: [
                        { key: "min", label: ["Minimum", "Minimum"], node: NUMBER },
                        { key: "max", label: ["Maximum", "Maximum"], node: NUMBER },
                    ],
                }}
                value={bounds}
                onChange={onChange}
            />
        </div>
    );
}

function IdsEditor({ registry, value, onChange }: { registry: string; value: string | string[]; onChange: (v: string | string[]) => void }) {
    const list = Array.isArray(value) ? value : [value];
    const write = (next: string[]) => onChange(next.length === 1 ? next[0] : next);
    const isTag = list.length === 1 && list[0].startsWith("#");
    return (
        <div className="stack tight">
            {list.map((id, i) => (
                <div key={i} className="key-row">
                    {/* Minecraft accepte un tag seul, mais pas dans une liste. */}
                    <RegistryField registryType={registry} allowTags={list.length === 1} value={id} onChange={(v) => write(list.map((old, j) => (j === i ? v : old)))} />
                    {list.length > 1 && (
                        <button type="button" className="icon-btn danger" title={t("Supprimer")} onClick={() => write(list.filter((_, j) => j !== i))}>
                            <X size={14} />
                        </button>
                    )}
                </div>
            ))}
            {!isTag && list.at(-1) !== "" && (
                <button type="button" className="btn small ghost align-start" onClick={() => write([...list, ""])}>
                    <Plus size={13} /> {t("ou un autre")}
                </button>
            )}
        </div>
    );
}

// --- Objets, listes et choix --------------------------------------------------------------------

const SMALL: Node["kind"][] = ["bool", "number", "text", "enum", "range"];
const isSmall = (node: Node) => SMALL.includes(resolve(node).kind);
/** Affiche ses propres cartes ou lignes : pas besoin d'un cadre en plus. */
const isFlat = (node: Node) => ["id", "ids", "tag", "snbt", "json"].includes(resolve(node).kind);

function without(data: Record<string, unknown>, key: string) {
    const next = { ...data };
    delete next[key];
    return next;
}

/** Nom du cadre qui contient les champs, pour distinguer les boutons d'ajout empilés. */
const OwnerContext = createContext<string | null>(null);

function FieldRows({ fields, data, keyOf, ignore = [], onChange }: { fields: Field[]; data: Record<string, unknown>; keyOf: (f: Field) => string; ignore?: string[]; onChange: (v: Record<string, unknown>) => void }) {
    const owner = useContext(OwnerContext);
    const present = fields.filter((f) => f.required || keyOf(f) in data);
    const missing = fields.filter((f) => !present.includes(f));
    const known = [...ignore, ...fields.map(keyOf)];
    const unknown = Object.keys(data).filter((k) => !known.includes(k));
    const set = (key: string, v: unknown) => onChange(v === undefined ? without(data, key) : { ...data, [key]: v });

    const row = (f: Field) => {
        const key = keyOf(f);
        const clear = f.required ? undefined : () => onChange(without(data, key));
        // Un nombre facultatif effacé garde sa ligne, mais n'est pas écrit dans le fichier.
        const change = (v: unknown) => (v === undefined && !f.required ? onChange({ ...data, [key]: undefined }) : set(key, v));
        const editor = <NodeEditor node={f.node} value={data[key] ?? (f.required ? defaultOf(f.node) : undefined)} onChange={change} />;
        return isSmall(f.node) || isFlat(f.node) ? (
            <FieldRow key={f.key} label={tx(f.label)} wide={isFlat(f.node)} required={f.required} onRemove={clear}>
                {editor}
            </FieldRow>
        ) : (
            <Group key={f.key} label={tx(f.label)} required={f.required} onRemove={clear}>
                {editor}
            </Group>
        );
    };

    return (
        <div className="pred-object">
            {present.length > 0 && <div className="field-grid">{present.map(row)}</div>}
            {unknown.map((key) => (
                <FieldRow key={key} label={key} wide onRemove={() => onChange(without(data, key))}>
                    <JsonInput value={data[key]} onChange={(v) => set(key, v)} />
                </FieldRow>
            ))}
            {missing.length > 0 && (
                <AddMenu
                    label={owner ? t("Ajouter à « {name} »", { name: owner }) : t("Ajouter un critère")}
                    options={missing.map((f) => ({ id: f.key, label: tx(f.label), hint: f.key.replace("minecraft:", "") }))}
                    onPick={(key) => onChange({ ...data, [key]: defaultOf(fields.find((f) => f.key === key)!.node) })}
                />
            )}
        </div>
    );
}

function FieldRow({ label, wide, required, onRemove, children }: { label: string; wide?: boolean; required?: boolean; onRemove?: () => void; children: ReactNode }) {
    return (
        <div className={wide ? "field wide" : "field"}>
            <span className="field-label removable">
                <span>
                    {label}
                    {required && <span className="required">*</span>}
                </span>
                {onRemove && (
                    <button type="button" className="icon-btn danger" title={t("Retirer ce critère")} onClick={onRemove}>
                        <X size={12} />
                    </button>
                )}
            </span>
            {children}
        </div>
    );
}

function Group({ label, required, onRemove, children }: { label: string; required?: boolean; onRemove?: () => void; children: ReactNode }) {
    const [open, setOpen] = useState(true);
    return (
        <section className="pred-group field wide">
            <header>
                <button type="button" className="pred-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
                    {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />} {label}
                    {required && <span className="required">*</span>}
                </button>
                {onRemove && (
                    <button type="button" className="icon-btn danger" title={t("Retirer ce critère")} onClick={onRemove}>
                        <X size={13} />
                    </button>
                )}
            </header>
            {open && <OwnerContext.Provider value={label}>{children}</OwnerContext.Provider>}
        </section>
    );
}

function ObjectEditor({ node, value, onChange }: { node: Kind<"object">; value: Record<string, unknown>; onChange: (v: unknown) => void }) {
    return <FieldRows fields={node.fields} data={value} keyOf={(f) => keyIn(node, value, f)} onChange={onChange} />;
}

const SCALAR = "";

function DispatchEditor({ node, value, onChange }: EditorProps<Kind<"dispatch">>) {
    const found = variantOf(node, value);
    if (!found && !node.scalar) return <JsonInput value={value} onChange={onChange} />;
    const type = found ? found.type : SCALAR;
    const options = [...(node.scalar ? [{ value: SCALAR, label: tx(node.scalar.label) }] : []), ...Object.entries(node.variants).map(([id, v]) => ({ value: id, label: tx(v.label) }))];
    const change = (next: string) => onChange(next === SCALAR ? defaultOf(node.scalar!.node) : createVariant(node, next, value));

    return (
        <div className="stack tight">
            <div className={found ? "dispatch-type" : "key-row"}>
                <select aria-label={t("Type")} value={type} onChange={(e) => change(e.target.value)}>
                    {!options.some((o) => o.value === type) && <option value={type}>{type}</option>}
                    {options.map((o) => (
                        <option key={o.value} value={o.value}>
                            {o.label}
                        </option>
                    ))}
                </select>
                {!found && <NodeEditor node={node.scalar!.node} value={value} onChange={(v) => onChange(v ?? 0)} />}
            </div>
            {found?.variant && <FieldRows fields={found.variant.fields} data={value as Record<string, unknown>} keyOf={(f) => f.key} ignore={[node.key]} onChange={onChange} />}
            {found && !found.variant && <JsonInput value={value} onChange={onChange} />}
        </div>
    );
}

function EitherEditor({ node, value, onChange }: EditorProps<Kind<"either">>) {
    const index = node.options.findIndex((o) => o.matches(value));
    if (index < 0) return <JsonInput value={value} onChange={onChange} />;
    return (
        <div className="key-row wrap">
            <select aria-label={t("Type")} value={index} onChange={(e) => onChange(defaultOf(node.options[Number(e.target.value)].node))}>
                {node.options.map((o, i) => (
                    <option key={i} value={i}>
                        {tx(o.label)}
                    </option>
                ))}
            </select>
            <NodeEditor node={node.options[index].node} value={value} onChange={onChange} />
        </div>
    );
}

function ListEditor({ node, value, onChange }: { node: Kind<"list">; value: unknown[]; onChange: (v: unknown) => void }) {
    const [collapsed, setCollapsed] = useState<Record<number, boolean>>({});
    const item = resolve(node.item);
    const isCondition = item === CONDITION;
    const set = (i: number, v: unknown) => onChange(value.map((old, j) => (j === i ? v : old)));
    const change = (next: unknown[]) => {
        setCollapsed({});
        onChange(next);
    };
    const move = (i: number, d: number) => {
        const next = [...value];
        [next[i], next[i + d]] = [next[i + d], next[i]];
        change(next);
    };
    const remove = (i: number) => (
        <button type="button" className="icon-btn danger" title={t("Supprimer")} onClick={() => change(value.filter((_, j) => j !== i))}>
            <Trash2 size={14} />
        </button>
    );

    const add =
        item.kind === "dispatch" && !item.scalar ? (
            <AddMenu
                label={tx(node.itemLabel)}
                options={Object.entries(item.variants).map(([id, v]) => ({ id, label: tx(v.label), hint: id.replace("minecraft:", "") }))}
                onPick={(type) => change([...value, createVariant(item, type)])}
            />
        ) : (
            <button type="button" className="btn small align-start" onClick={() => change([...value, defaultOf(item)])}>
                <Plus size={13} /> {tx(node.itemLabel)}
            </button>
        );

    if (isSmall(item))
        return (
            <div className="stack tight">
                {value.map((v, i) => (
                    <div key={i} className="key-row">
                        <NodeEditor node={item} value={v} onChange={(x) => set(i, x ?? defaultOf(item))} />
                        {remove(i)}
                    </div>
                ))}
                {add}
            </div>
        );

    return (
        <div className={isCondition ? "entity-list condition" : "stack tight"}>
            {value.map((v, i) => (
                <article key={i} className={collapsed[i] ? "card collapsed" : "card"}>
                    <header className="card-head" onClick={() => setCollapsed((c) => ({ ...c, [i]: !c[i] }))}>
                        <span className="chevron">{collapsed[i] ? <ChevronRight size={15} /> : <ChevronDown size={15} />}</span>
                        {isCondition ? (
                            <span className="type-badge condition">
                                <FileCheck size={13} /> {conditionLabel(v)}
                            </span>
                        ) : (
                            <span className="muted">{i + 1}</span>
                        )}
                        <span className="card-title muted small">{collapsed[i] ? JSON.stringify(v).slice(0, 90) : ""}</span>
                        <span className="row-tools" onClick={(e) => e.stopPropagation()}>
                            <button type="button" className="icon-btn" title={t("Monter")} disabled={i === 0} onClick={() => move(i, -1)}>
                                <ArrowUp size={14} />
                            </button>
                            <button type="button" className="icon-btn" title={t("Descendre")} disabled={i === value.length - 1} onClick={() => move(i, 1)}>
                                <ArrowDown size={14} />
                            </button>
                            <button type="button" className="icon-btn" title={t("Dupliquer")} onClick={() => change([...value.slice(0, i + 1), JSON.parse(JSON.stringify(v)), ...value.slice(i + 1)])}>
                                <Copy size={14} />
                            </button>
                            {remove(i)}
                        </span>
                    </header>
                    {!collapsed[i] && (
                        <div className="card-body">
                            <OwnerContext.Provider value={null}>
                                <NodeEditor node={item} value={v} onChange={(x) => set(i, x)} />
                            </OwnerContext.Provider>
                        </div>
                    )}
                </article>
            ))}
            {add}
        </div>
    );
}

type Entry = [key: string, value: unknown];
const toObject = (entries: Entry[]) => Object.fromEntries(entries.filter(([k], i) => entries.findIndex(([other]) => other === k) === i));

/** Les clés en cours de saisie sont gardées ici : deux clés identiques un instant ne doivent pas en effacer une. */
function MapEditor({ node, value, onChange }: { node: Kind<"map">; value: Record<string, unknown>; onChange: (v: unknown) => void }) {
    const [draft, setDraft] = useState<Entry[]>(() => Object.entries(value));
    const entries = JSON.stringify(toObject(draft)) === JSON.stringify(value) ? draft : Object.entries(value);
    const write = (next: Entry[]) => {
        setDraft(next);
        onChange(toObject(next));
    };
    const small = isSmall(node.value) || ["either", "computedRange"].includes(resolve(node.value).kind);

    return (
        <div className="stack tight">
            {entries.map(([key, v], i) => {
                const duplicate = entries.findIndex(([k]) => k === key) !== i;
                const setValue = (x: unknown) => write(entries.map((e, j): Entry => (j === i ? [key, x ?? defaultOf(node.value)] : e)));
                return (
                    <div key={i} className={small ? "map-entry" : "map-entry pred-group"}>
                        <div className="key-row">
                            <NodeEditor node={node.keyNode} value={key} onChange={(k) => write(entries.map((e, j): Entry => (j === i ? [String(k), v] : e)))} />
                            {small && <NodeEditor node={node.value} value={v} onChange={setValue} />}
                            <button type="button" className="icon-btn danger" title={t("Supprimer")} onClick={() => write(entries.filter((_, j) => j !== i))}>
                                <Trash2 size={14} />
                            </button>
                        </div>
                        {duplicate && <span className="field-error">{t("Déjà présent plus haut : cette ligne est ignorée.")}</span>}
                        {!small && <NodeEditor node={node.value} value={v} onChange={setValue} />}
                    </div>
                );
            })}
            <button type="button" className="btn small align-start" disabled={entries.some(([k]) => k === "")} onClick={() => write([...entries, [firstKey(node, entries), defaultOf(node.value)]])}>
                <Plus size={13} /> {tx(node.itemLabel)}
            </button>
        </div>
    );
}

/** Pour une liste fermée de clés, la première encore libre. */
function firstKey(node: Kind<"map">, entries: Entry[]): string {
    const keys = resolve(node.keyNode);
    return keys.kind === "enum" ? (keys.options.find((o) => !entries.some(([k]) => k === o.value))?.value ?? "") : "";
}
