// Optional: needs Playwright (npm install playwright, then npx playwright install chromium).
// Run: node tests/browser-smoke.cjs
// Browser test for the ط extension: loads it unpacked in Playwright's Chromium,
// opens a local page, and checks the launcher, the panel, error handling and the reload case.
const { chromium } = require("playwright");
const http = require("http");
const path = require("path");
const fs = require("fs");

const EXT = path.resolve(process.argv[2] || path.join(__dirname, ".."));
const OUT = path.join(require("os").tmpdir(), "tah-browser-smoke");
fs.mkdirSync(OUT, { recursive: true });

const PAGE = `<!doctype html><html><body style="font:16px sans-serif;padding:30px">
<h2>Test chat page</h2><textarea id="msg" rows="4" cols="50"></textarea></body></html>`;

// Read text from inside the extension's CLOSED shadow root via CDP (pierce: true).
async function panelText(page) {
  const cdp = await page.context().newCDPSession(page);
  const { root } = await cdp.send("DOM.getDocument", { depth: -1, pierce: true });
  const found = {};
  (function walk(n) {
    const id = n.attributes && n.attributes[n.attributes.indexOf("id") + 1];
    if (n.attributes && n.attributes.includes("id") && ["status", "launcher", "panel"].includes(id)) found[id] = n;
    for (const c of [...(n.children || []), ...(n.shadowRoots || [])]) walk(c);
  })(root);
  const out = {};
  for (const [k, n] of Object.entries(found)) {
    const { outerHTML } = await cdp.send("DOM.getOuterHTML", { backendNodeId: n.backendNodeId });
    out[k] = outerHTML.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 160);
    out[k + "Hidden"] = / hidden[ =>]/.test(outerHTML.slice(0, outerHTML.indexOf(">") + 1));
  }
  await cdp.detach();
  return out;
}

(async () => {
  const server = http.createServer((_, res) => { res.setHeader("Content-Type", "text/html"); res.end(PAGE); }).listen(0);
  const url = `http://localhost:${server.address().port}/`;
  const ctx = await chromium.launchPersistentContext("", {
    channel: "chromium", headless: true,
    args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`],
  });
  const results = [];
  const check = (name, ok, info) => { results.push({ name, ok }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${info ? "  -> " + info : ""}`); };
  try {
    let [sw] = ctx.serviceWorkers();
    if (!sw) sw = await ctx.waitForEvent("serviceworker", { timeout: 15000 });
    check("Extension service worker starts", !!sw, sw.url());

    const page = await ctx.newPage();
    await page.goto(url);
    await page.waitForTimeout(1500);
    let t = await panelText(page);
    check("Launcher button appears on page", t.launcher && !t.launcherHidden, t.launcher);
    await page.screenshot({ path: path.join(OUT, "1-launcher.png") });

    // Focus the chat field -> panel opens.
    await page.click("#msg");
    await page.fill("#msg", "aj mai office nahi aa sakta");
    await page.waitForTimeout(500);
    t = await panelText(page);
    check("Panel opens when chat field is focused", t.panel && !t.panelHidden);

    // No API key saved -> must show a clear message, not freeze.
    await page.focus("#msg");
    await page.keyboard.press("Alt+Shift+KeyE");
    await page.waitForTimeout(2500);
    t = await panelText(page);
    check("No key: shows 'save your Gemini API key' (no freeze)", /API key/i.test(t.status || ""), t.status);
    await page.screenshot({ path: path.join(OUT, "2-no-key.png") });

    // Fake key -> Google rejects -> must show an error, not stay loading.
    await sw.evaluate(() => chrome.storage.local.set({ "bosscomm.apiKey": "fake-test-key", "bosscomm.model": "gemini-3.5-flash-lite" }));
    await page.fill("#msg", "aj mai office nahi aa sakta");
    await page.focus("#msg");
    await page.keyboard.press("Alt+Shift+KeyE");
    await page.waitForTimeout(8000);
    t = await panelText(page);
    check("Fake key: shows an error message (no freeze)", /failed|connection|Gemini|response/i.test(t.status || "") && !/Finding the right/.test(t.status || ""), t.status);
    await page.screenshot({ path: path.join(OUT, "3-bad-key.png") });

    // Reload the extension while the page stays open (the classic "frozen after update" case).
    await sw.evaluate(() => chrome.runtime.reload()).catch(() => {});
    await page.waitForTimeout(3000);
    await page.fill("#msg", "kal meeting hai");
    await page.focus("#msg");
    await page.keyboard.press("Alt+Shift+KeyE");
    await page.waitForTimeout(2500);
    t = await panelText(page);
    check("After extension reload: tells user to refresh page", /Refresh this page/i.test(t.status || ""), t.status);
    await page.screenshot({ path: path.join(OUT, "4-after-reload.png") });
  } catch (e) {
    check("Test run", false, e.message);
  } finally {
    await ctx.close(); server.close();
    const failed = results.filter(r => !r.ok).length;
    console.log(`\n${results.length - failed}/${results.length} passed. Screenshots: ${OUT}`);
    process.exit(failed ? 1 : 0);
  }
})();
