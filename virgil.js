/* ============================================================
   virgil.js  -  "Ask Virgil" literature experiment
   ------------------------------------------------------------
   No server, no AI calls. Works on GitHub Pages.

   Every word Virgil (or Charon, or the Gate) speaks is sliced by
   LINE NUMBER out of CANTO_TEXTS (cantos.js), so it is always a
   verbatim quote. The only text that is not Dante's is the short
   authored narration and the grey "the canto is silent" notes,
   both styled differently so a reader can tell the difference.

   Public API (window.Virgil):
     attachToggle(cantoId, showReading)  adds the Read | Ask Virgil bar
     start(cantoId, showReading)         starts the experiment
     lines(cantoId)                      console helper: prints numbered lines
     check(cantoId)                      console helper: validates line ranges
   ============================================================ */
(function () {
  "use strict";

  const REDUCED = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  let S = null; // state of the current session

  /* ---------------- small helpers ---------------- */
  const el = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  };
  const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const scripts = () => (typeof VIRGIL_SCRIPTS !== "undefined" ? VIRGIL_SCRIPTS : {});
  const hasScript = id => !!scripts()[id];

  /* One entry per poem line: line n is out[n-1]; keeps the stanza index
     so your glossary popovers (keyed by stanza) still work inside quotes. */
  function flatLines(cantoId) {
    const stanzas = (typeof CANTO_TEXTS !== "undefined" && CANTO_TEXTS[cantoId]) || [];
    const out = [];
    stanzas.forEach((st, si) => st.split("\n").forEach(t => out.push({ text: t, stanza: si })));
    return out;
  }
  const getRange = r => S.lines.slice(r[0] - 1, r[1]).map((l, i) => ({ text: l.text, stanza: l.stanza, n: r[0] + i }));
  const joinRange = r => getRange(r).map(l => l.text.trim()).join(" ");
  const refText = r => (r[0] === r[1] ? "line " + r[0] : "lines " + r[0] + "\u2013" + r[1]);

  /* ---------------- matching (plain keywords, no AI) ----------------
     "mean*"      any word starting with "mean"
     "gate"       exactly the word "gate" (or "gates")
     "go in"      a phrase (worth double)                              */
  function normalise(s) {
    return s.toLowerCase().replace(/[^a-z0-9'\s]/g, " ").replace(/\s+/g, " ").trim();
  }
  function score(text, patterns) {
    const t = normalise(text);
    const words = t.split(" ");
    let pts = 0;
    (patterns || []).forEach(p => {
      if (p.includes(" ")) { if ((" " + t + " ").includes(" " + p + " ")) pts += 2; }
      else if (p.endsWith("*")) { const stem = p.slice(0, -1); if (words.some(w => w.startsWith(stem))) pts += 1; }
      else if (words.some(w => w === p || w === p + "s")) pts += 1;
    });
    return pts;
  }
  function resolve(text) {
    const room = cur();
    const cands = [];
    // current-room options win ties (+bonus); moves win ties over asks
    (room.asks || []).forEach(a => cands.push({ type: "ask", item: a, pts: score(text, a.match), bonus: 0.5 }));
    (room.moves || []).forEach(m => cands.push({ type: "move", item: m, pts: score(text, m.match), bonus: 0.6 }));
    // questions from rooms already visited stay askable
    S.visited.forEach(rid => {
      if (rid === S.roomId) return;
      (S.script.rooms[rid].asks || []).forEach(a => cands.push({ type: "ask", item: a, pts: score(text, a.match), bonus: 0 }));
    });
    const hits = cands.filter(c => c.pts >= 1);
    hits.sort((x, y) => (y.pts + y.bonus) - (x.pts + x.bonus));
    return hits[0] || null;
  }

  const cur = () => S.script.rooms[S.roomId];
  const unlocked = m => (m.needs || []).every(id => S.asked.has(id));

  /* ---------------- rendering ---------------- */
  function renderBlock(b) {
    const fig = el("figure", "vq-block vq-b-" + slug(b.who));
    fig.appendChild(el("figcaption", "vq-who", b.who));
    const body = el("blockquote", "vq-text");
    getRange(b.lines).forEach((ln, i) => {
      const d = el("span", "vq-line");
      d.style.setProperty("--i", i);
      if (typeof appendLineWithGlossary === "function") appendLineWithGlossary(d, ln.text, S.cantoId, ln.stanza);
      else d.textContent = ln.text;
      body.appendChild(d);
    });
    fig.appendChild(body);
    fig.appendChild(el("div", "vq-ref", "Inferno " + S.script.roman + ", " + refText(b.lines)));
    return fig;
  }
  const renderBlocks = (blocks, turn) => (blocks || []).forEach(b => turn.appendChild(renderBlock(b)));
  const note = (turn, text) => turn.appendChild(el("p", "vq-note", text));

  function enterRoom(id, turn) {
    const room = S.script.rooms[id];
    S.roomId = id;
    if (!S.visited.includes(id)) S.visited.push(id);
    const head = el("div", "vq-room");
    head.appendChild(el("h4", null, room.title));
    if (room.span) head.appendChild(el("span", null, refText(room.span)));
    turn.appendChild(head);
    if (room.narration) turn.appendChild(el("p", "vq-narration", room.narration));
    renderBlocks(room.onEnter, turn);
    if (room.scene != null && typeof setActiveScene === "function") setActiveScene(room.scene); // optional: sync left-hand image
  }

  function answerAsk(a, turn) {
    S.asked.add(a.id);
    if (a.note) note(turn, a.note);
    renderBlocks(a.answer, turn);
  }

  function doMove(m, turn) {
    if (!unlocked(m)) {
      note(turn, m.lockedNote || "You are not ready to go on. There is something to ask first.");
      return;
    }
    S.asked.add(m.id);
    renderBlocks(m.reply, turn);
    if (m.end || !m.to) return endSession(turn);
    enterRoom(m.to, turn);
  }

  function silence(turn) {
    note(turn, S.script.silence || "The canto gives Virgil no words for this.");
    if (S.script.deflect) renderBlocks([S.script.deflect], turn); // optional in-canto deflection
  }

  function endSession(turn) {
    S.ended = true;
    const box = el("div", "vq-end");
    box.appendChild(el("p", null, S.script.ending || "Here the canto ends."));
    const row = el("div", "vq-endrow");
    const read = el("button", "vq-chip", "Read Canto " + S.script.roman + " in full");
    read.type = "button";
    read.onclick = S.showReading;
    const again = el("button", "vq-chip", "Begin again");
    again.type = "button";
    again.onclick = () => start(S.cantoId, S.showReading);
    row.appendChild(read);
    row.appendChild(again);
    box.appendChild(row);
    turn.appendChild(box);
  }

  /* ---------------- one turn of conversation ---------------- */
  function handle(text, forced) {
    if (!text.trim() || S.ended) return;
    const turn = el("div", "vq-turn");
    const you = el("div", "vq-you");
    you.appendChild(el("small", null, "Dante"));
    you.appendChild(document.createTextNode(text));
    turn.appendChild(you);
    S.transcript.appendChild(turn);

    const hit = forced || resolve(text);
    if (!hit) silence(turn);
    else if (hit.type === "ask") answerAsk(hit.item, turn);
    else doMove(hit.item, turn);

    renderChips();
    turn.scrollIntoView({ behavior: REDUCED ? "auto" : "smooth", block: "start" });
    S.input.focus({ preventScroll: true });
  }

  function chip(text, cls, onclick) {
    const c = el("button", "vq-chip " + cls, text);
    c.type = "button";
    c.title = text;
    c.onclick = onclick;
    return c;
  }

  function renderChips() {
    const box = S.chips;
    box.textContent = "";
    S.hintBtn.hidden = S.ended;
    if (S.ended) return;
    box.hidden = !S.hints;
    const room = cur();
    (room.asks || []).forEach(a => {
      const label = a.dante ? joinRange(a.dante) : a.label;
      const c = chip(label, "ask" + (S.asked.has(a.id) ? " done" : ""), () => handle(label, { type: "ask", item: a }));
      box.appendChild(c);
    });
    (room.moves || []).filter(unlocked).forEach(m => {
      box.appendChild(chip(m.label, "act", () => handle(m.label, { type: "move", item: m })));
    });
  }

  /* ---------------- mode toggle + start ---------------- */
  function mountToggle(container, cantoId, showReading, active) {
    const old = container.querySelector(".vq-modebar");
    if (old) old.remove();
    const bar = el("div", "vq-modebar");
    const read = el("button", "vq-mode" + (active === "read" ? " active" : ""), "Read the canto");
    const ask = el("button", "vq-mode" + (active === "ask" ? " active" : ""), "Ask Virgil");
    read.type = ask.type = "button";
    read.onclick = showReading;
    ask.onclick = () => start(cantoId, showReading);
    bar.appendChild(read);
    bar.appendChild(ask);
    container.insertBefore(bar, container.firstChild);
  }

  function attachToggle(cantoId, showReading) {
    if (!hasScript(cantoId)) return;
    injectStyles();
    mountToggle(document.getElementById("poemContainer"), cantoId, showReading, "read");
  }

  function start(cantoId, showReading) {
    const script = scripts()[cantoId];
    if (!script) return;
    injectStyles();
    if (typeof clearPinnedGlosses === "function") clearPinnedGlosses();

    const container = document.getElementById("poemContainer");
    container.innerHTML = "";
    S = { cantoId, script, showReading, lines: flatLines(cantoId), asked: new Set(), visited: [], roomId: null, hints: true, ended: false };
    check(cantoId);

    mountToggle(container, cantoId, showReading, "ask");
    container.appendChild(el("h3", "canto-title", "Canto " + script.roman));
    container.appendChild(el("p", "canto-subtitle", script.title));

    const wrap = el("div", "vq-wrap");
    S.transcript = el("div", "vq-transcript");
    S.transcript.setAttribute("aria-live", "polite");
    wrap.appendChild(S.transcript);

    const form = el("form", "vq-composer");
    const label = el("label", "vq-sr", "Speak to Virgil");
    label.htmlFor = "vqInput";
    const row = el("div", "vq-row");
    S.input = el("input", "vq-input");
    S.input.id = "vqInput";
    S.input.type = "text";
    S.input.autocomplete = "off";
    S.input.placeholder = "Speak to Virgil, or act\u2026";
    const send = el("button", "vq-send", "Ask");
    send.type = "submit";
    row.appendChild(S.input);
    row.appendChild(send);
    S.chips = el("div", "vq-chips");
    S.hintBtn = el("button", "vq-hintbtn", "Hide suggestions");
    S.hintBtn.type = "button";
    S.hintBtn.onclick = () => {
      S.hints = !S.hints;
      S.hintBtn.textContent = S.hints ? "Hide suggestions" : "Show suggestions";
      renderChips();
    };
    form.appendChild(label);
    form.appendChild(row);
    form.appendChild(S.chips);
    form.appendChild(S.hintBtn);
    form.addEventListener("submit", e => {
      e.preventDefault();
      const v = S.input.value;
      S.input.value = "";
      handle(v);
    });
    wrap.appendChild(form);
    container.appendChild(wrap);

    const first = el("div", "vq-turn");
    if (script.intro) first.appendChild(el("p", "vq-intro", script.intro));
    S.transcript.appendChild(first);
    enterRoom(script.start, first);
    renderChips();
    document.getElementById("readerPanel").scrollTop = 0;
  }

  /* ---------------- author helpers (use in the browser console) ---------------- */
  function lines(cantoId) {
    const ls = flatLines(cantoId);
    console.table(ls.map((l, i) => ({ line: i + 1, text: l.text })));
    return ls.length;
  }

  function check(cantoId) {
    const sc = scripts()[cantoId];
    const total = flatLines(cantoId).length;
    let ok = true;
    const bad = (msg) => { ok = false; console.warn("[Virgil " + cantoId + "] " + msg); };
    if (!sc) { bad("no script found"); return false; }
    if (!total) bad("CANTO_TEXTS." + cantoId + " is empty or missing");
    const test = (r, where) => {
      if (!Array.isArray(r) || r.length !== 2 || r[0] < 1 || r[1] < r[0] || r[1] > total) bad("bad line range " + JSON.stringify(r) + " in " + where + " (canto has " + total + " lines)");
    };
    if (!sc.rooms[sc.start]) bad("start room '" + sc.start + "' does not exist");
    Object.keys(sc.rooms).forEach(rid => {
      const room = sc.rooms[rid];
      if (room.span) test(room.span, rid + ".span");
      (room.onEnter || []).forEach(b => test(b.lines, rid + ".onEnter"));
      (room.asks || []).forEach(a => {
        if (a.dante) test(a.dante, rid + "." + a.id + ".dante");
        if (!a.dante && !a.label) bad(rid + "." + a.id + " needs 'dante' or 'label'");
        (a.answer || []).forEach(b => test(b.lines, rid + "." + a.id + ".answer"));
      });
      (room.moves || []).forEach(m => {
        (m.reply || []).forEach(b => test(b.lines, rid + "." + m.id + ".reply"));
        if (m.to && !sc.rooms[m.to]) bad(rid + "." + m.id + " leads to unknown room '" + m.to + "'");
      });
    });
    if (ok) console.log("[Virgil " + cantoId + "] all line ranges are valid (" + total + " lines).");
    return ok;
  }

  /* ---------------- styles (match the existing reader panel) ---------------- */
  let styled = false;
  function injectStyles() {
    if (styled) return;
    styled = true;
    const css = `
    .vq-modebar{display:flex;justify-content:center;gap:10px;margin-bottom:1.75rem}
    .vq-mode{padding:8px 18px;border:1px solid rgba(201,162,77,.35);background:#201a22;border-radius:20px;font-family:'Cinzel',serif;font-weight:600;font-size:.9rem;color:#e6dcc8;cursor:pointer;transition:all .2s}
    .vq-mode:hover{border-color:var(--accent-red)}
    .vq-mode.active{background:var(--accent-red);border-color:var(--accent-red);color:#fff}

    .vq-wrap{display:flex;flex-direction:column;min-height:calc(100vh - 17rem)}
    .vq-transcript{display:flex;flex-direction:column;gap:1.5rem;padding-bottom:2rem}
    .vq-turn{display:flex;flex-direction:column;gap:1.1rem;scroll-margin-top:9.5rem}

    .vq-intro,.vq-narration{font-family:'Crimson Text',serif;font-style:italic;font-size:1.12rem;line-height:1.55;color:#b7ad9c;text-align:center;max-width:34rem;margin:0 auto}
    .vq-room{text-align:center;margin-top:.6rem}
    .vq-room h4{font-family:'Cinzel',serif;font-size:1.1rem;font-weight:600;color:#e6c373}
    .vq-room span{font-family:'Crimson Text',serif;font-style:italic;font-size:.98rem;color:#9e9280}

    .vq-you{align-self:flex-end;max-width:85%;background:#201a22;border:1px solid rgba(201,162,77,.35);border-radius:14px 14px 3px 14px;padding:.65rem 1rem;font-family:'Crimson Text',serif;font-size:1.15rem;line-height:1.5;color:#f4ece0}
    .vq-you small{display:block;font-family:'Cinzel',serif;font-size:.78rem;color:#9e9280;margin-bottom:.15rem}

    .vq-block{margin:0;align-self:flex-start;max-width:94%;border-left:2px solid var(--vq-c,#c9a24d);padding:.2rem 0 .2rem 1.1rem}
    .vq-b-virgil{--vq-c:#e6c373}
    .vq-b-charon,.vq-b-the-gate{--vq-c:#e05347}
    .vq-b-dante-narrating{--vq-c:#7f7566}
    .vq-who{font-family:'Cinzel',serif;font-size:.9rem;font-weight:700;color:var(--vq-c,#e6c373);margin-bottom:.3rem}
    .vq-text{margin:0;font-family:'Crimson Text',serif;font-size:1.28rem;line-height:1.7;color:#f4ece0}
    .vq-b-dante-narrating .vq-text{color:#d9cfbf}
    .vq-line{display:block;opacity:0;animation:vqIn .55s ease forwards;animation-delay:calc(var(--i) * 150ms)}
    @keyframes vqIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
    .vq-ref{margin-top:.4rem;font-family:'Crimson Text',serif;font-size:.95rem;color:#9e9280}

    .vq-note{align-self:center;max-width:30rem;text-align:center;font-family:'Inter',sans-serif;font-size:.88rem;line-height:1.45;color:#9e9280;border:1px dashed rgba(201,162,77,.3);border-radius:8px;padding:.5rem .9rem}

    .vq-end{text-align:center;font-family:'Crimson Text',serif;font-style:italic;font-size:1.12rem;color:#b7ad9c}
    .vq-endrow{display:flex;justify-content:center;flex-wrap:wrap;gap:8px;margin-top:.8rem}

    .vq-composer{position:sticky;bottom:0;margin-top:auto;padding:1rem 0 1.25rem;background:linear-gradient(to top,var(--paper-bg) 78%,transparent);z-index:6}
    .vq-row{display:flex;gap:8px}
    .vq-input{flex:1;min-width:0;background:#1b161d;border:1px solid rgba(201,162,77,.4);border-radius:8px;padding:.7rem .9rem;color:#f4ece0;font-family:'Crimson Text',serif;font-size:1.15rem}
    .vq-input::placeholder{color:#7f7566}
    .vq-send{background:var(--accent-red);color:#fff;border:1px solid var(--accent-red);border-radius:8px;padding:0 1.1rem;font-family:'Cinzel',serif;font-weight:600;cursor:pointer}
    .vq-chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:.7rem}
    .vq-chip{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;max-width:100%;text-align:left;padding:6px 14px;border:1px solid rgba(201,162,77,.35);background:#201a22;border-radius:16px;font-family:'Crimson Text',serif;font-size:1rem;line-height:1.35;color:#e6dcc8;cursor:pointer;transition:border-color .2s}
    .vq-chip:hover{border-color:var(--accent-red)}
    .vq-chip.act{font-style:italic;border-style:dashed}
    .vq-chip.done{opacity:.55}
    .vq-hintbtn{margin-top:.5rem;background:none;border:none;padding:0;font-family:'Inter',sans-serif;font-size:.8rem;color:#9e9280;text-decoration:underline;cursor:pointer}
    .vq-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
    .vq-input:focus-visible,.vq-send:focus-visible,.vq-chip:focus-visible,.vq-mode:focus-visible,.vq-hintbtn:focus-visible{outline:2px solid #e6c373;outline-offset:2px}

    @media (prefers-reduced-motion: reduce){.vq-line{animation:none;opacity:1}}
    @media (max-width:600px){.vq-block{max-width:100%}.vq-you{max-width:92%}}
    `;
    const tag = document.createElement("style");
    tag.id = "virgil-styles";
    tag.textContent = css;
    document.head.appendChild(tag);
  }

  window.Virgil = { attachToggle, start, lines, check };
})();
