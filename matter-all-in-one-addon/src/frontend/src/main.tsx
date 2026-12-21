import React from "react";
import { createRoot } from "react-dom/client";
import { MotionConfig } from "motion/react";
import { App } from "./App";
import { ErrorBoundary } from "./components/ErrorBoundary";
import "../style.css";
import "./liquid-glass.css";

// Global fallback for unhandled script or module errors
window.addEventListener("error", (event) => {
  console.error("[Window Error]", event.error || event.message);
});

window.addEventListener("unhandledrejection", (event) => {
  console.error("[Unhandled Promise Rejection]", event.reason);
});

const container = document.getElementById("root");
if (container) {
  const root = createRoot(container);
  root.render(
    <React.StrictMode>
      <MotionConfig reducedMotion="user">
        <ErrorBoundary>
          <App />
        </ErrorBoundary>
      </MotionConfig>
    </React.StrictMode>,
  );
}
