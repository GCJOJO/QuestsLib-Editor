import { useMemo, useRef, useState } from "react";
import { Braces, Copy, Download, FileCheck, FileUp, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { citedPredicates, usePredicateStore } from "../store/usePredicateStore";
import { useProjectStore } from "../store/useProjectStore";
import { useQuestStore } from "../store/useQuestStore";
import { conditionLabel, conditionsOf, CONDITION, createVariant, isObject } from "../lib/predicateSchema";
import { downloadBlob } from "../lib/translations";
import { zip } from "../lib/zip";
import { useModStore } from "../mod/bridge";
import { t } from "../i18n";
import { Modal, askConfirm, askText, toast } from "./Modal";
import { PredicateForm } from "./PredicateForm";

/** Demande un identifiant et crée un prédicat simple. Renvoie son identifiant, ou null si on annule. */
export async function createPredicate(content: unknown = createVariant(CONDITION, "minecraft:entity_properties"), suggestion = "my_predicate"): Promise<string | null> {
    const id = await askPredicateId(t("Nouveau prédicat"), suggestion);
    if (id) usePredicateStore.getState().put(id, content);
    return id;
}

async function askPredicateId(title: string, suggestion: string): Promise<string | null> {
    const namespace = useProjectStore.getState().getActiveNamespace();
    const answer = await askText(title, suggestion.includes(":") ? suggestion : `${namespace}:${suggestion}`, t("Identifiant du prédicat (namespace:chemin)"));
    if (!answer) return null;
    const id = answer.includes(":") ? answer : `${namespace}:${answer}`;
    const refuse = (message: string) => (toast(message, "error"), null);
    if (!/^[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(id) || id.includes("..")) return refuse(t("Identifiant invalide : minuscules, chiffres et _ . - / seulement."));
    if (id in usePredicateStore.getState().predicates) return refuse(t("Un prédicat utilise déjà cet identifiant."));
    return id;
}

export function PredicatesView() {
    const { predicates, selected, select, remove, putAll, rename } = usePredicateStore();
    const quests = useQuestStore((s) => s.quests);
    const sources = useModStore((s) => s.predicateSources);
    const [query, setQuery] = useState("");
    const [json, setJson] = useState(false);
    const input = useRef<HTMLInputElement>(null);

    const ids = Object.keys(predicates).filter((id) => id.includes(query.toLowerCase().trim()));
    const current = selected !== null && selected in predicates ? selected : null;
    const usedBy = useMemo(() => (current ? quests.filter((q) => citedPredicates(q).has(current)).map((q) => q.id) : []), [current, quests]);

    const duplicate = async (id: string) => {
        await createPredicate(JSON.parse(JSON.stringify(predicates[id])), `${id}_copy`);
    };
    const askRename = async (id: string) => {
        const next = await askPredicateId(t("Renommer le prédicat"), id);
        if (next) await rename(id, next);
    };
    const askRemove = async (id: string) => {
        const message = usedBy.length ? t("« {id} » est utilisé par : {quests}. Le supprimer quand même ?", { id, quests: usedBy.join(", ") }) : t("Supprimer « {id} » ?", { id });
        if (await askConfirm(t("Supprimer le prédicat"), message, { danger: true, confirmLabel: t("Supprimer") })) remove(id);
    };

    const importFiles = async (files: File[]) => {
        const namespace = useProjectStore.getState().getActiveNamespace();
        const read: Record<string, unknown> = {};
        const refused: string[] = [];
        for (const file of files) {
            try {
                const content: unknown = JSON.parse(await file.text());
                if (!conditionsOf(content).every((c) => isObject(c) && typeof c.condition === "string")) throw new Error();
                read[`${namespace}:${file.name.replace(/\.json$/i, "").toLowerCase().replace(/[^a-z0-9_.-]/g, "_")}`] = content;
            } catch {
                refused.push(file.name);
            }
        }
        if (refused.length) toast(t("Ce ne sont pas des prédicats : {files}", { files: refused.join(", ") }), "error");
        const replaced = Object.keys(read).filter((id) => id in predicates);
        if (replaced.length && !(await askConfirm(t("Remplacer"), t("Ces prédicats existent déjà : {ids}. Les remplacer ?", { ids: replaced.join(", ") }), { danger: true, confirmLabel: t("Remplacer") }))) return;
        if (Object.keys(read).length) {
            putAll(read);
            toast(t("{n} prédicat(s) importé(s).", { n: Object.keys(read).length }));
        }
    };

    const exportAll = () =>
        downloadBlob(
            zip(
                Object.fromEntries(
                    Object.entries(predicates).map(([id, content]) => {
                        const [namespace, path] = id.split(":");
                        return [`data/${namespace}/predicate/${path}.json`, JSON.stringify(content, null, 2) + "\n"];
                    }),
                ),
            ),
            "predicates.zip",
        );

    return (
        <div className="manage">
            <header className="manage-head">
                <div>
                    <h1>{t("Prédicats")}</h1>
                    <p className="muted">{t("Tests de Minecraft (équipement, effets, lieu, météo…) à utiliser dans les conditions des quêtes. Un fichier par prédicat, dans data/<namespace>/predicate.")}</p>
                </div>
                <div className="row">
                    <input
                        ref={input}
                        type="file"
                        accept=".json"
                        multiple
                        hidden
                        onChange={(e) => {
                            const files = [...(e.target.files ?? [])];
                            e.target.value = "";
                            void importFiles(files);
                        }}
                    />
                    <button className="btn" onClick={() => input.current?.click()}>
                        <FileUp size={15} /> {t("Importer")}
                    </button>
                    <button className="btn" disabled={Object.keys(predicates).length === 0} onClick={exportAll} title={t("Télécharger un zip à extraire dans votre datapack")}>
                        <Download size={15} /> {t("Exporter")}
                    </button>
                    <button className="btn primary" onClick={() => void createPredicate()}>
                        <Plus size={15} /> {t("Nouveau prédicat")}
                    </button>
                </div>
            </header>
            {Object.keys(predicates).length === 0 ? (
                <div className="empty">
                    <FileCheck size={32} />
                    <p>{t("Aucun prédicat dans ce projet.")}</p>
                </div>
            ) : (
                <div className="predicates">
                    <div className="predicate-list">
                        <label className="search">
                            <Search size={14} />
                            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("Rechercher un prédicat")} />
                        </label>
                        {ids.map((id) => (
                            <button key={id} type="button" className={id === current ? "on" : ""} onClick={() => select(id)}>
                                <FileCheck size={15} />
                                <span>
                                    <span className="mono">{id}</span>
                                    <span className="muted small">{conditionsOf(predicates[id]).map(conditionLabel).join(", ")}</span>
                                </span>
                            </button>
                        ))}
                        {ids.length === 0 && <p className="muted pad">{t("Aucun résultat.")}</p>}
                    </div>
                    {current && (
                        <section className="predicate-main" key={current}>
                            <header>
                                <h2 className="mono">{current}</h2>
                                {sources[current] && <span className="chip">{t("Fourni par un mod ou un datapack")}</span>}
                                <span className="spacer" />
                                <button className="btn icon" title={t("Voir le JSON")} onClick={() => setJson(true)}>
                                    <Braces size={15} />
                                </button>
                                <button className="btn icon" title={t("Renommer")} onClick={() => void askRename(current)}>
                                    <Pencil size={15} />
                                </button>
                                <button className="btn icon" title={t("Dupliquer")} onClick={() => void duplicate(current)}>
                                    <Copy size={15} />
                                </button>
                                <button className="btn icon danger" title={t("Supprimer")} onClick={() => void askRemove(current)}>
                                    <Trash2 size={15} />
                                </button>
                            </header>
                            {usedBy.length > 0 && <p className="muted small">{t("Utilisé par : {quests}", { quests: usedBy.join(", ") })}</p>}
                            <StoredPredicate id={current} />
                            {json && (
                                <Modal title={current} onClose={() => setJson(false)} wide>
                                    <pre className="json">{JSON.stringify(predicates[current], null, 2)}</pre>
                                </Modal>
                            )}
                        </section>
                    )}
                </div>
            )}
        </div>
    );
}

function StoredPredicate({ id }: { id: string }) {
    const value = usePredicateStore((s) => s.predicates[id]);
    const put = usePredicateStore((s) => s.put);
    return <PredicateForm value={value} onChange={(v) => put(id, v)} />;
}

/** Modifie un prédicat sans quitter la quête. */
export function PredicateModal({ id, onClose }: { id: string; onClose: () => void }) {
    return (
        <Modal
            title={id}
            onClose={onClose}
            wide
            footer={
                <button className="btn primary" onClick={onClose}>
                    {t("Terminé")}
                </button>
            }
        >
            <div className="predicate-modal">
                <StoredPredicate id={id} />
            </div>
        </Modal>
    );
}
