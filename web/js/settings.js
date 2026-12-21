// settings.js — the Settings tab (sound, tuning), the install button, offline support and the version.
import { setTuning, setSound, isAppleMobile } from "./audio.js";
import { VERSION } from "./version.js";
import { $ } from "./app.js";

export function setUpSettings() {
  $("#tuning").addEventListener("change", (e) => setTuning(Number(e.target.value) || 440));
  $("#sound").addEventListener("change", (e) => setSound(e.target.value));
  // Older iPhones and iPads stay silent when the silent switch is on; newer ones are handled in audio.js.
  $("#ios-hint").hidden = !(isAppleMobile && !navigator.audioSession);

  // Install: the browser offers it once; the button shows only then.
  let installPrompt = null;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    installPrompt = e;
    $("#install").hidden = false;
  });
  $("#install").addEventListener("click", async () => {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    $("#install").hidden = true;
  });

  // Offline: sw.js keeps a copy of the app.
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    navigator.serviceWorker.register("sw.js").catch((e) => console.warn("Offline mode not available:", e));
  }
  $("#version").textContent = VERSION === "dev" ? "development version" : `version ${VERSION}`;
}
