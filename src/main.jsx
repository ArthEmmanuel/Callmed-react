import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { AccessibilityProvider } from "./accessibility/AccessibilityContext.jsx";
import "./styles.css";
import "./styles/final-polish.css";

createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AccessibilityProvider>
      <App />
    </AccessibilityProvider>
  </React.StrictMode>,
);
