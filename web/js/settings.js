// settings.js — the settings in the piano's frame (sound, tuning), the install button, offline support and the version.
import { setTuning, setSound, isAppleMobile } from "./audio.js";
import { VERSION } from "./version.js";
import { $, loadSetting, saveSetting, removeSetting } from "./app.js";

const SOUND = "playnotes-sound";
const TUNING = "playnotes-tuning";
/**
 * What ↺ Reset settings forgets: the settings, the colours, the closed help and the
 * welcome, and the MIDI keyboard. The notes on the staff, My songs and the scores stay.
 */
const RESET = [SOUND, TUNING, "playnotes-colours", "playnotes-edit-hint-closed", "playnotes-welcomed", "playnotes-midi-input"];

export function setUpSettings() {
  // ⚙️ Settings opens and closes the settings in the piano's frame.
  $("#settings-toggle").addEventListener("click", (e) => {
    const open = $("#settings").hidden;
    $("#settings").hidden = !open;
    e.currentTarget.setAttribute("aria-expanded", open);
    e.currentTarget.setAttribute("aria-pressed", open);
  });
  // Sound and tuning are kept for next time.
  const savedSound = loadSetting(SOUND);
  if ([...$("#sound").options].some((o) => o.value === savedSound)) $("#sound").value = savedSound;
  setSound($("#sound").value);
  const savedTuning = Number(loadSetting(TUNING));
  if (savedTuning >= 400 && savedTuning <= 480) $("#tuning").value = savedTuning;
  setTuning(Number($("#tuning").value) || 440);
  $("#tuning").addEventListener("change", (e) => {
    const a4 = Math.min(480, Math.max(400, Number(e.target.value) || 440));
    e.target.value = a4;
    setTuning(a4);
    saveSetting(TUNING, a4);
  });
  $("#sound").addEventListener("change", (e) => {
    setSound(e.target.value);
    saveSetting(SOUND, e.target.value);
  });
  // ↺ Everything back to how it was the first time (the notes and songs stay).
  $("#reset-settings").addEventListener("click", () => {
    if (!window.confirm("Reset the settings, colours and help to how they were at first? Your notes and songs stay.")) return;
    for (const name of RESET) removeSetting(name);
    location.reload();
  });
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
