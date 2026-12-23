import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./theme";
import "./styles.css";
import App from "./ui/App";
import { IS_MOD } from "./mod/mode";
import { connectToGame } from "./mod/bridge";
import { t } from "./i18n";

const root = createRoot(document.getElementById("root")!);

const start = () =>
    root.render(
        <StrictMode>
            <App />
        </StrictMode>,
    );

if (IS_MOD) {
    connectToGame().then(start, (error: Error) =>
        root.render(
            <div className="empty">
                <h1>{t("Connexion au jeu impossible")}</h1>
                <p>{error.message}</p>
                <button className="btn primary" onClick={() => location.reload()}>
                    {t("Réessayer")}
                </button>
            </div>,
        ),
    );
} else {
    start();
}
