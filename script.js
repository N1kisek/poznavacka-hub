// Společný kód poznávačky: Kvíz, Kartičky, Seznam. Nastavení je v index.html (window.QUIZ).
(function(){
  const CFG = window.QUIZ;
  const $ = id => document.getElementById(id);
  const GROUPS = CFG.groups || null;
  const groupOf = id => GROUPS && GROUPS.find(g => g.id === id);
  let ITEMS = [];

  const plural = (n, one, few, many) => n + " " + (n === 1 ? one : n > 1 && n < 5 ? few : many);
  const druhu = n => plural(n, "druh", "druhy", "druhů");
  const shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const nameHtml = it => esc(it.name) + (GROUPS ? `<small>${esc(groupOf(it.group).label)}</small>` : "");

  function picture(it, lazy){
    const img = new Image(); img.src = it.img; img.alt = ""; if (lazy) img.loading = "lazy";
    return img;
  }

  // Matching: bez diakritiky = správně, ale s upozorněním
  const strip = s => s.normalize("NFD").replace(/[̀-ͯ]/g, "");
  const norm = s => s.toLowerCase().replace(/\s+/g, " ").trim();
  function check(it, input){
    const a = norm(input);
    if (!a) return null;
    const names = [it.name].concat(it.alt || []);
    if (names.some(n => norm(n) === a)) return "ok";
    if (names.some(n => strip(norm(n)) === strip(a))) return "warn";
    return "bad";
  }

  /* ---------- QUIZ ---------- */
  let order = [], idx = 0, answers = [], pickedGroup = null;
  let time = 0, timer = null;
  const segBtns = [];
  function startTimer(){
    if (!CFG.timer) return;
    clearInterval(timer); time = 0; showTime();
    timer = setInterval(() => { time++; showTime(); }, 1000);
  }
  const fmtTime = () => Math.floor(time / 60) + ":" + String(time % 60).padStart(2, "0");
  function showTime(){ $("timer").textContent = fmtTime(); }

  function start(list){
    order = shuffle(list); idx = 0; answers = order.map(() => null);
    $("qdone").hidden = true; $("qcard").hidden = false;
    render(); startTimer();
  }
  function counts(){
    const c = { ok: 0, bad: 0, skip: 0 };
    answers.forEach(a => { if (!a) return; if (a.r === "ok" || a.r === "warn") c.ok++; else if (a.r === "bad") c.bad++; else c.skip++; });
    return c;
  }
  function setGroup(g){
    pickedGroup = g;
    segBtns.forEach(b => b.setAttribute("aria-pressed", b.dataset.g === g));
    updateConfirm();
  }
  function updateConfirm(){
    $("btn-confirm").disabled = !!answers[idx] || (GROUPS && (!pickedGroup || !$("qinput").value.trim()));
  }
  function render(){
    const it = order[idx], st = answers[idx];
    $("total").textContent = order.length; $("pos").textContent = idx + 1;
    const c = counts();
    $("score-ok").textContent = c.ok; $("score-bad").textContent = c.bad; $("score-skip").textContent = c.skip;
    $("bar").style.width = (answers.filter(Boolean).length / order.length * 100) + "%";

    const box = $("qimg"); box.innerHTML = ""; box.appendChild(picture(it));
    if (order[idx + 1]) new Image().src = order[idx + 1].img;
    const input = $("qinput"), fb = $("qfeedback");
    input.value = st ? st.text : ""; input.disabled = !!st;
    if (GROUPS){ setGroup(st ? st.group : null); segBtns.forEach(b => b.disabled = !!st); }
    $("btn-idk").disabled = !!st;
    $("btn-prev").disabled = idx === 0;
    $("btn-next").textContent = idx === order.length - 1 ? "Vyhodnotit →" : "Další →";
    updateConfirm();

    if (!st){ fb.hidden = true; fb.className = "feedback"; if (matchMedia("(hover:hover)").matches) input.focus({ preventScroll: true }); return; }
    fb.hidden = false;
    const name = `<span class="correct">${nameHtml(it)}</span>`;
    if (st.r === "ok"){ fb.className = "feedback ok"; fb.innerHTML = "Správně!" + name; }
    else if (st.r === "warn"){ fb.className = "feedback warn"; fb.innerHTML = "Správně, ale pozor na diakritiku:" + name; }
    else if (st.r === "bad"){ fb.className = "feedback bad"; fb.innerHTML = (st.wrongGroup ? "Špatná skupina, je to:" : "Špatně, je to:") + name; }
    else { fb.className = "feedback bad"; fb.innerHTML = "Tohle je:" + name; }
    $("btn-next").focus({ preventScroll: true });
  }
  function confirm(){
    if (answers[idx]) { next(); return; }
    const text = $("qinput").value;
    let r = check(order[idx], text);
    if (!r) { $("qinput").focus(); return; }
    if (GROUPS && !pickedGroup) return;
    let wrongGroup = false;
    if (GROUPS && pickedGroup !== order[idx].group){ wrongGroup = r !== "bad"; r = "bad"; }
    answers[idx] = { r, text, group: pickedGroup, wrongGroup };
    render();
  }
  function next(){
    if (idx < order.length - 1){ idx++; render(); return; }
    finish();
  }
  function finish(){
    clearInterval(timer);
    const ok = counts().ok;
    const wrong = order.filter((it, i) => !answers[i] || !(answers[i].r === "ok" || answers[i].r === "warn"));
    $("qcard").hidden = true; $("qdone").hidden = false;
    $("done-title").textContent = ok + " / " + order.length;
    $("done-text").textContent = (wrong.length ? `K procvičení: ${plural(wrong.length, CFG.noun.one, CFG.noun.few, CFG.noun.many)}. Projeď si je znovu.` : "Všechno správně, poznávačka je tvoje!")
      + (CFG.timer ? " Čas " + fmtTime() + "." : "");
    $("btn-wrong").hidden = !wrong.length;
    $("btn-wrong").onclick = () => start(wrong);
  }
  $("qform").addEventListener("submit", e => { e.preventDefault(); confirm(); });
  $("qinput").addEventListener("input", updateConfirm);
  $("btn-idk").addEventListener("click", () => { if (answers[idx]) return; answers[idx] = { r: "skip", text: "", group: null }; render(); });
  $("btn-prev").addEventListener("click", () => { if (idx > 0){ idx--; render(); } });
  $("btn-next").addEventListener("click", next);
  $("btn-restart").addEventListener("click", () => start(ITEMS));
  $("btn-restart2").addEventListener("click", () => start(ITEMS));
  document.addEventListener("keydown", e => {
    if (e.key === "Enter" && answers[idx] && !$("quiz").hidden && !$("qcard").hidden && document.activeElement !== $("btn-prev") && document.activeElement !== $("btn-next")) { e.preventDefault(); next(); }
  });

  /* ---------- SWIPE ---------- */
  function onSwipe(el, left, right){
    let x0 = null, y0 = null;
    el.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    el.addEventListener("touchend", e => {
      if (x0 === null) return;
      const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5){ e.preventDefault(); dx < 0 ? left() : right(); }
    });
  }

  /* ---------- LIST (atlas) ---------- */
  const list = $("list");
  const tiles = [];
  function buildList(){
    const sections = GROUPS ? GROUPS.map(g => ({ g, its: ITEMS.filter(i => i.group === g.id) })) : [{ g: null, its: ITEMS }];
    sections.forEach(({ g, its }) => {
      const grid = document.createElement("div"); grid.className = "grid";
      its.forEach(it => {
        const el = document.createElement("button");
        el.type = "button"; el.className = "fish"; el.dataset.q = strip(it.name.toLowerCase());
        const sp = document.createElement("div"); sp.className = "specimen"; sp.appendChild(picture(it, true));
        const nm = document.createElement("span"); nm.className = "name"; nm.textContent = it.name;
        el.append(sp, nm);
        el.addEventListener("click", () => {
          if (grid.classList.contains("hide-names")) el.classList.toggle("peek");
          else lbOpen(it);
        });
        tiles.push({ el, it }); grid.appendChild(el);
      });
      if (g){
        const sec = document.createElement("div"); sec.className = "group";
        sec.innerHTML = `<h2>${esc(g.plural)} <span>${its.length}</span></h2>`;
        sec.appendChild(grid); list.appendChild(sec);
      } else list.appendChild(grid);
    });
  }
  function filterList(){
    const q = strip($("filter").value.toLowerCase().trim());
    let n = 0;
    tiles.forEach(({ el }) => { const show = !q || el.dataset.q.includes(q); el.hidden = !show; if (show) n++; });
    list.querySelectorAll(".group").forEach(sec => { sec.hidden = ![...sec.querySelectorAll(".fish")].some(el => !el.hidden); });
    $("atlas-count").textContent = druhu(n);
  }
  $("filter").addEventListener("input", filterList);
  function setHide(hide){
    list.querySelectorAll(".grid").forEach(gr => gr.classList.toggle("hide-names", hide));
    list.querySelectorAll(".peek").forEach(el => el.classList.remove("peek"));
    $("names-hide").setAttribute("aria-pressed", hide);
    $("names-show").setAttribute("aria-pressed", !hide);
    $("atlas-mode").textContent = hide ? "Klikni na obrázek pro odkrytí jména" : "Klikni na obrázek pro zvětšení";
  }
  $("names-show").addEventListener("click", () => setHide(false));
  $("names-hide").addEventListener("click", () => setHide(true));

  /* ---------- LIGHTBOX ---------- */
  let lbList = [], lbI = 0, lbReturn = null;
  function lbRender(){
    const it = lbList[lbI];
    const box = $("lb-img"); box.innerHTML = ""; box.appendChild(picture(it));
    $("lb-name").innerHTML = nameHtml(it);
    $("lb-count").textContent = (lbI + 1) + " / " + lbList.length;
  }
  function lbOpen(it){
    lbList = tiles.filter(t => !t.el.hidden).map(t => t.it);
    lbI = Math.max(0, lbList.indexOf(it));
    lbReturn = document.activeElement;
    $("lb").hidden = false; document.body.style.overflow = "hidden";
    lbRender(); $("lb-close").focus();
  }
  function lbClose(){ $("lb").hidden = true; document.body.style.overflow = ""; if (lbReturn) lbReturn.focus({ preventScroll: true }); }
  function lbStep(d){ lbI = (lbI + d + lbList.length) % lbList.length; lbRender(); }
  $("lb-close").addEventListener("click", lbClose);
  $("lb-prev").addEventListener("click", () => lbStep(-1));
  $("lb-next").addEventListener("click", () => lbStep(1));
  $("lb").addEventListener("click", e => { if (e.target === $("lb")) lbClose(); });
  onSwipe($("lb-img"), () => lbStep(1), () => lbStep(-1));
  document.addEventListener("keydown", e => {
    if ($("lb").hidden) return;
    if (e.key === "Escape") lbClose();
    else if (e.key === "ArrowRight") lbStep(1);
    else if (e.key === "ArrowLeft") lbStep(-1);
  });

  /* ---------- FLASHCARDS ---------- */
  let deck = [], di = 0, known = new Set();
  const fcCard = $("fc-card");
  function fcStart(){
    deck = shuffle(ITEMS); di = 0; known = new Set();
    $("fc-done").hidden = true; $("fc-play").hidden = false;
    fcRender();
  }
  function fcRender(){
    $("fc-total").textContent = ITEMS.length;
    $("fc-known").textContent = known.size;
    $("fc-left").textContent = deck.length;
    $("fc-bar").style.width = (known.size / ITEMS.length * 100) + "%";
    if (!deck.length){ $("fc-play").hidden = true; $("fc-done").hidden = false; return; }
    if (di >= deck.length) di = 0;
    const it = deck[di];
    fcCard.classList.remove("flipped");
    const a = $("fc-img"), b = $("fc-img2");
    a.innerHTML = ""; b.innerHTML = "";
    a.appendChild(picture(it)); b.appendChild(picture(it));
    $("fc-front-name").innerHTML = nameHtml(it);
    $("fc-name").innerHTML = nameHtml(it);
    $("fc-prev").disabled = di === 0;
    $("fc-next").disabled = di >= deck.length - 1;
  }
  function fcFlip(){ fcCard.classList.toggle("flipped"); }
  function fcYes(){ if (!deck.length) return; known.add(deck[di]); deck.splice(di, 1); fcRender(); }
  function fcNo(){
    if (!deck.length) return;
    const [it] = deck.splice(di, 1);
    const pos = Math.min(deck.length, di + 3 + Math.floor(Math.random() * 3));
    deck.splice(pos, 0, it);
    fcRender();
  }
  fcCard.addEventListener("click", fcFlip);
  $("fc-yes").addEventListener("click", fcYes);
  $("fc-no").addEventListener("click", fcNo);
  $("fc-prev").addEventListener("click", () => { if (di > 0){ di--; fcRender(); } });
  $("fc-next").addEventListener("click", () => { if (di < deck.length - 1){ di++; fcRender(); } });
  $("fc-restart").addEventListener("click", fcStart);
  $("fc-again").addEventListener("click", fcStart);
  // "Obráceně" je volitelné: stránka ho nemusí mít
  if ($("fc-reverse")) $("fc-reverse").addEventListener("change",e => { fcCard.classList.toggle("reverse", e.target.checked); fcCard.classList.remove("flipped"); });
  document.addEventListener("keydown", e => {
    if ($("cards").hidden || e.target.tagName === "INPUT" || !$("lb").hidden) return;
    if (e.key === " " || e.key === "Enter"){ e.preventDefault(); fcFlip(); }
    else if (e.key === "ArrowRight") $("fc-next").click();
    else if (e.key === "ArrowLeft") $("fc-prev").click();
    else if (e.key === "1") fcNo();
    else if (e.key === "2") fcYes();
  });
  onSwipe(fcCard, () => $("fc-next").click(), () => $("fc-prev").click());

  /* ---------- TABS ---------- */
  function show(which){
    ["quiz", "cards", "atlas"].forEach(t => {
      $(t).hidden = which !== t;
      $("tab-" + t).setAttribute("aria-selected", which === t);
    });
    if (which === "cards") fcCard.focus({ preventScroll: true });
  }
  $("tab-quiz").addEventListener("click", () => show("quiz"));
  $("tab-cards").addEventListener("click", () => show("cards"));
  $("tab-atlas").addEventListener("click", () => show("atlas"));

  /* ---------- START ---------- */
  if (GROUPS){
    const seg = $("groups");
    GROUPS.forEach(g => {
      const b = document.createElement("button");
      b.type = "button"; b.dataset.g = g.id; b.textContent = g.label; b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", () => { if (!answers[idx]) setGroup(g.id); });
      seg.appendChild(b); segBtns.push(b);
    });
  }
  Promise.resolve(CFG.load()).then(items => {
    ITEMS = items;
    $("sub").textContent = druhu(ITEMS.length) + " · " + CFG.subtitle;
    $("fc-done-text").textContent = `Všech ${druhu(ITEMS.length)} máš označených jako „Umím“.`;
    buildList(); filterList();
    start(ITEMS); fcStart();
  }).catch(err => {
    console.error(err);
    const fb = $("qfeedback"); fb.hidden = false; fb.className = "feedback bad";
    fb.textContent = "Nepodařilo se načíst data. Zkus obnovit stránku.";
  });
})();
