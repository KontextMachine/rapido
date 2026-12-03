import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@kontextmachine/rapido/styles.css";

function App() {
  return <h1>Hello from the Rapido basic fixture</h1>;
}

const container = document.getElementById("root");
if (container === null) throw new Error("The page has no #root element.");

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
