/* OLAPLEX SA dashboards: shared shell. Each site sets window.SITE (and optionally window.SECTIONS) before loading this file.
   A tile with an id that has a section in window.SECTIONS opens it at #id; other tiles say "Coming soon". */
(function () {
  const S = window.SITE, $ = (q, el) => (el || document).querySelector(q);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  let SEC = window.SECTIONS || null;   // null until sections.js has loaded (the home screen does not wait for it)
  const live = t => t.id && (SEC ? SEC[t.id] : true);

  function toast(msg) {
    const old = $(".toast"); if (old) old.remove();
    const t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2400);
  }

  /* helpers handed to every section */
  const h = {
    esc, toast,
    async json(url) {
      try { const r = await fetch(url, { cache: "no-cache" }); if (!r.ok) throw 0; return await r.json(); }
      catch (e) { return null; }
    },
    failed(el) { el.innerHTML = `<section class="empty"><h2>This page couldn't load</h2><p class="muted">Check your connection and try again.</p><button class="btn" type="button" onclick="location.reload()">Try again</button></section>`; },
    openWa(text) { window.open("https://wa.me/?text=" + encodeURIComponent(text), "_blank", "noopener"); },   // no number: the salon picks the contact
    async copy(text) {
      try { await navigator.clipboard.writeText(text); }
      catch (e) { const a = document.createElement("textarea"); a.value = text; a.setAttribute("readonly", ""); a.style.position = "fixed"; a.style.opacity = "0"; document.body.appendChild(a); a.select(); document.execCommand("copy"); a.remove(); }
      toast("Copied. Paste it into any message.");
    },
    /* wires [data-wa], [data-copy], [data-mail] inside box; getText returns the message or null to stop */
    shareButtons(box, getText, subject) {
      const on = (sel, fn) => { const b = $(sel, box); if (b) b.addEventListener("click", () => { const t = getText(); if (t) fn(t); }); };
      on("[data-wa]", t => h.openWa(t));
      on("[data-copy]", t => h.copy(t));
      on("[data-mail]", t => { location.href = "mailto:?subject=" + encodeURIComponent(subject || "OLAPLEX") + "&body=" + encodeURIComponent(t); });
    }
  };

  function home() {
    document.title = S.pageTitle || document.title;
    $("#app").innerHTML = `
      <header class="topbar"><div class="in"><a class="word eyebrow cursor" href="./">${esc(S.brand)}</a></div></header>
      <main class="wrap">
        <section class="land">
          <div>
            <p class="eyebrow muted" style="margin:0 0 16px">${esc(S.eyebrow)}</p>
            <h1>${S.title}</h1>
            <p class="lead">${esc(S.lead)}</p>
          </div>
          <div class="vid"><video id="hero" muted loop playsinline preload="none" poster="landing.jpg" aria-label="OLAPLEX Lab film"><source src="landing.mp4" type="video/mp4"></video></div>
        </section>
        <div class="grid">${S.tiles.map((t, i) => `
          <button class="tile${live(t) ? " live" : ""}" type="button" data-i="${i}">
            <span class="n">${String(i + 1).padStart(2, "0")}</span>
            <b>${esc(t.title)}</b>${t.blurb ? `<small>${esc(t.blurb)}</small>` : ""}
            <span class="soon"><span>${live(t) ? "Open" : "Coming soon"}</span></span>
          </button>`).join("")}
        </div>
        <p class="foot muted eyebrow">${esc(S.foot || "")}</p>
      </main>`;
    $(".grid").addEventListener("click", e => {
      const b = e.target.closest(".tile"); if (!b) return;
      const t = S.tiles[+b.dataset.i];
      if (live(t)) { fromHome = true; location.hash = t.id; } else toast(t.title + " is coming soon.");
    });
    const v = $("#hero");
    if (v && !slow() && !matchMedia("(prefers-reduced-motion: reduce)").matches) { v.autoplay = true; const p = v.play(); if (p && p.catch) p.catch(() => {}); }
    if (lastTile != null) { const b = $(`.tile[data-i="${lastTile}"]`); if (b) { b.scrollIntoView({ block: "center" }); b.focus({ preventScroll: true }); } }
  }

  let fromHome = false, lastTile = null;
  function section(id) {
    const sec = SEC[id], i = S.tiles.findIndex(t => t.id === id); lastTile = i;
    document.title = sec.title + " · " + (S.short || S.brand);
    $("#app").innerHTML = `
      <header class="topbar"><div class="in">
        <button class="back" type="button" aria-label="Back to the dashboard"><span aria-hidden="true">‹</span> Dashboard</button>
        <span class="eyebrow cursor muted">${esc(S.short || "")}</span></div></header>
      <main class="wrap sect${sec.full ? " full" : ""}">
        <p class="n eyebrow">${String(i + 1).padStart(2, "0")}</p><h1 class="st">${esc(sec.title)}</h1>
        <div class="body"><p class="muted loading">Loading…</p></div>
      </main>`;
    $(".back").onclick = () => { if (fromHome) history.back(); else location.hash = ""; };
    scrollTo(0, 0);
    Promise.resolve(sec.render($(".body"), h)).catch(() => h.failed($(".body")));
  }

  function route() {
    const id = decodeURIComponent(location.hash.slice(1));
    if (id && !SEC) { $("#app").innerHTML = `<main class="wrap"><p class="muted loading" style="padding-top:40px">Loading…</p></main>`; return; }   // tile code still on its way
    if (id && SEC[id]) section(id); else { home(); fromHome = false; }
  }

  /* slow signal or Data Saver: show the still picture, never make anyone wait for the film */
  function slow() { const c = navigator.connection; return !!(c && (c.saveData || /(^|-)(2g|3g)$/.test(c.effectiveType || ""))); }

  /* the OLAPLEX Lab film greets people once per visit, same as Bond Rewards */
  function splash() {
    try { if (sessionStorage.getItem(S.key + "_splash")) return; sessionStorage.setItem(S.key + "_splash", "1"); } catch (e) {}
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || slow()) return;
    if (location.hash.length > 1) return;   // opened straight into a section: skip the film
    const o = document.createElement("div"); o.className = "splash"; o.setAttribute("role", "dialog"); o.setAttribute("aria-label", "OLAPLEX Lab film");
    o.innerHTML = `<video muted playsinline autoplay preload="auto"><source src="landing.mp4" type="video/mp4"></video>
      <p class="eyebrow cursor" style="margin:0">${esc(S.brand)}</p><button class="btn" data-skip>${esc(S.go || "Let's go")}</button>`;
    document.body.appendChild(o);
    let gone = false; const done = () => { if (gone) return; gone = true; o.classList.add("out"); setTimeout(() => o.remove(), 450); };
    const v = $("video", o); v.addEventListener("ended", done); v.addEventListener("error", done);
    const p = v.play(); if (p && p.catch) p.catch(() => {});
    $("[data-skip]", o).onclick = done;
    setTimeout(() => { if (v.readyState < 2) done(); }, 1500);   // weak signal: don't make anyone wait
    setTimeout(done, 9000);
  }

  addEventListener("hashchange", route);
  route(); splash();
  if (!SEC) {   /* speed: the tiles' code loads behind the home screen; route again once it is here */
    const s = document.createElement("script"); s.src = "sections.js";
    s.onload = s.onerror = () => { SEC = window.SECTIONS || {}; if (location.hash.length > 1) route(); else document.querySelectorAll(".tile").forEach(b => { const t = S.tiles[+b.dataset.i]; if (!live(t)) { b.classList.remove("live"); b.querySelector(".soon span").textContent = "Coming soon"; } }); };
    document.head.appendChild(s);
  }
  if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
})();
