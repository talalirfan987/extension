"use strict";
(() => {
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;z-index:2147483647;bottom:max(12px,env(safe-area-inset-bottom));right:max(12px,env(safe-area-inset-right));max-width:calc(100vw - 24px);width:fit-content;display:block";
  const root = host.attachShadow({ mode: "closed" });
  root.innerHTML = `<style>
    :host { all:initial; color-scheme:light; } * { box-sizing:border-box; } [hidden] { display:none!important; }
    #launcher { display:block; margin-left:auto; border:1px solid #d2e3ca; border-radius:24px; padding:11px 18px; background:#185b49; color:#fff; box-shadow:0 5px 24px #173e3426; font:600 15px/1.5 system-ui,sans-serif; cursor:grab; user-select:none; -webkit-user-select:none; touch-action:none; }
    #launcher:active, #launcher.is-dragging { cursor:grabbing; }
    #launcher.is-dragging { transform:none!important; }
    #scratch-label { display:block; margin-top:14px; font-size:12px; color:#61776d; }
    .box { width:min(348px,calc(100vw - 32px)); max-height:calc(100dvh - 40px); overflow:auto; padding:18px; border:1px solid #dce6e2; border-radius:22px; background:#fcfefc; color:#183c34; box-shadow:0 16px 60px #173e3426,0 2px 8px #173e3410; font:14px/1.5 system-ui,sans-serif; }
    .row { display:flex; gap:10px; align-items:center; cursor:grab; user-select:none; -webkit-user-select:none; touch-action:none; }
    .row:active, .row.is-dragging { cursor:grabbing; }
    .identity { flex:1; } strong { display:block; font-size:17px; letter-spacing:-.5px; } .tag { font-size:10px; color:#71847e; letter-spacing:1.5px; text-transform:uppercase; }
    .mark { width:38px; height:38px; display:grid; place-items:center; background:#185b49; color:#d9f4ad; border-radius:12px; font-size:24px; }
    button { font:inherit; cursor:pointer; transition:background .15s,transform .15s; } button:hover:not(:disabled) { transform:translateY(-1px); } button:disabled { opacity:.55; cursor:wait; } button:focus-visible,textarea:focus-visible { outline:3px solid #90b75d; outline-offset:3px; }
    #close { border:0; background:transparent; color:#74857e; font-size:23px; padding:0 5px; cursor:pointer; }
    .actions { display:grid; grid-template-columns:repeat(auto-fit,minmax(96px,1fr)); gap:9px; margin-top:15px; } .action { text-align:left; border:1px solid #dce6e2; border-radius:14px; background:#eef4f0; color:#214c3e; padding:13px 11px; } .action.primary { background:#185b49; color:white; border-color:#185b49; } .action { min-width:0; overflow-wrap:anywhere; } .action b { display:block; font-size:12px; margin:7px 0 2px; } .action small { display:block; font-size:10px; opacity:.8; } .symbol { font-size:19px; }
    textarea { width:100%; min-height:110px; max-height:200px; margin:12px 0 8px; padding:12px; resize:vertical; font:14px/1.7 system-ui,sans-serif; color:#183c34; background:#fff; border:1px solid #dce6e2; border-radius:12px; }
    #voice { width:100%; margin-top:10px; border:1px solid #cbdcbd; border-radius:12px; padding:11px; background:#eaf2df; color:#28543d; font-weight:650; } #voice[aria-pressed="true"] { background:#fff0ea; color:#a34229; border-color:#e9b6a3; } #heard { margin:10px 0 0; font-size:12px; color:#61776d; white-space:pre-wrap; overflow-wrap:anywhere; max-height:100px; overflow:auto; }
    #apply { width:100%; border:0; border-radius:11px; padding:10px; background:#dff0c3; color:#25421c; font-weight:650; }
    #status { margin:13px 0 0; font-size:12px; color:#61776d; } .foot { margin:14px 0 0; padding-top:10px; border-top:1px solid #e5ece7; color:#7b8c83; font-size:10px; }
    @media(max-width:420px) { .box { padding:14px; border-radius:18px; } .actions { grid-template-columns:1fr; } .action { display:grid; grid-template-columns:auto 1fr; column-gap:10px; align-items:center; padding:10px 12px; } .action .symbol { grid-row:1 / span 2; } .action b { margin:0; } textarea { min-height:90px; } }
    @media(max-height:560px) { .box { padding:12px; } textarea { min-height:70px; } .foot { display:none; } }
    @media(prefers-reduced-motion:reduce) { button { transition:none; } button:hover:not(:disabled) { transform:none; } }
    /* Compact mode: a 100px menu. It widens only when there is text to read
       (the page draft box, recognized speech, or a result). Placed last so it overrides the rules above. */
    .box { width:100px; padding:8px; border-radius:14px; font-size:11px; line-height:1.3; }
    .box:has(#scratch-area:not([hidden])), .box:has(#result:not([hidden])), .box:has(#heard:not([hidden])) { width:min(260px,calc(100vw - 32px)); }
    .row { gap:4px; justify-content:space-between; } .identity, .action small, .foot { display:none; }
    .mark { width:24px; height:24px; font-size:13px; border-radius:7px; }
    #close { font-size:18px; padding:0 2px; line-height:1; }
    .actions { grid-template-columns:1fr; gap:5px; margin-top:7px; }
    .action { display:flex; align-items:center; gap:5px; padding:6px 7px; border-radius:9px; }
    .action b { margin:0; font-size:11px; } .symbol { font-size:12px; min-width:16px; text-align:center; }
    #voice { margin-top:5px; padding:6px; border-radius:9px; font-size:11px; }
    #status { margin:6px 0 0; font-size:10px; overflow-wrap:anywhere; }
    textarea { min-height:70px; margin:6px 0; padding:7px; font-size:12px; line-height:1.5; border-radius:8px; }
    #heard { margin:6px 0 0; font-size:10px; } #scratch-label { margin-top:6px; font-size:10px; }
    #apply { padding:6px; border-radius:8px; font-size:11px; }
    #copy { padding:6px!important; margin-bottom:5px!important; border-radius:8px!important; font-size:11px; }
    /* C code results: monospace, wider panel, and a list of what was fixed. */
    #result.code { font:12px/1.5 ui-monospace,Consolas,"Courier New",monospace; white-space:pre; overflow-wrap:normal; tab-size:4; min-height:160px; max-height:320px; }
    .box:has(#result.code:not([hidden])) { width:min(440px,calc(100vw - 32px)); }
    #notes { margin:6px 0 0; padding-left:16px; font-size:10px; color:#3d5c50; max-height:120px; overflow:auto; overflow-wrap:anywhere; } #notes li { margin:2px 0; }
  </style><button id="launcher" aria-expanded="false" aria-controls="panel" aria-label="Open writing assistant" title="Drag to move, click to open">✦ ط</button><section id="panel" class="box" hidden aria-label="ط writing assistant"><div class="row"><span class="mark" aria-hidden="true">✦</span><div class="identity"><strong><span lang="ur" dir="rtl">ط</span></strong><span class="tag">A little help with words</span></div><button id="close" aria-label="Close assistant">×</button></div><div id="scratch-area" hidden><label id="scratch-label" for="scratch">Write or speak a message on any page</label><textarea id="scratch" dir="auto" maxlength="12000" placeholder="Type English, Roman Urdu or C code…"></textarea></div><div class="actions"><button id="translate" class="action primary" title="Change to English (Alt + Shift + E)"><span class="symbol" aria-hidden="true">A↗</span><b>English</b><small>English mein badlein</small></button><button id="roman" class="action" title="Roman Urdu (Alt + Shift + R)"><span class="symbol" aria-hidden="true">اردو</span><b>Roman</b><small>Roman Urdu mein badlein</small></button><button id="fix" class="action" title="Fix mistakes (Alt + Shift + F)"><span class="symbol" aria-hidden="true">✓</span><b>Fix</b><small>Isi zubaan mein theek aur behtar karein</small></button><button id="code" class="action" title="C code: make the changes you ask for and fix errors (Alt + Shift + C)"><span class="symbol" aria-hidden="true">{ }</span><b>C code</b><small>Code theek karein</small></button></div><button id="voice" aria-pressed="false" title="Speak Urdu → English">🎙 Voice</button><p id="heard" dir="auto" hidden></p><p id="status" role="status">Choose an action.</p><ul id="notes" hidden aria-label="What was changed"></ul><textarea id="result" aria-label="Suggested message" dir="auto" readonly hidden></textarea><button id="copy" hidden style="width:100%;margin-bottom:8px;border:1px solid #dce6e2;border-radius:10px;padding:9px;background:white;color:#214c3e">Copy message</button><button id="apply" hidden>Use this message ↗</button><p class="foot"><b>Tip:</b> type !! to open, Esc to close. Voice uses your browser’s speech service; recognized words go to Google for translation. The mic starts only when you click.</p></section>`;
  document.documentElement.append(host);
  const $ = id => root.getElementById(id);
  let target = null, snapshot = "", revision = 0, busy = false;
  const topPage = window.top === window;
  // Stay invisible until the user types the "!!" shortcut (or uses Alt+Shift+E/F/R).
  host.style.display = "none";

  function getSavedPosition() {
    try {
      const raw = sessionStorage.getItem("bosscomm_pos");
      if (raw) {
        const pos = JSON.parse(raw);
        if (typeof pos?.left === "number" && typeof pos?.top === "number") return pos;
      }
    } catch {}
    return null;
  }
  function savePosition(pos) {
    try {
      sessionStorage.setItem("bosscomm_pos", JSON.stringify(pos));
    } catch {}
  }
  let launcherPos = getSavedPosition();
  let suppressLauncherClick = false;

  function clampToScreen() {
    if (!host.style.left || host.style.left === "auto") return;
    const rect = host.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const minMargin = 8;
    const maxLeft = Math.max(minMargin, window.innerWidth - rect.width - minMargin);
    const maxTop = Math.max(minMargin, window.innerHeight - rect.height - minMargin);
    const clampedLeft = Math.round(Math.max(minMargin, Math.min(maxLeft, rect.left)));
    const clampedTop = Math.round(Math.max(minMargin, Math.min(maxTop, rect.top)));
    host.style.left = `${clampedLeft}px`;
    host.style.top = `${clampedTop}px`;
    host.style.right = "auto";
    host.style.bottom = "auto";
  }

  function applyPosition(pos) {
    if (!pos) return;
    host.style.left = `${pos.left}px`;
    host.style.top = `${pos.top}px`;
    host.style.right = "auto";
    host.style.bottom = "auto";
    requestAnimationFrame(clampToScreen);
  }

  if (launcherPos) {
    applyPosition(launcherPos);
  }
  window.addEventListener("resize", () => {
    if (host.style.left && host.style.left !== "auto") clampToScreen();
  });

  function setupDraggable(handle, isLauncher = false) {
    let isDragging = false;
    let hasMoved = false;
    let startX = 0, startY = 0;
    let startLeft = 0, startTop = 0;

    handle.addEventListener("pointerdown", e => {
      if (e.button !== 0) return;
      if (!isLauncher && e.target.closest("#close, button, textarea, input, a, [tabindex]")) return;

      const rect = host.getBoundingClientRect();
      startX = e.clientX;
      startY = e.clientY;
      startLeft = rect.left;
      startTop = rect.top;
      hasMoved = false;
      isDragging = true;
      try { handle.setPointerCapture(e.pointerId); } catch {}
    });

    handle.addEventListener("pointermove", e => {
      if (!isDragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;

      if (!hasMoved) {
        if (Math.hypot(dx, dy) < 5) return;
        hasMoved = true;
        handle.classList.add("is-dragging");
      }

      const width = host.offsetWidth;
      const height = host.offsetHeight;
      const minMargin = 8;
      const maxLeft = Math.max(minMargin, window.innerWidth - width - minMargin);
      const maxTop = Math.max(minMargin, window.innerHeight - height - minMargin);
      const newLeft = Math.round(Math.max(minMargin, Math.min(maxLeft, startLeft + dx)));
      const newTop = Math.round(Math.max(minMargin, Math.min(maxTop, startTop + dy)));

      host.style.left = `${newLeft}px`;
      host.style.top = `${newTop}px`;
      host.style.right = "auto";
      host.style.bottom = "auto";
    });

    const finishDrag = e => {
      if (!isDragging) return;
      isDragging = false;
      try { handle.releasePointerCapture(e.pointerId); } catch {}
      handle.classList.remove("is-dragging");

      if (hasMoved) {
        if (isLauncher) {
          suppressLauncherClick = true;
          setTimeout(() => { suppressLauncherClick = false; }, 100);
        }
        const rect = host.getBoundingClientRect();
        launcherPos = { left: Math.round(rect.left), top: Math.round(rect.top) };
        savePosition(launcherPos);
      }
    };

    handle.addEventListener("pointerup", finishDrag);
    handle.addEventListener("pointercancel", finishDrag);
  }

  setupDraggable($("launcher"), true);
  setupDraggable(root.querySelector(".row"), false);

  function openPanel() {
    host.style.display = "block"; $("panel").hidden = false; $("launcher").hidden = true;
    $("launcher").setAttribute("aria-expanded", "true");
    $("scratch-area").hidden = target !== $("scratch");
    if (host.style.left && host.style.left !== "auto") clampToScreen();
  }
  function collapsePanel() {
    $("panel").hidden = true; $("launcher").hidden = true;
    $("launcher").setAttribute("aria-expanded", "false");
    host.style.display = "none";
    if (launcherPos) {
      host.style.left = `${launcherPos.left}px`;
      host.style.top = `${launcherPos.top}px`;
      clampToScreen();
    }
  }
  $("launcher").onclick = () => {
    if (suppressLauncherClick) return;
    if (!target?.isConnected) { target = $("scratch"); reset(); }
    openPanel();
    if (target === $("scratch")) target.focus();
  };
  $("scratch").addEventListener("input", () => { if (target === $("scratch")) reset(); });
  $("copy").onclick = async () => {
    try { await navigator.clipboard.writeText($("result").value); $("status").textContent = "Copied. Paste it wherever you like."; }
    catch { $("result").focus(); $("result").select(); $("status").textContent = "Press Ctrl+C or ⌘+C to copy the selected message."; }
  };
  let voiceSession = null;
  function stopVoice(cancel = true) {
    const session = voiceSession;
    if (!session) return;
    if (cancel) { session.cancelled = true; voiceSession = null; }
    clearTimeout(session.timer);
    try { cancel ? session.recognition.abort() : session.recognition.stop(); } catch {}
    if (cancel) voiceControls(false);
  }
  function voiceControls(listening) {
    $("voice").textContent = listening ? "■ Stop" : "🎙 Voice";
    $("voice").setAttribute("aria-pressed", String(listening));
    $("fix").disabled = $("translate").disabled = $("roman").disabled = $("code").disabled = listening || busy;
  }
  $("voice").onclick = () => {
    if (voiceSession) { stopVoice(false); return; }
    if (busy || !target?.isConnected) return;
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) { $("status").textContent = "Voice is unavailable in this browser. Try Google Chrome, or type Urdu instead."; return; }
    if (!window.isSecureContext) { $("status").textContent = "Voice needs an HTTPS website. Open the secure version of this chat."; return; }
    reset();
    const session = { recognition: new Recognition(), field: target, draft: read(target), revision, text: "", cancelled: false, failed: false };
    voiceSession = session;
    const recognition = session.recognition;
    recognition.lang = "ur-PK";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    voiceControls(true);
    $("status").textContent = "Allow microphone access, then speak Urdu. Click Stop when finished.";
    recognition.onstart = () => { if (!session.cancelled) $("status").textContent = "Listening… Urdu mein bolein. Click Stop to translate."; };
    recognition.onresult = event => {
      if (session.cancelled || voiceSession !== session) return;
      let finalText = "", preview = "";
      for (let i = 0; i < event.results.length; i++) {
        const words = event.results[i][0].transcript;
        preview += words + " ";
        if (event.results[i].isFinal) finalText += words + " ";
      }
      session.text = finalText.trim();
      $("heard").textContent = preview.trim(); $("heard").hidden = false;
      if (preview.length > 3000) { session.failed = true; stopVoice(false); $("status").textContent = "That recording is too long. Try a shorter message."; }
    };
    recognition.onerror = event => {
      if (session.cancelled) return;
      session.failed = true;
      const errors = { "not-allowed": "Microphone access was denied. Allow it in this site's browser permissions and try again.", "audio-capture": "No microphone available. Connect or enable your microphone.", "no-speech": "No speech detected. Try again and speak clearly.", "network": "Speech service could not connect. Check your internet and try again.", "language-not-supported": "Urdu speech recognition is unavailable in this browser. Type Urdu instead.", "service-not-allowed": "The browser blocked its speech service. Try Google Chrome or type Urdu instead." };
      $("status").textContent = errors[event.error] || "Voice recording stopped. Please try again.";
    };
    recognition.onend = () => {
      clearTimeout(session.timer);
      if (voiceSession !== session) return;
      voiceSession = null; voiceControls(false);
      if (session.cancelled || session.failed || revision !== session.revision || target !== session.field || !target.isConnected || read(target) !== session.draft) return;
      if (!session.text) { $("status").textContent = "No speech detected. Click the mic and try again."; return; }
      void rewrite("translate", session.text);
    };
    try { recognition.start(); session.timer = setTimeout(() => stopVoice(false), 60000); }
    catch { stopVoice(); $("status").textContent = "Could not start the microphone. Check site permissions and try again."; }
  };
  window.addEventListener("pagehide", () => stopVoice());
  document.addEventListener("visibilitychange", () => { if (document.hidden) stopVoice(); });
  function editable(node) {
    if (!(node instanceof Element)) return null;
    let field = node.closest('textarea, input, [contenteditable="true"], [contenteditable=""], [contenteditable="plaintext-only"]');
    if (!field || field.disabled || field.readOnly || field.closest('[inert], [contenteditable="false"]')) return null;
    if (field instanceof HTMLInputElement && field.type !== "text") return null;
    if (/password|cc-|one-time-code/.test(field.getAttribute("autocomplete") || "")) return null;
    if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) {
      if (!field.isContentEditable) return null;
      while (field.parentElement?.isContentEditable) field = field.parentElement;
    }
    return field;
  }
  const read = field => "value" in field ? field.value : field.innerText;
  function reset() { stopVoice(); revision++; $("heard").hidden = true; $("result").hidden = true; $("copy").hidden = true; $("apply").hidden = true; $("notes").hidden = true; $("notes").replaceChildren(); $("result").classList.remove("code"); $("status").textContent = "Choose an action."; }
  document.addEventListener("focusin", event => {
    if (event.target === host) return;
    const field = editable(event.target);
    const open = !$("panel").hidden;
    if (!field) { target = null; if (open) { reset(); collapsePanel(); } return; }
    // Remember the field, but only open the panel on the "!!" shortcut.
    if (field !== target) { target = field; reset(); if (open) openPanel(); }
  }, true);

  // "!!" shortcut: typing two exclamation marks opens the assistant.
  const TRIGGER = "!!";
  // Remove the "!!" the user just typed before the caret. Returns true if it was found.
  function consumeTrigger(field) {
    if ("value" in field) {
      const end = field.selectionStart;
      if (end == null || end !== field.selectionEnd || end < TRIGGER.length || field.value.slice(end - TRIGGER.length, end) !== TRIGGER) return false;
      field.setSelectionRange(end - TRIGGER.length, end);
      // execCommand keeps undo history and notifies frameworks (React etc.) like real typing.
      if (!document.execCommand("delete")) {
        field.setRangeText("", end - TRIGGER.length, end, "end");
        field.dispatchEvent(new InputEvent("input", { bubbles: true, inputType: "deleteContentBackward" }));
      }
      return true;
    }
    const selection = window.getSelection();
    if (!selection || selection.rangeCount !== 1 || !selection.isCollapsed) return false;
    const node = selection.anchorNode, offset = selection.anchorOffset;
    if (!node || node.nodeType !== Node.TEXT_NODE || !field.contains(node) || offset < TRIGGER.length || node.data.slice(offset - TRIGGER.length, offset) !== TRIGGER) return false;
    selection.setBaseAndExtent(node, offset - TRIGGER.length, node, offset);
    document.execCommand("delete");
    return true;
  }
  document.addEventListener("input", event => {
    if (event.target === host) return;
    if (event.inputType === "insertText" && !event.isComposing && event.data?.includes("!")) {
      const field = editable(event.target);
      if (field && consumeTrigger(field)) {
        target = field; reset(); openPanel();
        $("status").textContent = "Choose an action for your message.";
        return;
      }
    }
    if (target && (event.target === target || target.contains(event.target))) reset();
  }, true);
  // "!!" on a page without a text box opens the assistant with its own writing box.
  let lastBang = 0;
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !$("panel").hidden && (event.target === host || (target && editable(event.target) === target))) {
      reset(); collapsePanel(); return;
    }
    if (event.key !== "!" || !topPage || event.isComposing || event.target === host || !$("panel").hidden) return;
    // Never react to typing inside any input, including password and search fields.
    if (event.target instanceof Element && (event.target.closest("input, textarea, select, [contenteditable]") || event.target.isContentEditable)) return;
    const now = Date.now();
    if (now - lastBang > 800) { lastBang = now; return; }
    lastBang = 0; event.preventDefault();
    target = $("scratch"); reset(); openPanel(); target.focus();
  }, true);
  // Clicking anywhere outside the panel closes it (clicks inside the closed shadow root
  // still list `host` in the event path, so those are ignored).
  document.addEventListener("pointerdown", event => {
    if ($("panel").hidden || event.composedPath().includes(host)) return;
    reset(); collapsePanel();
  }, true);
  $("close").onclick = () => {
    reset(); collapsePanel();
    if (target?.isConnected && target !== $("scratch")) target.focus();
  };
  const REFRESH_MESSAGE = "ط was updated or reloaded. Refresh this page (F5) and try again.";
  // After the extension is reloaded/updated, scripts already on the page lose their
  // connection to it (chrome.runtime.id becomes undefined). Detect that instead of failing silently.
  const extensionAlive = () => { try { return Boolean(chrome.runtime?.id); } catch { return false; } };
  // Send a request to the background worker, but never wait forever: if the worker
  // was stopped or the reply is lost, the panel would otherwise stay stuck as "busy".
  // timeoutMs must be longer than the background worker's own Gemini timeout (25s for chat, 45s for code).
  function askBackground(message, timeoutMs = 40000) {
    if (!extensionAlive()) return Promise.reject(new Error(REFRESH_MESSAGE));
    let timer;
    const timeout = new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error("ط did not respond. Refresh this page and try again.")), timeoutMs);
    });
    const request = Promise.resolve().then(() => chrome.runtime.sendMessage(message)).catch(error => {
      const text = String(error?.message || "");
      if (!extensionAlive() || /context invalidated|receiving end does not exist|message port closed/i.test(text)) throw new Error(REFRESH_MESSAGE);
      throw error;
    });
    return Promise.race([request, timeout]).finally(() => clearTimeout(timer));
  }
  async function rewrite(mode, spokenText = null) {
    if (busy || !target?.isConnected) return;
    const field = target;
    snapshot = read(field);
    const source = spokenText === null ? snapshot : spokenText;
    // C code can be longer than a chat message.
    const maxLength = mode === "code" ? 12000 : 3000;
    if (!source.trim() || source.length > maxLength) { $("status").textContent = `Enter a message of 1–${maxLength.toLocaleString("en-US")} characters.`; return; }
    reset(); const requestRevision = revision;
    if (spokenText !== null) { $("heard").textContent = spokenText; $("heard").hidden = false; }
    busy = true; $("voice").disabled = true; $("fix").disabled = $("translate").disabled = $("roman").disabled = $("code").disabled = true; $("status").textContent = mode === "code" ? "Checking your C code…" : mode === "translate" ? "Finding the right English words…" : mode === "roman" ? "Roman Urdu mein likh raha hoon…" : "Tidying up spelling and grammar…";
    try {
      const response = await askBackground({ type: "bosscomm.correct", text: source, mode }, mode === "code" ? 60000 : 40000);
      if (revision !== requestRevision || target !== field || !field.isConnected || read(field) !== snapshot) return;
      if (response?.error) throw new Error(response.error);
      if (!response?.text) throw new Error("No correction received. Try again.");
      $("result").value = response.text; $("result").hidden = false; $("copy").hidden = false;
      $("apply").hidden = field === $("scratch") || response.text === snapshot;
      $("status").textContent = response.text === snapshot ? "Looks good — no changes needed." : "Ready. Review your message below.";
      if (mode === "code") {
        // Show what was changed or fixed. textContent only: model output is never rendered as HTML.
        $("result").classList.add("code");
        const notes = Array.isArray(response.notes) ? response.notes.filter(note => typeof note === "string") : [];
        $("notes").replaceChildren(...notes.map(note => { const item = document.createElement("li"); item.textContent = note; return item; }));
        $("notes").hidden = notes.length === 0;
        $("status").textContent = notes.length ? `Done: ${notes.length} change${notes.length === 1 ? "" : "s"}. Review the code below.` : "No errors found. Your code looks good.";
      }
    } catch (error) { if (revision === requestRevision) $("status").textContent = error.message || "Reload this page and try again."; }
    finally { busy = false; $("voice").disabled = false; $("fix").disabled = $("translate").disabled = $("roman").disabled = $("code").disabled = false; }
  };
  $("fix").onclick = () => rewrite("correct");
  $("translate").onclick = () => rewrite("translate");
  $("roman").onclick = () => rewrite("roman");
  $("code").onclick = () => rewrite("code");
  $("apply").onclick = () => {
    const field = target, text = $("result").value;
    if (!field?.isConnected || read(field) !== snapshot || !editable(field)) { reset(); $("status").textContent = "Your draft changed. Check it again."; return; }
    field.focus();
    if ("value" in field) {
      const prototype = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(prototype, "value").set.call(field, text);
      field.dispatchEvent(new InputEvent("input", { bubbles:true, inputType:"insertReplacementText", data:text }));
    } else {
      const selection = window.getSelection(), range = document.createRange();
      range.selectNodeContents(field); selection.removeAllRanges(); selection.addRange(range);
      // Use the browser editing path to preserve undo and notify rich-text editors.
      if (!document.execCommand("insertText", false, text)) { $("status").textContent = "This editor does not support Apply. Copy the correction and paste it."; return; }
    }
    reset(); $("status").textContent = "Message updated. You’re ready to send.";
  };
  document.addEventListener("keydown", event => {
    if (event.altKey && event.shiftKey && ["KeyE", "KeyF", "KeyR", "KeyC"].includes(event.code) && !event.isComposing && editable(event.target)) { event.preventDefault(); openPanel(); $({ KeyE: "translate", KeyF: "fix", KeyR: "roman", KeyC: "code" }[event.code]).click(); }
  }, true);
})();
