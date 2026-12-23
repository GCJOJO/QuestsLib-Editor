import { useState } from "react";
import { t } from "../i18n";

/** Édition directe d'une tâche ou d'une récompense dont le mod n'a pas décrit les champs. */
export function RawJson({ data, onChange }: { data: Record<string, unknown>; onChange: (v: Record<string, unknown>) => void }) {
    const [draft, setDraft] = useState<string | null>(null);
    const [invalid, setInvalid] = useState(false);

    const commit = () => {
        if (draft === null) return;
        try {
            const parsed = JSON.parse(draft);
            if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error();
            onChange(parsed);
            setDraft(null);
            setInvalid(false);
        } catch {
            setInvalid(true);
        }
    };

    return (
        <div className="field wide">
            <span className="field-label">JSON</span>
            <textarea className={invalid ? "mono invalid" : "mono"} rows={8} spellCheck={false} value={draft ?? JSON.stringify(data, null, 2)} onChange={(e) => setDraft(e.target.value)} onBlur={commit} />
            {invalid && <span className="field-error">{t("JSON invalide : la modification n'est pas prise en compte.")}</span>}
        </div>
    );
}
