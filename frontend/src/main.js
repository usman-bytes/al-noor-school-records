import { createApp } from "./App.js";

const appRoot = document.getElementById("app");
if (appRoot) {
  createApp(appRoot);
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Service worker registration is progressive; ignore errors on unsupported local origins.
    });
  });
}
