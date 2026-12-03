import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { Router } from "@kontextmachine/rapido";
import "@kontextmachine/rapido/styles.css";
import history from "virtual:rapido/history";
import routes from "virtual:rapido/routes";

// A custom entry: it gets the history that `--router` and `--base` select.
const container = document.getElementById("root");
if (container === null) throw new Error("The page has no #root element.");

createRoot(container).render(
  <StrictMode>
    <h1>Rapido history fixture: custom entry</h1>
    <Router routes={routes} history={history} />
  </StrictMode>,
);
