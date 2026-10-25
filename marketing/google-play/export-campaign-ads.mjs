/**
 * Export the campaign artwork, using Chromium's built-in DevTools protocol.
 * No user data or real app session is opened. Run with the sandbox workflow up:
 * node marketing/google-play/export-campaign-ads.mjs
 */
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const out = path.resolve("generated-artifacts/jotrea-google-ads");
const profile = await mkdtemp(path.join(tmpdir(), "jotrea-ad-export-"));
const base = process.env.AD_PREVIEW_BASE ?? "http://localhost:80/__mockup";
const browser = spawn("/repl/tools/bin/chromium", [
  "--headless", "--no-sandbox", "--disable-dev-shm-usage",
  "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank",
], { stdio: "ignore" });
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
let socket;
try {
  let port;
  for (let i = 0; i < 100; i++) {
    try {
      port = (await readFile(path.join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0];
      break;
    } catch { await delay(100); }
  }
  if (!port) throw new Error("Chromium did not start.");
  const tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  socket = new WebSocket(tabs.find(t => t.type === "page").webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  let id = 0;
  const pending = new Map();
  const errors = [];
  socket.addEventListener("message", event => {
    const msg = JSON.parse(event.data);
    if (msg.method === "Runtime.exceptionThrown") errors.push(msg.params.exceptionDetails);
    const request = pending.get(msg.id);
    if (request) {
      pending.delete(msg.id);
      clearTimeout(request.timer);
      if (msg.error) request.reject(new Error(JSON.stringify(msg.error)));
      else request.resolve(msg.result);
    }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const requestId = ++id;
    const timer = setTimeout(() => {
      pending.delete(requestId);
      reject(new Error(`CDP timeout: ${method}`));
    }, 30000);
    pending.set(requestId, { resolve, reject, timer });
    socket.send(JSON.stringify({ id: requestId, method, params }));
  });
  const evaluate = async expression => {
    const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(JSON.stringify(r.exceptionDetails));
    return r.result.value;
  };
  await send("Page.enable");
  await send("Runtime.enable");
  await mkdir(out, { recursive: true });
  const sizes = [["square", 1200, 1200], ["landscape", 1200, 628], ["portrait", 1200, 1500]];
  const report = [];
  for (const component of ["Simple", "History", "Symptoms"]) {
    for (const [format, width, height] of sizes) {
      errors.length = 0;
      await send("Emulation.setDeviceMetricsOverride", {
        width, height, deviceScaleFactor: 1, mobile: false,
      });
      await send("Page.navigate", { url: `${base}/preview/jotrea-ads/${component}` });
      let ready = false;
      for (let attempt = 0; attempt < 100; attempt++) {
        await delay(100);
        ready = await evaluate(`Boolean(document.querySelector('#root')?.innerText.trim() && document.images.length)`);
        if (ready) break;
      }
      if (!ready) throw new Error(`Preview did not load: ${component}`);
      await evaluate(`(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map(i => i.decode()));
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
      })()`);
      const metrics = await evaluate(`({
        width: innerWidth, height: innerHeight,
        scrollWidth: document.documentElement.scrollWidth,
        scrollHeight: document.documentElement.scrollHeight,
        text: document.body.innerText,
        images: [...document.images].map(i => ({src: i.src, loaded: i.complete && i.naturalWidth > 0}))
      })`);
      if (errors.length || metrics.images.some(i => !i.loaded)) {
        throw new Error(`Render error: ${JSON.stringify({ errors, metrics })}`);
      }
      const { data } = await send("Page.captureScreenshot", {
        format: "png", captureBeyondViewport: false,
        clip: { x: 0, y: 0, width, height, scale: 1 },
      });
      const filename = `jotrea-${component.toLowerCase()}-${format}-${width}x${height}.png`;
      const bytes = Buffer.from(data, "base64");
      if (bytes.length > 5000000) throw new Error(`${filename} exceeds 5MB`);
      await writeFile(path.join(out, filename), bytes);
      report.push({ filename, bytes: bytes.length, ...metrics });
      console.log(`${filename}: ${bytes.length} bytes`);
    }
  }
  await writeFile(path.join(out, "verification.json"), JSON.stringify(report, null, 2));
} finally {
  socket?.close();
  browser.kill("SIGTERM");
  await new Promise(resolve => browser.exitCode !== null ? resolve() : browser.once("exit", resolve));
  await rm(profile, { recursive: true, force: true });
}
