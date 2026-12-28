import { useEffect, useRef, useState, type ReactNode } from "react";
import { Plus } from "lucide-react";

export type MenuOption = { id: string; label: string; icon?: ReactNode; hint?: string };

/** Bouton « + » qui ouvre une liste de choix. */
export function AddMenu({ label, options, onPick }: { label: string; options: MenuOption[]; onPick: (id: string) => void }) {
    const [open, setOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        const close = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
        const key = (e: KeyboardEvent) => {
            if (e.key !== "Escape") return;
            e.stopImmediatePropagation(); // ferme le menu, pas la fenêtre qui le contient
            setOpen(false);
        };
        window.addEventListener("pointerdown", close);
        window.addEventListener("keydown", key, true);
        return () => {
            window.removeEventListener("pointerdown", close);
            window.removeEventListener("keydown", key, true);
        };
    }, [open]);

    return (
        <div className="menu-anchor" ref={root}>
            <button type="button" className="btn small" onClick={() => setOpen(!open)} aria-expanded={open}>
                <Plus size={13} /> {label}
            </button>
            {open && (
                <div className="menu" role="menu">
                    {options.map((o) => (
                        <button
                            key={o.id}
                            type="button"
                            role="menuitem"
                            onClick={() => {
                                setOpen(false);
                                onPick(o.id);
                            }}
                        >
                            {o.icon}
                            <span>{o.label}</span>
                            {o.hint && <span className="mono muted small">{o.hint}</span>}
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
