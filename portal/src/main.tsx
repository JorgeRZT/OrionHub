import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { loadConfig } from "./lib/config";
import "./styles.css";

let content;
try {
  content = <App config={loadConfig(import.meta.env)} />;
} catch (e) {
  content = <p role="alert" style={{ padding: 24 }}>Configuration error: {(e as Error).message}</p>;
}

createRoot(document.getElementById("root")!).render(<StrictMode>{content}</StrictMode>);
