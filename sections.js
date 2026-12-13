/* OLAPLEX SA salon dashboard: the live sections. shell.js opens one when its tile is tapped (#hash).
   Each section: SECTIONS[id] = { title, render(el, h) }; h = helpers from shell.js.
   Nothing a salon types is stored anywhere: names live only in the open page. */
window.SECTIONS = (function () {
  const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const parse = s => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s || ""); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null; };
  const fmt = d => d ? `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` : "";
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const updated = j => j && j.updated ? `<p class="upd eyebrow muted">Last updated ${fmt(parse(j.updated))}</p>` : "";
  const pic = (src, alt, cls) => src
    ? `<img class="${cls || "pic"}" src="${src}" alt="${alt}" loading="lazy" decoding="async">`
    : `<img class="${cls || "pic"} none" src="icon-192.png" alt="" loading="lazy">`;

  /* salon name box shared by WhatsApp buttons; kept in memory for this visit only */
  let salon = "";
  function salonBox(h, id) {
    return `<label class="field" for="${id}"><span class="eyebrow">Your salon name</span>
      <input id="${id}" type="text" autocomplete="organization" maxlength="80" placeholder="e.g. Studio 21, Sandton" value="${h.esc(salon)}"></label>`;
  }
  function wireSalon(el, id) { const i = el.querySelector("#" + id); i.addEventListener("input", () => { salon = i.value.trim(); }); return i; }
  function needSalon(h, input) {
    salon = input.value.trim();
    if (salon) return true;
    input.focus(); input.classList.add("bad"); setTimeout(() => input.classList.remove("bad"), 1600);
    h.toast("Type your salon name first."); return false;
  }

  /* ---------- 9. Current Out of Stocks ---------- */
  const stock = {
    title: "Current Out of Stocks",
    async render(el, h) {
      const j = await h.json("data/stock.json"); if (!j) return h.failed(el);
      const t = today(), items = j.items || [];
      const back = items.filter(i => { const d = parse(i.back); return i.status === "back" && d && d <= t && (t - d) / 864e5 <= 14; });
      const out = items.filter(i => i.status === "out"), low = items.filter(i => i.status === "low");
      let html = "";
      if (back.length) html += `<section class="banner" aria-label="Back in stock">
          <p class="eyebrow">Back in stock</p>
          <ul>${back.map(i => `<li>${pic(i.image, h.esc(i.name), "pic sm")}<span><b>${h.esc(i.name)}</b><small>Back since ${fmt(parse(i.back))}</small></span></li>`).join("")}</ul>
        </section>`;
      if (!out.length && !low.length) {
        html += `<section class="empty"><img src="icon-192.png" alt="" width="64" height="64">
          <h2>Everything is in stock</h2><p class="muted">${back.length ? "Everything else is" : "The full OLAPLEX range is"} available to order right now.</p></section>`;
      }
      if (out.length) html += `<h2 class="sec">Out of stock</h2><ul class="cards">${out.map(i => `
          <li class="card">
            <div class="row">${pic(i.image, h.esc(i.name))}<div><b>${h.esc(i.name)}</b>
              <p class="exp">Expected: ${i.expected ? h.esc(i.expected) : "date to be confirmed"}</p></div></div>
            ${i.alt && i.alt.length ? `<div class="alt"><p class="eyebrow muted">Meanwhile, try</p>${i.alt.map(a => `<div class="row">${pic(a.image, h.esc(a.name), "pic sm")}<b>${h.esc(a.name)}</b></div>`).join("")}</div>` : ""}
          </li>`).join("")}</ul>`;
      if (low.length) html += `<h2 class="sec">Running low, order now</h2>
        <form class="card order" novalidate>
          <ul class="lows">${low.map((i, n) => `<li class="row">
              <input type="checkbox" id="lo${n}" checked aria-label="Order ${h.esc(i.name)}">
              <label for="lo${n}" class="row grow">${pic(i.image, "", "pic sm")}<b>${h.esc(i.name)}</b></label>
              <input class="qty" type="number" inputmode="numeric" min="1" max="999" placeholder="Qty" aria-label="Quantity of ${h.esc(i.name)}">
            </li>`).join("")}</ul>
          ${salonBox(h, "salonLow")}
          <div class="acts"><button class="btn" type="button" data-wa>Order on WhatsApp</button>
            <button class="btn ghost sm" type="button" data-copy>Copy text</button><button class="btn ghost sm" type="button" data-mail>Email</button></div>
          <p class="muted small">Opens WhatsApp so you can choose your rep. Nothing is saved.</p>
        </form>`;
      el.innerHTML = html + updated(j);
      const f = el.querySelector(".order"); if (!f) return;
      const input = wireSalon(el, "salonLow");
      const msg = () => {
        const picked = [...f.querySelectorAll(".lows li")].map((li, n) => ({ on: li.querySelector("[type=checkbox]").checked, q: li.querySelector(".qty").value.trim(), name: low[n].name })).filter(x => x.on);
        if (!picked.length) { h.toast("Tick at least one product."); return null; }
        if (!needSalon(h, input)) return null;
        return `Hi! ${salon} would like to order these OLAPLEX products while stock lasts:\n` +
          picked.map(x => `• ${x.name}${x.q ? " × " + x.q : ""}`).join("\n") + `\n\nThank you!`;
      };
      h.shareButtons(f, msg, "OLAPLEX order request");
    }
  };

  /* ---------- 10. Product Guide ---------- */
  const guide = {
    title: "Product Guide",
    async render(el, h) {
      const j = await h.json("data/guide.json"); if (!j || !j.pages || !j.pages.length) return h.failed(el);
      const norm = s => String(s).toLowerCase().replace(/n[°º]/g, "no").replace(/[^a-z0-9]/g, "");
      const n = j.pages.length;
      el.innerHTML = `
        <div class="gtools">
          <label class="field search" for="gq"><span class="eyebrow">Find a product</span>
            <input id="gq" type="search" placeholder='Try "No.7" or "mask"' autocomplete="off" enterkeyhint="search"></label>
          <div class="chips" role="list">${j.products.map((p, i) => `<button class="chip" type="button" role="listitem" data-p="${i}">${h.esc(p.name)}</button>`).join("")}</div>
          <p class="nomatch muted" hidden>No product matches. Try fewer letters.</p>
        </div>
        <div class="viewer">
          <div class="track" tabindex="0" aria-label="Sales Presenter pages, swipe to turn">${j.pages.map((p, i) => `
            <figure class="pg"><img src="${p.src}" width="${p.w}" height="${p.h}" alt="Sales Presenter page ${i + 1}" ${i < 2 ? "" : 'loading="lazy"'} decoding="async"></figure>`).join("")}
          </div>
          <div class="vbar"><button class="btn ghost sm" type="button" data-prev aria-label="Previous page">‹</button>
            <span class="eyebrow" aria-live="polite"><span data-at>1</span> / ${n}</span>
            <button class="btn ghost sm" type="button" data-next aria-label="Next page">›</button></div>
        </div>
        ${j.pdf ? `<p class="dl"><a class="btn" href="${j.pdf.url}" download>Download the full guide (PDF, ${j.pdf.mb} MB)</a></p>` : ""}
        ${updated(j)}`;
      const track = el.querySelector(".track"), at = el.querySelector("[data-at]");
      const go = (i, smooth) => { i = Math.max(0, Math.min(n - 1, i)); track.scrollTo({ left: i * track.clientWidth, behavior: smooth === false ? "auto" : "smooth" }); };
      const cur = () => Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
      track.addEventListener("scroll", () => { at.textContent = cur() + 1; }, { passive: true });
      el.querySelector("[data-prev]").onclick = () => go(cur() - 1);
      el.querySelector("[data-next]").onclick = () => go(cur() + 1);
      track.addEventListener("keydown", e => { if (e.key === "ArrowRight") go(cur() + 1); if (e.key === "ArrowLeft") go(cur() - 1); });
      el.querySelector(".chips").addEventListener("click", e => {
        const b = e.target.closest(".chip"); if (!b) return;
        const p = j.products[+b.dataset.p]; go(p.pages[0] - 1);
        el.querySelectorAll(".chip.on").forEach(c => c.classList.remove("on")); b.classList.add("on");
        el.querySelector(".viewer").scrollIntoView({ behavior: "smooth", block: "start" });
      });
      const q = el.querySelector("#gq"), chips = [...el.querySelectorAll(".chip")], none = el.querySelector(".nomatch");
      q.addEventListener("input", () => {
        const s = norm(q.value); let shown = 0;
        chips.forEach((c, i) => { const ok = !s || norm(j.products[i].name).includes(s); c.hidden = !ok; if (ok) shown++; });
        none.hidden = shown > 0;
      });
      q.addEventListener("keydown", e => { if (e.key === "Enter") { const c = chips.find(c => !c.hidden); if (c) { c.click(); q.blur(); } } });
      addEventListener("resize", () => go(cur(), false));
    }
  };

  /* ---------- 8. Bond Games (its own site, shown inside the dashboard) ---------- */
  const GAMES = "https://olaplexsa.github.io/bond-games/";
  const games = {
    title: "Bond Games", full: true,
    render(el, h) {
      el.innerHTML = `<iframe class="game" src="${GAMES}" title="Bond Games" allow="fullscreen; autoplay; clipboard-write" referrerpolicy="strict-origin-when-cross-origin"></iframe>
        <div class="gfail" hidden><h2>Bond Games opens in a new tab</h2><p class="muted">It couldn't load inside the dashboard on this phone.</p>
          <a class="btn" href="${GAMES}" target="_blank" rel="noopener">Open Bond Games</a></div>`;
      const f = el.querySelector("iframe"); let done = false;
      const fail = () => {
        if (done) return; done = true; f.remove(); el.querySelector(".gfail").hidden = false;
        const w = window.open(GAMES, "_blank", "noopener");   // may be blocked by the browser: the button above is the backup
        if (w) h.toast("Bond Games opened in a new tab.");
      };
      const same = new URL(GAMES).origin === location.origin;   // true on the live site (both on olaplexsa.github.io)
      f.addEventListener("load", () => {
        if (same) {
          try {   // same site, so we can check the game really loaded (a browser error page can't be read)
            const d = f.contentDocument; if (!d || !d.body || !d.body.children.length) return fail();
          } catch (e) { return fail(); }
        }
        done = true;
      });
      f.addEventListener("error", fail);
      setTimeout(() => { if (!done) fail(); }, 12000);
      if (!navigator.onLine) fail();
    }
  };

  /* ---------- 2. Event Dates ---------- */
  const events = {
    title: "Event Dates",
    async render(el, h) {
      const j = await h.json("data/events.json");
      const t = today();
      const list = ((j && j.events) || []).filter(e => { const d = parse(e.end) || parse(e.date); return d && d >= t; });
      if (!list.length) {
        el.innerHTML = `<section class="empty"><img src="icon-192.png" alt="" width="64" height="64">
            <h2>OLAPLEX events coming soon</h2><p class="muted">Launches, seminars and education days will be listed here.</p></section>
          <div class="card">${salonBox(h, "salonEv")}
            <div class="acts"><button class="btn" type="button" data-wa>Ask your rep to keep me posted</button>
              <button class="btn ghost sm" type="button" data-copy>Copy text</button></div>
            <p class="muted small">Opens WhatsApp so you can choose your rep. Nothing is saved.</p></div>${updated(j)}`;
        const input = wireSalon(el, "salonEv");
        h.shareButtons(el.querySelector(".card"), () => needSalon(h, input) ? `Hi! Please keep ${salon} posted on upcoming OLAPLEX events and education days. Thank you!` : null, "OLAPLEX events");
        return;
      }
      const when = e => { const a = parse(e.date), b = parse(e.end); return b && +b !== +a ? `${fmt(a)} to ${fmt(b)}` : fmt(a); };
      el.innerHTML = `<div class="card">${salonBox(h, "salonEv")}<p class="muted small">Type your salon name once, then tap "Ask about this event". Nothing is saved.</p></div>
        <ul class="cards evs">${list.map((e, i) => { const d = parse(e.date); return `<li class="card ev">
            <div class="day"><b>${d.getDate()}</b><span class="eyebrow">${MONTHS[d.getMonth()].slice(0, 3)}</span></div>
            <div class="grow"><b>${h.esc(e.title)}</b><p class="muted small">${h.esc(when(e))}${e.type ? " · " + h.esc(e.type) : ""}${e.venue ? " · " + h.esc(e.venue) : ""}</p>
              <button class="btn sm" type="button" data-ev="${i}">Ask about this event</button></div></li>`; }).join("")}</ul>${updated(j)}`;
      const input = wireSalon(el, "salonEv");
      el.querySelector(".evs").addEventListener("click", e => {
        const b = e.target.closest("[data-ev]"); if (!b) return;
        const ev = list[+b.dataset.ev];
        if (needSalon(h, input)) h.openWa(`Hi! ${salon} would like to know more about ${ev.title} on ${when(ev)}. Thank you!`);
      });
    }
  };

  return { "out-of-stocks": stock, "product-guide": guide, "bond-games": games, "event-dates": events };
})();
