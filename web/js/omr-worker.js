// omr-worker.js — runs the note recognizer (omr.js) in the background, in a
// "Web Worker", so the page stays responsive while a big photo is read.
// image-tab.js sends { id, image, options } and gets back { id, result } or { id, error }.
import { recognize } from "./omr.js";

self.onmessage = ({ data: { id, image, options } }) => {
  try {
    self.postMessage({ id, result: recognize(image, options) });
  } catch (error) {
    self.postMessage({ id, error: String(error) });
  }
};
