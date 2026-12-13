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
<h2>Test chat page</h2><textarea id="msg" rows="4" cols="50"></textarea><div id="ce" contenteditable="true" style="border:1px solid #999;min-height:40px;margin-top:10px"></div><input id="pw" type="password"></body></html>`;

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

// Run fn (with `this` = the element) on an element inside the CLOSED shadow root, found by id via CDP.
async function shadowCall(page, id, fn) {
  const cdp = await page.context().newCDPSession(page);
  try {
    const { root } = await cdp.send("DOM.getDocument", { depth: -1, pierce: true });
    let found = null;
    (function walk(n) {
      if (found) return;
      const attrs = n.attributes || [];
      if (attrs[attrs.indexOf("id") + 1] === id && attrs.includes("id")) { found = n; return; }
      for (const c of [...(n.children || []), ...(n.shadowRoots || [])]) walk(c);
    })(root);
    if (!found) return undefined;
    const { object } = await cdp.send("DOM.resolveNode", { backendNodeId: found.backendNodeId });
    const { result } = await cdp.send("Runtime.callFunctionOn", { objectId: object.objectId, functionDeclaration: fn.toString(), returnByValue: true });
    return result.value;
  } finally { await cdp.detach(); }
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
    // The assistant's host element sits on <html> with the maximum z-index.
    const visible = () => page.evaluate(() => {
      const host = [...document.documentElement.children].find(e => e.tagName === "DIV" && e.style.zIndex === "2147483647");
      return !!host && getComputedStyle(host).display !== "none";
    });
    let t;
    check("Nothing shows on page load", !(await visible()));
    await page.screenshot({ path: path.join(OUT, "1-page-load.png") });

    // Focusing a chat field alone must not open the assistant.
    await page.click("#msg");
    await page.waitForTimeout(400);
    check("Focusing a field does not open it", !(await visible()));

    // Typing "!!" opens it and removes the "!!" from the message.
    await page.keyboard.type("aj mai office nahi aa sakta!!");
    await page.waitForTimeout(400);
    t = await panelText(page);
    check("Typing !! in a textarea opens the panel", (await visible()) && t.panel && !t.panelHidden);
    const width = await page.evaluate(() => [...document.documentElement.children].find(e => e.tagName === "DIV" && e.style.zIndex === "2147483647").getBoundingClientRect().width);
    check("Compact panel is 100px wide", Math.round(width) === 100, `${width}px`);
    const value = await page.inputValue("#msg");
    check("The !! is removed from the textarea", value === "aj mai office nahi aa sakta", JSON.stringify(value));
    await page.screenshot({ path: path.join(OUT, "2-opened-by-bang.png") });

    // Clicking inside the panel keeps it open.
    const box = await page.evaluate(() => {
      const r = [...document.documentElement.children].find(e => e.tagName === "DIV" && e.style.zIndex === "2147483647").getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.bottom - 30 };
    });
    await page.mouse.click(box.x, box.y);
    await page.waitForTimeout(300);
    check("Clicking inside the panel keeps it open", await visible());

    // Clicking anywhere else on the page closes it.
    await page.mouse.click(600, 400);
    await page.waitForTimeout(300);
    check("Clicking outside the panel closes it", !(await visible()));

    // Esc also closes it.
    await page.click("#msg");
    await page.keyboard.press("End");
    await page.keyboard.type("!!");
    await page.waitForTimeout(300);
    check("Typing !! again reopens it", await visible());
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    check("Esc closes the panel", !(await visible()));

    // Same in a contenteditable editor (like WhatsApp Web).
    await page.click("#ce");
    await page.keyboard.type("kal meeting hai!!");
    await page.waitForTimeout(400);
    const ceText = await page.textContent("#ce");
    check("Typing !! in a contenteditable opens the panel and removes !!", (await visible()) && ceText === "kal meeting hai", JSON.stringify(ceText));
    await page.keyboard.press("Escape");

    // A single "!" must not open it.
    await page.click("#msg");
    await page.keyboard.press("End");
    await page.keyboard.type(" ok!");
    await page.waitForTimeout(300);
    check("A single ! does not open it", !(await visible()));

    // "!!" with no text box focused opens the assistant's own writing box.
    await page.click("h2");
    await page.keyboard.type("!!");
    await page.waitForTimeout(400);
    check("Typing !! on the page (no field) opens the panel", await visible());
    await page.screenshot({ path: path.join(OUT, "3-opened-on-page.png") });
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    check("Esc closes the page panel", !(await visible()));

    // Typing "!!" in a password field must never open it.
    await page.click("#pw");
    await page.keyboard.type("ab!!");
    await page.waitForTimeout(300);
    check("Password field: !! is ignored", !(await visible()));

    // No API key saved -> must show a clear message, not freeze.
    await page.fill("#msg", "aj mai office nahi aa sakta");

    // No API key saved -> must show a clear message, not freeze.
    await page.focus("#msg");
    await page.keyboard.press("Alt+Shift+KeyE");
    await page.waitForTimeout(2500);
    t = await panelText(page);
    check("No key: shows 'save your Gemini API key' (no freeze)", /API key/i.test(t.status || ""), t.status);
    await page.screenshot({ path: path.join(OUT, "4-no-key.png") });

    // Fake key -> Google rejects -> must show an error, not stay loading.
    await sw.evaluate(() => chrome.storage.local.set({ "bosscomm.apiKey": "fake-test-key", "bosscomm.model": "gemini-3.5-flash-lite" }));
    await page.fill("#msg", "aj mai office nahi aa sakta");
    await page.focus("#msg");
    await page.keyboard.press("Alt+Shift+KeyE");
    await page.waitForTimeout(8000);
    t = await panelText(page);
    check("Fake key: shows an error message (no freeze)", /failed|connection|Gemini|response/i.test(t.status || "") && !/Finding the right/.test(t.status || ""), t.status);
    await page.screenshot({ path: path.join(OUT, "5-bad-key.png") });

    // ---- C code helper, with Gemini's reply mocked inside the service worker (no real API call). ----
    const fixedCode = '#include <stdio.h>\n\nint main(void) {\n    int a = 5;\n    int b = 10;\n    printf("%d %d\\n", a, b);\n    return 0;\n}';
    await sw.evaluate(code => {
      globalThis.__lastBody = null;
      globalThis.fetch = async (url, init) => {
        globalThis.__lastBody = init.body;
        const text = JSON.stringify({ code, changes: ["Line 1: added #include <stdio.h>", "Line 2: added the missing semicolon", "Added variable b as requested"] });
        return new Response(JSON.stringify({ candidates: [{ finishReason: "STOP", content: { parts: [{ text }] } }] }), { status: 200, headers: { "Content-Type": "application/json" } });
      };
    }, fixedCode);
    await page.fill("#msg", 'int main() {\n  int a = 5\n  printf("%d", a);\n}\nis mein b variable add karo');
    await page.focus("#msg");
    await page.keyboard.press("Control+End");
    await page.keyboard.type("!!");
    await page.waitForTimeout(300);
    await page.keyboard.press("Alt+Shift+KeyC");
    await page.waitForTimeout(1500);
    t = await panelText(page);
    check("C code: status reports the changes", /Done: 3 changes/.test(t.status || ""), t.status);
    const resultValue = await shadowCall(page, "result", function () { return this.value; });
    check("C code: corrected code is shown", resultValue === fixedCode);
    const notes = await shadowCall(page, "notes", function () { return [...this.children].map(li => li.textContent); });
    check("C code: list of fixes is shown", Array.isArray(notes) && notes.length === 3, JSON.stringify(notes));
    const wide = await page.evaluate(() => [...document.documentElement.children].find(e => e.tagName === "DIV" && e.style.zIndex === "2147483647").getBoundingClientRect().width);
    check("C code: panel widens to show the code", wide > 300, `${wide}px`);
    await page.screenshot({ path: path.join(OUT, "5b-c-code.png") });
    const sentBody = JSON.parse(await sw.evaluate(() => globalThis.__lastBody));
    const sentSource = JSON.parse(sentBody.contents[0].parts[0].text).source_message;
    check("C code: the user's request is sent with the code", /is mein b variable add karo/.test(sentSource) && !sentSource.includes("!!"));
    check("C code: asks Gemini for JSON with a fixes list", sentBody.generationConfig.responseMimeType === "application/json");
    await shadowCall(page, "apply", function () { this.click(); });
    await page.waitForTimeout(400);
    check("C code: 'Use this message' puts the fixed code in the field", (await page.inputValue("#msg")) === fixedCode);
    await page.keyboard.press("Escape");

    // Reload the extension while the page stays open (the classic "frozen after update" case).
    await sw.evaluate(() => chrome.runtime.reload()).catch(() => {});
    await page.waitForTimeout(3000);
    await page.fill("#msg", "kal meeting hai");
    await page.focus("#msg");
    await page.keyboard.press("Alt+Shift+KeyE");
    await page.waitForTimeout(2500);
    t = await panelText(page);
    check("After extension reload: tells user to refresh page", /Refresh this page/i.test(t.status || ""), t.status);
    await page.screenshot({ path: path.join(OUT, "6-after-reload.png") });
  } catch (e) {
    check("Test run", false, e.message);
  } finally {
    await ctx.close(); server.close();
    const failed = results.filter(r => !r.ok).length;
    console.log(`\n${results.length - failed}/${results.length} passed. Screenshots: ${OUT}`);
    process.exit(failed ? 1 : 0);
  }
})();
