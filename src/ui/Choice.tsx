type Option = { value: string; label: string };

/** Quelques choix courts tiennent en boutons sur une ligne ; sinon, une liste déroulante. */
export function Choice({ options, value, onChange }: { options: Option[]; value: string | undefined; onChange: (v: string) => void }) {
    const inline = options.length <= 3 && options.reduce((n, o) => n + o.label.length, 0) <= 22;
    const known = options.some((o) => o.value === value);
    if (inline && (known || value === undefined))
        return (
            <div className="segmented" role="radiogroup">
                {options.map((o) => (
                    <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className={value === o.value ? "on" : ""} onClick={() => onChange(o.value)}>
                        {o.label}
                    </button>
                ))}
            </div>
        );
    return (
        <select value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
            {!known && <option value={value ?? ""}>{value ?? "—"}</option>}
            {options.map((o) => (
                <option key={o.value} value={o.value}>
                    {o.label}
                </option>
            ))}
        </select>
    );
}
