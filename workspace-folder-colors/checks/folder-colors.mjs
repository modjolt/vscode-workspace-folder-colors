// Starts the built VS Code's own web server with a throwaway profile and opens a workspace of two folders, api and
// web, in headless Chrome. Reads what the Explorer rows and the editor tabs look like: their background and edge,
// as the browser computes them. The workbench is the same code as in the desktop app.
//
//   node folder-colors.mjs stock     without the setting: Explorer rows and tabs have no tint  (guard)
//   node folder-colors.mjs explorer  "workbench.workspaceFolderColors": { "api": "#3b82f6", "web": "#22c55e" }: the
//                                    api folder row and its files are tinted blue, web and its files green, and the
//                                    folder rows have an edge in their colour  (proof)
//   node folder-colors.mjs tabs      with the same setting, a tab of a file in api is tinted blue, one in web green,
//                                    with an edge in that colour  (proof)
//   node folder-colors.mjs active    the active tab, drawn by its own fill, is tinted too, with its top edge in the
//                                    folder's colour  (proof)
//   node folder-colors.mjs live      the setting changed while the window is open (api from blue to #ef4444) applies
//                                    at once, and removed, the tint goes  (proof)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";

const mode = process.argv[2];
if (!["stock", "explorer", "tabs", "active", "live"].includes(mode)) {
  console.error("usage: node folder-colors.mjs stock|explorer|tabs|active|live");
  process.exit(2);
}
const app = process.cwd();
const main = path.join(app, "out/server-main.js");
if (!fs.existsSync(main)) {
  console.error("no built VS Code in " + app + " (run the build first)");
  process.exit(2);
}
const browser = [
  process.env.CHROME,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
].find((c) => c && fs.existsSync(c));
if (!browser) {
  console.error("no Chrome/Chromium found; set CHROME");
  process.exit(2);
}

// inside the app's own ignored build folder: a short path, which the server needs for its sockets
fs.mkdirSync(path.join(app, ".build"), { recursive: true });
const dir = fs.mkdtempSync(path.join(app, ".build", "fc-"));
const profile = fs.mkdtempSync(path.join(os.tmpdir(), "fc-chrome-"));
const settings = path.join(dir, "data/data/Machine/settings.json");
// the folder and the shared settings beside it: in the temporary folder, outside the app
const root = fs.mkdtempSync(path.join(os.tmpdir(), "fc-ws-"));
const work = path.join(root, "work");
fs.mkdirSync(path.dirname(settings), { recursive: true });
fs.mkdirSync(work);
const json = (file, value) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(value, null, 2)); };
const base = {
  "workbench.startupEditor": "none", "telemetry.telemetryLevel": "off", "extensions.autoCheckUpdates": false,
  "workbench.secondarySideBar.defaultVisibility": "hidden", "chat.disableAIFeatures": true, "git.enabled": false,
  "security.workspace.trust.enabled": false,
};
for (const [folder, files] of [["api", ["server.ts", "routes.ts"]], ["web", ["app.tsx", "styles.css"]]]) {
  fs.mkdirSync(path.join(work, folder));
  for (const f of files) fs.writeFileSync(path.join(work, folder, f), `// ${folder}/${f}\n`);
}
const workspaceFile = path.join(work, "project.code-workspace");
json(workspaceFile, { folders: [{ path: "api" }, { path: "web" }] });
const COLORS = { "api": "#3b82f6", "web": "#22c55e" };
json(settings, { ...base, "window.title": "folder-colors ${activeEditorShort}", ...(mode === "stock" ? {} : { "workbench.workspaceFolderColors": COLORS }) });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let log = "";
const start = (command, args, env = {}) => {
  const child = spawn(command, args, { cwd: app, env: { ...process.env, ...env }, stdio: ["ignore", "pipe", "pipe"] });
  child.stdout.on("data", (d) => (log += d));
  child.stderr.on("data", (d) => (log += d));
  return child;
};
const server = start(process.execPath, [main, "--host", "127.0.0.1", "--port", "0", "--without-connection-token", "--accept-server-license-terms", "--disable-workspace-trust",
  "--server-data-dir", path.join(dir, "data"), "--telemetry-level", "off"], { NODE_ENV: "development", VSCODE_DEV: "1" });
// --no-sandbox: a browser cannot start its own sandbox inside the operating-system sandbox this check runs in
const chrome = start(browser, ["--headless=new", "--no-sandbox", "--disable-gpu", "--disable-crash-reporter", "--disable-breakpad",
  "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--disable-background-networking", "--disable-sync",
  "--window-size=1280,800", "--user-data-dir=" + profile, "--remote-debugging-port=0", "about:blank"]);
const end = async (code) => {
  for (const child of [chrome, server]) { try { child.kill("SIGKILL"); } catch {} }
  await sleep(1500);
  for (const d of [dir, profile, root]) { try { fs.rmSync(d, { recursive: true, force: true, maxRetries: 5 }); } catch {} }
  process.exit(code);
};
const fail = (message) => { console.error("FAIL: " + message); return end(1); };
const until = async (what, seconds, f) => {
  for (let i = 0; i < seconds * 4; i++) { const v = await f().catch(() => null); if (v) return v; await sleep(250); }
  console.error(log.slice(-1500));
  await fail(what);
};

const web = await until("the VS Code server did not start", 60, async () => /Extension host agent listening on (\d+)/.exec(log)?.[1]);
const port = await until("the browser did not start", 60, async () => /DevTools listening on ws:\/\/[^:]+:(\d+)/.exec(log)?.[1]);
const page = await until("no browser page", 30, async () => (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === "page"));
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const waiting = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); waiting.get(d.id)?.(d.result ?? {}); waiting.delete(d.id); };
const send = (method, params = {}) => new Promise((r) => { waiting.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
const js = async (expression) => (await send("Runtime.evaluate", { expression, returnByValue: true })).result?.value;
const remote = (p) => "vscode-remote://127.0.0.1:" + web + p;
await send("Page.enable");
await send("Page.navigate", { url: `http://127.0.0.1:${web}/?workspace=${encodeURIComponent(remote(workspaceFile))}` });
await send("DOM.enable");
await send("CSS.enable");
const box = (selector) => js(`(() => { const e = ${selector}; if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; })()`);
const mouse = async (type, x, y, button = "left", clickCount = 1) => send("Input.dispatchMouseEvent", { type, x, y, button, buttons: type === "mouseReleased" ? 0 : (button === "middle" ? 4 : 1), clickCount });
const click = async (b, { button = "left", count = 1 } = {}) => {
  const x = b.x + b.w / 2, y = b.y + b.h / 2;
  await send("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
  for (let c = 1; c <= count; c++) { await mouse("mousePressed", x, y, button, c); await mouse("mouseReleased", x, y, button, c); }
};

const title = () => js("document.title");
// what the browser draws for an Explorer row (by its label) and for a tab (by its file name)
const look = (selector) => js(`(() => { const e = ${selector}; if (!e) return null; const s = getComputedStyle(e); return { folder: e.getAttribute("data-workspace-folder"), image: s.backgroundImage, shadow: s.boxShadow }; })()`);
const row = (label) => look(`[...document.querySelectorAll(".explorer-folders-view .monaco-list-row")].find(r => r.querySelector(".label-name")?.textContent === ${JSON.stringify(label)})?.querySelector(".monaco-tl-row")`);
const tab = (name) => look(`document.querySelector('.tabs-container > .tab[data-resource-name=${JSON.stringify(name)}]')`);
// a tint is a gradient of the colour mixed with transparency; the browser writes the colour as rgb or color(srgb ...)
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const has = (text, hex) => { if (!text) return false; const [r, g, b] = rgb(hex); return text.includes(`${r}, ${g}, ${b}`) || text.includes(`srgb ${(r / 255).toFixed(3).replace(/0+$/, "")}`) || new RegExp(`srgb ${(r / 255).toFixed(2)}\\d* ${(g / 255).toFixed(2)}\\d* ${(b / 255).toFixed(2)}`).test(text); };
const tinted = (l, hex) => !!l && l.image !== "none" && has(l.image, hex);

await until("the workspace did not open", 90, async () => (await row("api")) && (await row("web")));
await sleep(1500);
// open both folders in the Explorer, so their files show
for (const name of ["api", "web"]) {
  const r = await row("server.ts") && name === "api" ? null : await box(`[...document.querySelectorAll(".explorer-folders-view .monaco-list-row")].find(r => r.querySelector(".label-name")?.textContent === ${JSON.stringify(name)})`);
  const expanded = await js(`[...document.querySelectorAll(".explorer-folders-view .monaco-list-row")].find(r => r.querySelector(".label-name")?.textContent === ${JSON.stringify(name)})?.getAttribute("aria-expanded")`);
  if (r && expanded !== "true") { await click(r); await sleep(800); }
}
await until("the files of both folders did not show in the Explorer", 20, async () => (await row("server.ts")) && (await row("app.tsx")));
// open a file of each folder as a tab, with a double click in the Explorer
const openTabs = async () => {
  for (const name of ["server.ts", "app.tsx"]) {
    await click(await box(`[...document.querySelectorAll(".explorer-folders-view .monaco-list-row")].find(r => r.querySelector(".label-name")?.textContent === ${JSON.stringify(name)})`), { count: 2 });
    await sleep(800);
  }
  await until("the two tabs did not open", 30, async () => (await tab("server.ts")) && (await tab("app.tsx")));
};

if (mode === "stock") {
  await openTabs();
  const looks = [await row("api"), await row("server.ts"), await row("web"), await row("app.tsx"), await tab("server.ts"), await tab("app.tsx")];
  const odd = looks.filter((l) => l.image !== "none");
  if (odd.length) await fail("without the setting something is tinted: " + JSON.stringify(odd));
  console.log("OK stock: without the setting, Explorer rows of api and web and their tabs have no tint");
  await end(0);
}

if (mode === "explorer") {
  const want = [["api", COLORS.api], ["server.ts", COLORS.api], ["routes.ts", COLORS.api], ["web", COLORS.web], ["app.tsx", COLORS.web], ["styles.css", COLORS.web]];
  for (const [label, hex] of want) {
    const l = await row(label);
    if (!tinted(l, hex)) await fail(`${label} is not tinted ${hex}: ${JSON.stringify(l)}`);
  }
  const api = await row("api"), file = await row("server.ts");
  if (!has(api.shadow, COLORS.api)) await fail("the api folder row has no edge in its colour: " + api.shadow);
  if (has(file.shadow, COLORS.api)) await fail("a file row has the folder's edge too: " + file.shadow);
  console.log(`OK explorer: api, server.ts, routes.ts tinted ${COLORS.api}; web, app.tsx, styles.css tinted ${COLORS.web}; the folder rows have an edge in their colour, file rows do not`);
  await end(0);
}

if (mode === "tabs") {
  await openTabs();
  const a = await tab("server.ts"), w = await tab("app.tsx");
  // the edge is a 2px stripe of the full colour at the bottom of the tint
  const edged = (l, hex) => tinted(l, hex) && /to top, (rgb|color)\([^)]*\) 2px/.test(l.image) && !/to top, (rgb|color)\([^)]*\/[^)]*\) 2px/.test(l.image);
  if (!edged(a, COLORS.api)) await fail("the server.ts tab (api) is not tinted blue with a blue edge: " + JSON.stringify(a));
  if (!edged(w, COLORS.web)) await fail("the app.tsx tab (web) is not tinted green with a green edge: " + JSON.stringify(w));
  console.log(`OK tabs: server.ts (api) tinted ${COLORS.api}, app.tsx (web) tinted ${COLORS.web}, each with an edge in that colour`);
  await end(0);
}

if (mode === "active") {
  await openTabs();
  // the active tab (app.tsx, opened last) is drawn by its fill: what shows is the fill's tint and its top edge
  const active = await js(`(() => { const t = document.querySelector('.tabs-container > .tab.active'); const fill = t?.querySelector(".tab-fill"); const top = t?.querySelector(".tab-border-top-container"); return { name: t?.getAttribute("data-resource-name"), fill: fill ? getComputedStyle(fill).backgroundImage : null, top: top ? getComputedStyle(top).backgroundColor : null }; })()`);
  if (active?.name !== "app.tsx") await fail("app.tsx is not the active tab: " + JSON.stringify(active));
  if (active.fill === null && !(await tab("app.tsx")).image.includes("2px")) await fail("the active app.tsx tab has neither a fill nor its own tint");
  if (active.fill !== null && !has(active.fill, COLORS.web)) await fail("the active app.tsx tab is not tinted green: " + JSON.stringify(active));
  if (active.top !== null && !has(active.top, COLORS.web)) await fail("the active app.tsx tab's top edge is not green: " + JSON.stringify(active));
  console.log(`OK active: the active app.tsx tab (web) is tinted ${COLORS.web}, with a top edge in that colour`);
  await end(0);
}

// live
if (!tinted(await row("server.ts"), COLORS.api)) await fail("before the change server.ts is not tinted blue");
json(settings, { ...base, "window.title": "folder-colors ${activeEditorShort}", "workbench.workspaceFolderColors": { ...COLORS, "api": "#ef4444" } });
await until("changed while the window is open, api did not turn red", 15, async () => tinted(await row("server.ts"), "#ef4444"));
if (!tinted(await row("app.tsx"), COLORS.web)) await fail("web lost its colour when api changed");
json(settings, { ...base, "window.title": "folder-colors ${activeEditorShort}" });
await until("with the setting removed, the tint did not go", 15, async () => (await row("server.ts")).image === "none" && (await row("app.tsx")).image === "none");
console.log("OK live: api turned from #3b82f6 to #ef4444 while the window was open, web stayed green, and removing the setting took the tint away");
await end(0);
