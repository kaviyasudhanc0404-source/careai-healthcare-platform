import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

// A page that was open while a new version went online asks for files that no longer exist: load the new version.
// Not again within a minute, so a file that is really missing cannot keep the page reloading.
const RELOADED = 'nalvia_reloaded';
window.addEventListener('vite:preloadError', () => {
  if (Date.now() - Number(sessionStorage.getItem(RELOADED)) < 60_000) return;
  sessionStorage.setItem(RELOADED, String(Date.now()));
  window.location.reload();
});

createRoot(document.getElementById("root")!).render(<App />);
