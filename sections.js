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


  /* event registration (Event Dates + Marketing Plan): "Register now · Ticket R100 per person" and a short form that
     builds a WhatsApp to the rep. The salon's details live only in the open page. */
  const RANDS = v => "R" + Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const regLine = reg => reg ? `<p class="reg"><b>Register now</b> · ${reg.price > 0 ? `Ticket ${RANDS(reg.price)} per person` : "Free"}</p>` : "";
  function regForm(h, holder, ev, when) {
    let f = holder.querySelector(".regf");
    if (f) { f.hidden = !f.hidden; if (!f.hidden) f.querySelector("input").focus(); return; }
    const p = ev.reg.price || 0;
    f = document.createElement("div"); f.className = "regf";
    f.innerHTML = `<label class="field"><span class="eyebrow">Salon name</span><input class="rgS" type="text" autocomplete="off" maxlength="80" value="${h.esc(salon)}"></label>
      <div class="two"><label class="field"><span class="eyebrow">Number of people</span><input class="rgN" type="number" inputmode="numeric" min="1" max="50" value="1"></label>
        <label class="field"><span class="eyebrow">Contact person</span><input class="rgC" type="text" autocomplete="off" maxlength="60"></label></div>
      <label class="field"><span class="eyebrow">Contact number</span><input class="rgT" type="tel" inputmode="tel" autocomplete="off" maxlength="20"></label>
      <p class="rgTot small"></p>
      <div class="acts"><button class="btn" type="button" data-rgwa>Send registration on WhatsApp</button><button class="btn ghost sm" type="button" data-rgcopy>Copy text</button></div>
      <p class="muted small">Opens WhatsApp so you can choose your rep. Your rep confirms your booking. Nothing is saved.</p>`;
    holder.appendChild(f);
    const $ = s => f.querySelector(s), n = () => Math.max(0, Math.floor(+$(".rgN").value || 0));
    const tot = () => { $(".rgTot").innerHTML = p > 0 ? `<b>${n()} × ${RANDS(p)} = ${RANDS(n() * p)}</b>` : `<b>Free</b> · ${n()} ${n() === 1 ? "person" : "people"}`; };
    const msg = () => {
      const s = $(".rgS").value.trim(), c = $(".rgC").value.trim(), t = $(".rgT").value.trim();
      for (const [el, ok] of [[$(".rgS"), s], [$(".rgN"), n() > 0], [$(".rgC"), c], [$(".rgT"), /\d{9,}/.test(t.replace(/\D/g, ""))]]) el.classList.toggle("bad", !ok);
      if (!s || n() < 1 || !c || !/\d{9,}/.test(t.replace(/\D/g, ""))) { h.toast("Please fill in all four boxes (a full contact number)."); return null; }
      salon = s;
      return [`Hi! We'd like to register for ${ev.name || ev.title} (${when}).`, ``, `Salon: ${s}`, `Number of people: ${n()}`, `Contact person: ${c}`, `Contact number: ${t}`,
        p > 0 ? `Tickets: ${n()} × ${RANDS(p)} = ${RANDS(n() * p)}` : `Tickets: free`, ``, `Please confirm our booking${p > 0 ? " and how to pay" : ""}. Thank you!`].join("\n");
    };
    f.addEventListener("input", tot);
    $("[data-rgwa]").addEventListener("click", () => { const m = msg(); if (m) h.openWa(m); });
    $("[data-rgcopy]").addEventListener("click", () => { const m = msg(); if (m) h.copy(m); });
    tot(); $(".rgS").value ? $(".rgC").focus() : $(".rgS").focus();
  }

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
              ${regLine(e.reg)}<div class="acts" style="margin-top:8px">${e.reg ? `<button class="btn sm" type="button" data-reg="${i}">Register</button>` : ""}<button class="btn ${e.reg ? "ghost " : ""}sm" type="button" data-ev="${i}">Ask about this event</button></div></div></li>`; }).join("")}</ul>${updated(j)}`;
      const input = wireSalon(el, "salonEv");
      el.querySelector(".evs").addEventListener("click", e => {
        const r = e.target.closest("[data-reg]"); if (r) { const ev = list[+r.dataset.reg]; return regForm(h, r.closest(".grow"), ev, when(ev)); }
        const b = e.target.closest("[data-ev]"); if (!b) return;
        const ev = list[+b.dataset.ev];
        if (needSalon(h, input)) h.openWa(`Hi! ${salon} would like to know more about ${ev.title} on ${when(ev)}. Thank you!`);
      });
    }
  };

  /* ---------- 6. Order Form & Price List ---------- */
  const R = v => v == null ? "" : "R" + Number(v).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const cart = new Map();                      // code -> quantity; lives only while this page is open
  const who = { contact: "", account: "", how: "Delivery", note: "" };
  const GROUPS = { pro: "Professional", retail: "Retail", kits: "Kits and sets" };
  const order = {
    title: "Order Form & Price List",
    async render(el, h) {
      const [j, s] = await Promise.all([h.json("data/order.json"), h.json("data/stock.json")]);
      if (!j || !j.products || !j.products.length) return h.failed(el);
      const P = j.products, byCode = Object.fromEntries(P.map(p => [p.code, p]));
      const st = {}; ((s && s.items) || []).forEach(i => { if (i.status === "out" || i.status === "low") st[i.code] = i; });
      for (const c of [...cart.keys()]) if (!byCode[c] || (st[c] && st[c].status === "out")) cart.delete(c);   // price list changed since
      const full = p => p.name + (p.size ? " " + p.size : "");
      const anyNew = P.some(p => p.new);
      const filters = [["all", "All"], ["pro", "Professional"], ["retail", "Retail"], ["kits", "Kits and sets"]].concat(anyNew ? [["new", "New"]] : []);
      const norm = x => String(x).toLowerCase().replace(/n[°º]/g, "no").replace(/[^a-z0-9]/g, "");

      const card = p => {
        const o = st[p.code], out = o && o.status === "out", blocked = out || p.kitOnly || p.ptt_incl == null;
        const tags = [p.new ? `<span class="tag new">New</span>` : "", p.nfr ? `<span class="tag">NFR · not for resale</span>` : "",
          p.backbar ? `<span class="tag">Backbar</span>` : "", out ? `<span class="tag red">Out of stock</span>` : "",
          o && o.status === "low" ? `<span class="tag red">Running low, order now</span>` : "", p.kitOnly ? `<span class="tag red">Kit only</span>` : ""].join("");
        return `<li class="card prod${out ? " is-out" : ""}" data-code="${h.esc(p.code)}">
          <div class="row top">${pic(p.image, h.esc(full(p)), "pic sm")}
            <div class="grow"><b>${h.esc(p.name)}</b><p class="meta eyebrow muted">${p.size ? h.esc(p.size) + " · " : ""}${h.esc(p.code)}</p>${tags ? `<p class="tags">${tags}</p>` : ""}</div></div>
          ${out ? `<p class="exp">Expected: ${o.expected ? h.esc(o.expected) : "date to be confirmed"}${o.alt && o.alt.length ? ` · Try ${o.alt.map(a => h.esc(a.name)).join(" + ")}` : ""}</p>` : ""}
          <div class="row buy">
            <div class="grow price"><span class="small muted block">Your price incl. VAT</span><span class="yp">${p.ptt_incl == null ? "Price on request" : R(p.ptt_incl)}</span>
              <span class="small muted block">${p.ptt_excl == null ? "" : R(p.ptt_excl) + " excl. VAT"} · ${p.nfr ? "NFR" : "Recommended retail " + R(p.rsp_incl)}</span></div>
            <div class="step${blocked ? " off" : ""}" role="group" aria-label="Quantity of ${h.esc(full(p))}">
              <button type="button" data-d="-1" aria-label="One less">−</button><output aria-live="polite">${cart.get(p.code) || 0}</output><button type="button" data-d="1" aria-label="One more">+</button></div>
          </div>
          ${p.desc ? `<details><summary class="eyebrow">About this product</summary><p class="small">${h.esc(p.desc)}</p></details>` : ""}
        </li>`;
      };
      let listHtml = "", g = "", sub = "";
      P.forEach(p => {
        if (p.group !== g) { listHtml += `${g ? "</ul>" : ""}<h2 class="sec" data-g="${p.group}">${GROUPS[p.group] || h.esc(p.group)}</h2><ul class="cards">`; g = p.group; sub = ""; }
        if (p.sub !== sub && p.sub !== GROUPS[p.group]) { listHtml += `<li class="subh eyebrow muted" data-g="${p.group}">${h.esc(p.sub)}</li>`; sub = p.sub; }
        listHtml += card(p);
      });
      listHtml += "</ul>";

      el.innerHTML = `
        <p class="muted" style="margin:0 0 10px">Prices from the <b>${h.esc(j.month)}</b> price list. Build your order, then send it to your rep on WhatsApp.</p>
        ${j.pdf ? `<p style="margin:0 0 6px"><a class="btn ghost sm" href="${j.pdf.url}" download>Download price list (PDF${j.pdf.kb ? ", " + j.pdf.kb + " KB" : ""})</a></p>` : ""}
        <div class="gtools">
          <label class="field search" for="oq"><span class="eyebrow">Find a product</span>
            <input id="oq" type="search" placeholder='Try "No.7", "mask" or a code' autocomplete="off" enterkeyhint="search"></label>
          <div class="chips" role="radiogroup" aria-label="Show">${filters.map(([k, t], i) => `<button class="chip${i ? "" : " on"}" type="button" role="radio" aria-checked="${!i}" data-f="${k}">${t}</button>`).join("")}</div>
        </div>
        <div class="plist">${listHtml}</div>
        <p class="nomatch muted" hidden>No product matches. Try fewer letters.</p>
        <section class="card order-box" id="yourOrder" aria-labelledby="yoH">
          <h2 id="yoH">Your order</h2>
          <div class="lines"></div>
          <div class="warn" hidden></div>
          <div class="tot"></div>
          ${salonBox(h, "salonOrd")}
          <label class="field" for="accOrd"><span class="eyebrow">Account number (optional)</span><input id="accOrd" type="text" maxlength="30" autocomplete="off" value="${h.esc(who.account)}"></label>
          <label class="field" for="conOrd"><span class="eyebrow">Contact name</span><input id="conOrd" type="text" maxlength="60" autocomplete="name" value="${h.esc(who.contact)}"></label>
          <fieldset class="field how"><legend class="eyebrow">Delivery or collection</legend>
            <div class="seg">${["Delivery", "Collection"].map(x => `<label><input type="radio" name="how" value="${x}"${who.how === x ? " checked" : ""}><span>${x}</span></label>`).join("")}</div></fieldset>
          <label class="field" for="noteOrd"><span class="eyebrow">Note (address, date needed, anything else)</span><textarea id="noteOrd" rows="3" maxlength="400">${h.esc(who.note)}</textarea></label>
          <div class="acts"><button class="btn" type="button" data-wa>Send order request</button>
            <button class="btn ghost sm" type="button" data-copy>Copy order</button><button class="btn ghost sm" type="button" data-mail>Email order</button></div>
          <p class="muted small">Opens WhatsApp so you can choose your rep. Your order is not saved anywhere: it clears when you close this page.</p>
        </section>
        <div class="obar" hidden><span><b data-n></b><small data-t></small></span><a class="btn sm" href="#yourOrder" data-go>Review</a></div>
        ${updated(j)}`;

      const box = el.querySelector(".order-box"), bar = el.querySelector(".obar");
      const lines = () => P.filter(p => cart.get(p.code) > 0).map(p => ({ p, q: cart.get(p.code) }));
      const no0Problem = () => { const l = lines(); return l.some(x => x.p.no0) && !l.some(x => x.p.no3plus); };
      const plus3 = P.find(p => p.no3plus && !(st[p.code] && st[p.code].status === "out"));
      function refresh() {
        const l = lines(), n = l.reduce((a, x) => a + x.q, 0);
        const ex = l.reduce((a, x) => a + x.q * x.p.ptt_excl, 0), inc = l.reduce((a, x) => a + x.q * x.p.ptt_incl, 0);
        box.querySelector(".lines").innerHTML = l.length
          ? `<ul class="olines">${l.map(x => `<li><span class="grow">${h.esc(full(x.p))} <span class="muted">× ${x.q}</span></span><b>${R(x.q * x.p.ptt_incl)}</b></li>`).join("")}</ul>`
          : `<p class="muted">Nothing added yet. Tap + next to a product.</p>`;
        box.querySelector(".tot").innerHTML = l.length ? `<dl class="tots"><dt>Total excl. VAT</dt><dd>${R(ex)}</dd><dt>VAT (${j.vat}%)</dt><dd>${R(inc - ex)}</dd><dt><b>Total incl. VAT</b></dt><dd><b>${R(inc)}</b></dd></dl>` : "";
        const w = box.querySelector(".warn");
        if (no0Problem()) {
          w.hidden = false;
          w.innerHTML = `<p><b>No.0 works with No.3 Plus.</b> No.0 can't be bought without No.3 Plus Complete Repair Treatment. Add it to your order?</p>${plus3 ? `<button class="btn sm" type="button" data-add3>Add No.3 Plus</button>` : ""}`;
        } else { w.hidden = true; w.innerHTML = ""; }
        bar.hidden = !n;
        bar.querySelector("[data-n]").textContent = `${n} item${n === 1 ? "" : "s"}`;
        bar.querySelector("[data-t]").textContent = ` · ${R(inc)}`;
      }
      const setQty = (code, q) => {
        q = Math.max(0, Math.min(999, q)); if (q) cart.set(code, q); else cart.delete(code);
        const o = el.querySelector(`.prod[data-code="${CSS.escape(code)}"] output`); if (o) o.textContent = q;
        refresh();
      };
      el.querySelector(".plist").addEventListener("click", e => {
        const b = e.target.closest(".step button"); if (!b) return;
        const code = b.closest(".prod").dataset.code, p = byCode[code], d = +b.dataset.d, o = st[code];
        if (d > 0) {
          if (o && o.status === "out") return h.toast(`${full(p)} is out of stock${o.expected ? " (expected " + o.expected + ")" : ""}.${o.alt && o.alt.length ? " Try " + o.alt.map(a => a.name).join(" + ") + "." : ""}`);
          if (p.kitOnly) return h.toast("No.1 and No.2 are only sold as a kit. Add the Salon Intro Kit or Travelling Stylist Kit instead.");
          if (p.ptt_incl == null) return h.toast("This product has no price yet. Ask your rep.");
        }
        const was = cart.get(code) || 0; setQty(code, was + d);
        if (d > 0 && !was && p.no0 && no0Problem()) h.toast("No.0 is sold with No.3 Plus. Add No.3 Plus too: see Your order.");
      });
      box.addEventListener("click", e => { if (e.target.closest("[data-add3]") && plus3) { setQty(plus3.code, (cart.get(plus3.code) || 0) + 1); h.toast("No.3 Plus added."); } });
      bar.querySelector("[data-go]").addEventListener("click", e => { e.preventDefault(); box.scrollIntoView({ behavior: "smooth", block: "start" }); });

      // search + filter
      const q = el.querySelector("#oq"), chips = [...el.querySelectorAll(".chips .chip")], none = el.querySelector(".nomatch");
      let f = "all";
      function filter() {
        const t = norm(q.value); let shown = 0; const seen = {};
        el.querySelectorAll(".prod").forEach(li => {
          const p = byCode[li.dataset.code];
          const ok = (f === "all" || (f === "new" ? p.new : p.group === f)) && (!t || norm(full(p) + " " + p.code).includes(t));
          li.hidden = !ok; if (ok) { shown++; seen[p.group] = 1; seen[p.group + "|" + p.sub] = 1; }
        });
        el.querySelectorAll(".plist h2").forEach(x => { x.hidden = !seen[x.dataset.g]; x.nextElementSibling.hidden = !seen[x.dataset.g]; });
        el.querySelectorAll(".subh").forEach(x => { let n = x.nextElementSibling, any = false; while (n && n.classList.contains("prod")) { if (!n.hidden) any = true; n = n.nextElementSibling; } x.hidden = !any; });
        none.hidden = shown > 0;
      }
      q.addEventListener("input", filter);
      q.addEventListener("keydown", e => { if (e.key === "Enter") q.blur(); });
      el.querySelector(".chips").addEventListener("click", e => {
        const b = e.target.closest(".chip"); if (!b) return; f = b.dataset.f;
        chips.forEach(c => { c.classList.toggle("on", c === b); c.setAttribute("aria-checked", c === b); }); filter();
      });

      // salon details: kept in this page only
      const sIn = wireSalon(el, "salonOrd");
      const bind = (id, k) => { const i = el.querySelector("#" + id); i.addEventListener("input", () => { who[k] = i.value.trim(); }); return i; };
      const accIn = bind("accOrd", "account"), conIn = bind("conOrd", "contact"), noteIn = bind("noteOrd", "note");
      box.querySelectorAll("[name=how]").forEach(r => r.addEventListener("change", () => { who.how = r.value; }));
      const msg = () => {
        const l = lines();
        if (!l.length) { h.toast("Add at least one product first."); return null; }
        if (!needSalon(h, sIn)) return null;
        who.contact = conIn.value.trim();
        if (!who.contact) { conIn.focus(); conIn.classList.add("bad"); setTimeout(() => conIn.classList.remove("bad"), 1600); h.toast("Type a contact name."); return null; }
        who.account = accIn.value.trim(); who.note = noteIn.value.trim();
        const ex = l.reduce((a, x) => a + x.q * x.p.ptt_excl, 0), inc = l.reduce((a, x) => a + x.q * x.p.ptt_incl, 0);
        return [`OLAPLEX ORDER REQUEST`, `Salon: ${salon}`, ...(who.account ? [`Account no.: ${who.account}`] : []), `Contact: ${who.contact}`,
          `${who.how}${who.note ? ": " + who.note : ""}`, ``,
          ...l.map(x => `${x.p.code} · ${full(x.p)} × ${x.q} = ${R(x.q * x.p.ptt_incl)}`), ``,
          `Total excl. VAT: ${R(ex)}`, `VAT (${j.vat}%): ${R(inc - ex)}`, `Total incl. VAT: ${R(inc)}`, ``,
          `Prices from the ${j.month} price list (line values incl. VAT).`, `Order request: pending confirmation by Twincare.`].join("\n");
      };
      h.shareButtons(box, msg, "OLAPLEX order request");
      refresh();
    }
  };

  /* ---------- 7. Point of Sale ---------- */
  const pos = {
    title: "Point of Sale",
    async render(el, h) {
      const j = await h.json("data/pos.json");
      const items = (j && j.items) || [];
      if (!items.length) {
        el.innerHTML = `<section class="empty"><img src="icon-192.png" alt="" width="64" height="64">
            <h2>POS coming soon</h2><p class="muted">Shelf talkers, posters and displays for your salon will be listed here.</p></section>
          <div class="card">${salonBox(h, "salonPos")}
            <div class="acts"><button class="btn" type="button" data-wa>Ask my rep about POS</button>
              <button class="btn ghost sm" type="button" data-copy>Copy text</button></div>
            <p class="muted small">Opens WhatsApp so you can choose your rep. Nothing is saved.</p></div>${updated(j)}`;
        const input = wireSalon(el, "salonPos");
        h.shareButtons(el.querySelector(".card"), () => needSalon(h, input) ? `Hi! ${salon} would like to know which OLAPLEX point of sale material is available. Thank you!` : null, "OLAPLEX POS");
        return;
      }
      el.innerHTML = `<p class="muted" style="margin:0 0 12px">Tick what you'd like, add your salon name and send the request to your rep.</p>
        <form class="pos" novalidate><ul class="cards">${items.map((p, n) => `<li class="card">
            <label class="row top" for="po${n}"><input type="checkbox" id="po${n}">
              ${p.image ? `<img class="pic" src="${p.image}" alt="" loading="lazy" decoding="async">` : ""}
              <span class="grow"><b>${h.esc(p.name)}</b>${p.desc ? `<span class="small block">${h.esc(p.desc)}</span>` : ""}
                ${[p.size, p.use, p.max ? "Max " + p.max + " per salon" : ""].filter(Boolean).length ? `<span class="meta eyebrow muted block">${[p.size, p.use, p.max ? "Max " + p.max + " per salon" : ""].filter(Boolean).map(h.esc).join(" · ")}</span>` : ""}
                ${p.rule ? `<span class="exp block">${h.esc(p.rule)}</span>` : ""}</span></label></li>`).join("")}</ul>
          <div class="card" style="margin-top:10px">${salonBox(h, "salonPos")}
            <label class="field" for="posNote"><span class="eyebrow">Note (optional)</span><textarea id="posNote" rows="2" maxlength="300"></textarea></label>
            <div class="acts"><button class="btn" type="button" data-wa>Request POS</button>
              <button class="btn ghost sm" type="button" data-copy>Copy text</button><button class="btn ghost sm" type="button" data-mail>Email</button></div>
            <p class="muted small">Opens WhatsApp so you can choose your rep. Nothing is saved.</p></div></form>${updated(j)}`;
      const f = el.querySelector(".pos"), input = wireSalon(el, "salonPos");
      h.shareButtons(f, () => {
        const picked = items.filter((p, n) => f.querySelector("#po" + n).checked);
        if (!picked.length) { h.toast("Tick at least one item."); return null; }
        if (!needSalon(h, input)) return null;
        const note = f.querySelector("#posNote").value.trim();
        return `Hi! ${salon} would like to request this OLAPLEX point of sale material:\n` + picked.map(p => `• ${p.name}${p.rule ? " (" + p.rule + ")" : ""}`).join("\n") +
          (note ? `\n\nNote: ${note}` : "") + `\n\nThank you!`;
      }, "OLAPLEX POS request");
    }
  };

  /* ---------- 1. Flex With OLAPLEX: book a Flex Day (from "FLEX WITH OLAPLEX.pdf") ---------- */
  const GOALS = [
    ["Chemistry Workshop (Professional)", "The science of bond building, and how to use OLAPLEX in every colour and lightening service."],
    ["Retail Education", "How to recommend take-home OLAPLEX so every client leaves with the right products."],
    ["Reactivation", "Re-energise your team and bring OLAPLEX back into your daily services."],
    ["New Launch", "Get your team ready to talk about and sell the newest OLAPLEX products."],
    ["Brand Love", "The OLAPLEX story and science, so your team loves the brand and shares it."],
    ["Up Sell, Sell Out", "Turn every service into an add-on treatment and a take-home sale."]
  ];
  const GIVES = ["10 free samples (while stocks last)", "A personalised social media / WhatsApp invite for your clients", "Treatment and product to use on the day", "An OLAPLEX representative to assist on the day"];
  const COMMIT = ["Our shelves will be fully stocked", "We have the full range backbar", "Clients will be booked at least 2 weeks in advance to fill the seats"];
  const flexState = { goals: new Set(), contact: "", cell: "", d1: "", d2: "", time: "", notes: "", ok: [false, false, false] };
  const flex = {
    title: "Flex With OLAPLEX",
    render(el, h) {
      const S = flexState;
      const tmr = today(); tmr.setDate(tmr.getDate() + 1);
      const min = `${tmr.getFullYear()}-${String(tmr.getMonth() + 1).padStart(2, "0")}-${String(tmr.getDate()).padStart(2, "0")}`;
      const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
      const nice = s => { const d = parse(s); return d ? `${DAYS[d.getDay()]} ${fmt(d)}` : ""; };
      el.innerHTML = `
        <p class="lead2">Book an OLAPLEX educator for a treatment day in your salon. Choose what you want to achieve, pick two dates, and send the request to your rep or OLAPLEX educator on WhatsApp.</p>
        <form class="flex" novalidate>
        <section class="card step-c"><p class="eyebrow red">Step 1</p><h2>What do you want to achieve?</h2><p class="muted small">Choose one or more.</p>
          <ul class="goals">${GOALS.map(([t, d], i) => `<li><label class="row top" for="fg${i}"><input type="checkbox" id="fg${i}" value="${i}"${S.goals.has(i) ? " checked" : ""}>
            <span><b>${h.esc(t)}</b><span class="small muted block">${h.esc(d)}</span></span></label></li>`).join("")}</ul></section>

        <section class="card step-c"><p class="eyebrow red">Step 2</p><h2>Salon details</h2>
          ${salonBox(h, "salonFlex")}
          <label class="field" for="fContact"><span class="eyebrow">Contact person</span><input id="fContact" type="text" maxlength="60" autocomplete="name" value="${h.esc(S.contact)}"></label>
          <label class="field" for="fCell"><span class="eyebrow">Contact cell number (optional)</span><input id="fCell" type="tel" maxlength="20" autocomplete="tel" inputmode="tel" value="${h.esc(S.cell)}"></label>
          <div class="two">
            <label class="field" for="fD1"><span class="eyebrow">Preferred date</span><input id="fD1" type="date" min="${min}" value="${h.esc(S.d1)}"></label>
            <label class="field" for="fD2"><span class="eyebrow">Second choice</span><input id="fD2" type="date" min="${min}" value="${h.esc(S.d2)}"></label>
          </div>
          <label class="field" for="fTime"><span class="eyebrow">Preferred start time</span><input id="fTime" type="time" step="900" min="06:00" max="20:00" value="${h.esc(S.time)}"></label>
          <p class="muted small">These are requested dates. Your rep or OLAPLEX educator will confirm from the educator's diary.</p></section>

        <section class="card step-c"><p class="eyebrow red">Step 3</p><h2>Notes before the treatment day</h2>
          <label class="field" for="fNotes"><span class="eyebrow">Optional</span><textarea id="fNotes" rows="3" maxlength="500" placeholder="e.g. number of stylists, services you'd like to focus on">${h.esc(S.notes)}</textarea></label></section>

        <section class="card step-c dark"><p class="eyebrow">Step 4</p><h2>What OLAPLEX gives you</h2>
          <ul class="ticks">${GIVES.map(g => `<li>${h.esc(g)}</li>`).join("")}</ul></section>

        <section class="card step-c"><p class="eyebrow red">Step 5</p><h2>Your salon commitment</h2>
          <p class="why">Education sells best when the product is on the shelf on the day.</p>
          <p class="muted small">Tick all three to book. The educator comes in to help you sell, so your shelf needs to be ready.</p>
          <ul class="goals commits">${COMMIT.map((c, i) => `<li><label class="row" for="fc${i}"><input type="checkbox" id="fc${i}"${S.ok[i] ? " checked" : ""}><b>${h.esc(c)}</b></label></li>`).join("")}</ul>
          <p class="small">Need to stock up first? <a href="#order-form">Open the Order Form &amp; Price List</a>.</p></section>

        <section class="card step-c"><p class="eyebrow red">Step 6</p><h2>Send your booking request</h2>
          <p class="gate small" aria-live="polite"></p>
          <div class="acts"><button class="btn" type="button" data-wa>Send booking request</button>
            <button class="btn ghost sm" type="button" data-copy>Copy</button><button class="btn ghost sm" type="button" data-mail>Email</button></div>
          <p class="muted small">Opens WhatsApp so you can choose your rep or educator. Nothing is saved: your request clears when you close this page.</p></section>
        </form>`;
      const f = el.querySelector(".flex"), $ = id => el.querySelector("#" + id);
      const sIn = wireSalon(el, "salonFlex");
      const btns = [...f.querySelectorAll("[data-wa],[data-copy],[data-mail]")], gate = f.querySelector(".gate");
      const allOk = () => S.ok.every(Boolean);
      const sync = () => {
        btns.forEach(b => { b.disabled = !allOk(); });
        const left = S.ok.filter(x => !x).length;
        gate.textContent = left ? `Tick all three commitments in step 5 to send (${left} still to tick).` : "All set. Your request is ready to send.";
        gate.classList.toggle("ok", !left);
      };
      f.addEventListener("change", e => {
        const t = e.target;
        if (/^fg\d$/.test(t.id)) { t.checked ? S.goals.add(+t.value) : S.goals.delete(+t.value); }
        if (/^fc\d$/.test(t.id)) { S.ok[+t.id.slice(2)] = t.checked; sync(); }
      });
      [["fContact", "contact"], ["fCell", "cell"], ["fD1", "d1"], ["fD2", "d2"], ["fTime", "time"], ["fNotes", "notes"]].forEach(([id, k]) => {
        const i = $(id); i.addEventListener("input", () => { S[k] = i.value.trim(); }); i.addEventListener("change", () => { S[k] = i.value.trim(); });
      });
      const bad = (i, msg) => { i.focus(); i.classList.add("bad"); setTimeout(() => i.classList.remove("bad"), 1600); h.toast(msg); return null; };
      const msg = () => {
        if (!allOk()) { h.toast("Tick all three salon commitments first."); return null; }
        if (!S.goals.size) { f.querySelector("#fg0").focus(); h.toast("Choose at least one thing to achieve (step 1)."); return null; }
        if (!needSalon(h, sIn)) return null;
        if (!S.contact) return bad($("fContact"), "Type a contact person.");
        for (const [k, id] of [["d1", "fD1"], ["d2", "fD2"]]) {
          if (k === "d1" && !S[k]) return bad($(id), "Choose a preferred date.");
          if (S[k] && S[k] < min) return bad($(id), "Choose a date from tomorrow onwards.");
        }
        return [`OLAPLEX FLEX DAY BOOKING REQUEST`, `Salon: ${salon}`, `Contact: ${S.contact}${S.cell ? " (" + S.cell + ")" : ""}`,
          `Preferred date: ${nice(S.d1)}`, ...(S.d2 ? [`Second choice: ${nice(S.d2)}`] : []), ...(S.time ? [`Preferred start time: ${S.time}`] : []), ``,
          `What we want to achieve:`, ...[...S.goals].sort().map(i => `• ${GOALS[i][0]}`),
          ...(S.notes ? [``, `Notes before the treatment day: ${S.notes}`] : []), ``,
          `Our salon commitment:`, ...COMMIT.map(c => `✓ ${c}`), ``,
          `Please confirm the date from the educator's diary. Thank you!`].join("\n");
      };
      h.shareButtons(f, msg, "OLAPLEX Flex Day booking request");
      sync();
    }
  };

  /* ---------- 4. OLAPLEX Consultation ----------
     Stylist + client at the basin: one question per screen, then the in-salon treatment and a home regimen.
     Rules come from Consultation Rules.xlsx (data/consult.json); stock swaps from data/stock.json.
     Nothing is stored or sent anywhere: answers and the client's name live in this page only. */
  const STEPS = [["pre", "Pre-shower"], ["in", "In-shower"], ["post", "Post-shower"]];
  const consult = {
    title: "OLAPLEX Consultation",
    async render(el, h) {
      const [C, s] = await Promise.all([h.json("data/consult.json"), h.json("data/stock.json")]);
      if (!C || !C.questions || !C.questions.length) return h.failed(el);
      const P = C.products || {}, Q = C.questions;
      const st = {}; ((s && s.items) || []).forEach(i => { if (i.status === "out") st[i.code] = i; });
      const picked = Q.map(() => new Set());   // a fresh consultation every time the tile opens
      let qi = 0, first = "";
      const lc = x => String(x).toLowerCase();
      const maxOf = q => q.choose === "one" ? 1 : /^max(\d+)$/.test(q.choose) ? +RegExp.$1 : 99;

      function recommend() {
        const S = new Set(); picked.forEach(set => set.forEach(a => S.add(lc(a))));
        const hit = r => (r.when.some(w => lc(w) === "always" || S.has(lc(w)))) && (!r.also.length || r.also.some(a => S.has(lc(a))));
        // in-salon: lowest Order that matches and isn't out of stock
        const salonRule = C.salon.map((r, i) => ({ r, i })).filter(x => hit(x.r) && !st[x.r.code]).sort((a, b) => a.r.order - b.r.order || a.i - b.i)[0];
        // home: highest weights, one per group, at most 5 rows (a pair is one row) and 6 bottles; out of stock -> the alternative
        const rows = C.home.map((r, i) => ({ r, i })).filter(x => hit(x.r)).sort((a, b) => b.r.w - a.r.w || a.i - b.i);
        const groups = new Set(), chosen = [], have = new Set();
        for (const { r } of rows) {
          if (chosen.length >= 5) break;
          if (r.group && groups.has(lc(r.group))) continue;
          const items = [];
          let ok = true;
          for (const c of r.items) {
            if (!st[c]) { items.push({ code: c }); continue; }
            const alt = (st[c].alt || []).map(a => a.code).filter(a => P[a] && !st[a]);
            if (!alt.length) { ok = false; break; }
            alt.forEach(a => items.push({ code: a, insteadOf: c }));
          }
          if (!ok) continue;
          const fresh = items.filter(x => !have.has(x.code)); if (!fresh.length || have.size + fresh.length > 6) continue;
          fresh.forEach(x => have.add(x.code)); chosen.push(fresh);
          if (r.group) groups.add(lc(r.group));
        }
        // SA rule: No.0 is only ever recommended with No.3 Plus
        const flat = chosen.flat(), name = c => (P[c] && P[c].name) || "";
        const no0 = flat.find(x => /^No\.0 /.test(name(x.code))), no3 = flat.find(x => /No\.3 Plus/i.test(name(x.code)));
        let list = flat;
        if (no0 && !no3) {
          const add = Object.keys(P).find(c => /No\.3 Plus/i.test(name(c)) && !st[c]);
          if (add) list = list.concat([{ code: add }]); else list = list.filter(x => x !== no0);
        }
        const prod = x => { const p = P[x.code] || {}, was = x.insteadOf ? P[x.insteadOf] || {} : {};
          return { code: x.code, name: p.name || x.code, image: p.image, step: p.step || was.step || "post", how: p.how || was.how || "", o: p.o != null ? p.o : (was.o != null ? was.o + 0.5 : 99), insteadOf: x.insteadOf ? was.name : "" }; };
        const order = { pre: 0, in: 1, post: 2 };
        const home = list.map(prod).sort((a, b) => order[a.step] - order[b.step] || a.o - b.o);
        return { salon: salonRule ? salonRule.r : null, home };
      }

      function drawQ() {
        const q = Q[qi], set = picked[qi], max = maxOf(q);
        const hint = q.choose === "one" ? "Choose one." : max < 99 ? `Choose up to ${max}.` : "Choose all that apply.";
        el.innerHTML = `<div class="cq">
          <div class="qbar" aria-hidden="true"><i style="width:${Math.round(qi / Q.length * 100)}%"></i></div>
          <p class="eyebrow muted">Question ${qi + 1} of ${Q.length}</p>
          <h2 class="qh">${h.esc(q.q)}</h2><p class="muted" style="margin:0 0 12px">${hint}</p>
          <div class="qopts" role="group" aria-label="${h.esc(q.q)}">${q.answers.map(a => `<button type="button" class="qopt${set.has(a) ? " on" : ""}" aria-pressed="${set.has(a)}" data-a="${h.esc(a)}">${h.esc(a)}</button>`).join("")}</div>
          <div class="qnav">${qi ? `<button class="btn ghost" type="button" data-back>Back</button>` : `<span></span>`}
            <button class="btn" type="button" data-next ${set.size ? "" : "disabled"}>${qi === Q.length - 1 ? "See results" : "Next"}</button></div>
          ${qi === 0 ? `<p class="muted small">Nothing is saved: the answers clear when you leave this page.</p>` : ""}</div>`;
        el.querySelector(".qopts").addEventListener("click", e => {
          const b = e.target.closest(".qopt"); if (!b) return;
          const a = b.dataset.a;
          if (q.choose === "one") { set.clear(); set.add(a); drawQ(); setTimeout(next, 220); return; }
          if (set.has(a)) set.delete(a);
          else {
            if (lc(a) === "none") set.clear(); else q.answers.forEach(x => { if (lc(x) === "none") set.delete(x); });
            if (set.size >= max) { h.toast(`Choose up to ${max}. Tap one to remove it first.`); return; }
            set.add(a);
          }
          drawQ();
        });
        const bk = el.querySelector("[data-back]"); if (bk) bk.onclick = () => { qi--; drawQ(); };
        el.querySelector("[data-next]").onclick = next;
        window.scrollTo(0, 0);
      }
      function next() { if (!picked[qi].size) return; if (qi < Q.length - 1) { qi++; drawQ(); } else drawResults(); }

      function drawResults() {
        const R = recommend();
        const sec = k => R.home.filter(p => p.step === k);
        el.innerHTML = `<div class="card"><p class="eyebrow red" style="margin:0 0 6px">Results</p>
            <label class="field" for="cName"><span class="eyebrow">Client first name (optional)</span><input id="cName" type="text" maxlength="40" autocomplete="off" value="${h.esc(first)}"></label>
            <p class="muted small" style="margin:6px 0 0">${Q.map((q, i) => `<b>${h.esc(q.q)}:</b> ${h.esc([...picked[i]].join(", "))}`).join(" · ")}</p></div>
          ${R.salon ? `<div class="card step-c dark"><p class="eyebrow">In-salon treatment</p>
            <div class="row top">${pic(P[R.salon.code] && P[R.salon.code].image, "", "pic sm")}<div class="grow"><h2 style="margin:0 0 4px;font-size:1.25rem;line-height:1.25">${h.esc(R.salon.show)}</h2><p style="margin:0">${h.esc(R.salon.why)}</p></div></div></div>` : ""}
          <div class="card step-c"><p class="eyebrow">Home regimen</p><h2>In order of use</h2>
            ${STEPS.filter(([k]) => sec(k).length).map(([k, label]) => `<p class="eyebrow muted rstep">${label}</p>
              <ul class="cards">${sec(k).map(p => `<li class="row top cprod">${pic(p.image, h.esc(p.name), "pic sm")}<div class="grow"><b>${h.esc(p.name)}</b>${p.insteadOf ? `<p class="small muted" style="margin:2px 0 0">Instead of ${h.esc(p.insteadOf)} (out of stock)</p>` : ""}<p class="small" style="margin:4px 0 0">${h.esc(p.how)}</p></div></li>`).join("")}</ul>`).join("")}</div>
          <div class="card step-c">${salonBox(h, "salonCon")}
            <div class="acts"><button class="btn" type="button" data-wa>Send to client</button><button class="btn ghost sm" type="button" data-copy>Copy for the salon</button></div>
            <p class="muted small">Send to client opens WhatsApp so you can pick the client. Copy for the salon is a short note of what to recommend and keep in stock.</p>
            <div class="qnav"><button class="btn ghost sm" type="button" data-edit>Change answers</button><button class="btn ghost sm" type="button" data-new>New consultation</button></div></div>`;
        const nIn = el.querySelector("#cName"); nIn.addEventListener("input", () => { first = nIn.value.trim(); });
        const sIn = wireSalon(el, "salonCon");
        const stepText = k => sec(k).map(p => `• ${p.name}: ${p.how}`).join("\n");
        const clientMsg = () => {
          if (!needSalon(h, sIn)) return null;
          const n = nIn.value.trim();
          return [`Hi${n ? " " + n : ""}! Thank you for visiting ${salon} today. ✨`, ``, `Here is your personal OLAPLEX hair plan, made from today's consultation.`,
            ...(R.salon ? [``, `RECOMMENDED IN-SALON TREATMENT`, `${R.salon.show}: ${R.salon.why}`] : []),
            ``, `YOUR HOME ROUTINE`,
            ...STEPS.filter(([k]) => sec(k).length).flatMap(([k, label]) => [``, label.toUpperCase(), stepText(k)]),
            ``, `Use it regularly and your hair will thank you. Any questions, just message us.`, ``, `Warm regards,`, `The ${salon} team`].join("\n");
        };
        const salonMsg = () => {
          const n = nIn.value.trim();
          return [`OLAPLEX CONSULTATION${n ? ": " + n : ""}`, ...Q.map((q, i) => `${q.q}: ${[...picked[i]].join(", ")}`), ``,
            `In-salon: ${R.salon ? R.salon.show : "none"}`, `Recommend for home:`, ...R.home.map(p => `• ${p.name} (${STEPS.find(x => x[0] === p.step)[1].toLowerCase()})`), ``,
            `Make sure these are on the shelf and on the backbar.`].join("\n");
        };
        el.querySelector("[data-wa]").onclick = () => { const t = clientMsg(); if (t) h.openWa(t); };
        el.querySelector("[data-copy]").onclick = () => h.copy(salonMsg());
        el.querySelector("[data-edit]").onclick = () => { qi = 0; drawQ(); };
        el.querySelector("[data-new]").onclick = () => { picked.forEach(x => x.clear()); first = ""; qi = 0; drawQ(); };
        window.scrollTo(0, 0);
      }
      drawQ();
    }
  };

  /* ---------- 11. Profitability Guide ----------
     A live calculator. PRIVACY: nothing typed here is stored or sent. No storage, no cookies, no requests after the
     two data files load; the numbers live only in the inputs on this page and vanish when it closes or reloads. */
  const RR = v => (v < 0 ? "−R" : "R") + Math.round(Math.abs(v)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const R2 = v => (v < 0 ? "−" : "") + R(Math.abs(v));
  const num = s => { const n = parseFloat(String(s || "").replace(/[R\s]/gi, "").replace(",", ".")); return isFinite(n) && n >= 0 ? n : null; };
  const profit = {
    title: "Profitability Guide",
    async render(el, h) {
      const j = await h.json("data/profit.json");
      if (!j || !(j.services || []).length) return h.failed(el);
      const S = j.services, P = j.retail || [];
      const byCode = Object.fromEntries(P.map(p => [p.code, p]));
      const inp = (cls, ph, label) => `<label class="field pf"><span class="eyebrow">${label}</span><input class="${cls}" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" placeholder="${ph}"></label>`;
      const pct = v => `${Math.round(v * 100)}%`;
      const PER = { day: "day", week: "week", month: "month" };
      const meter = (cost, price) => {
        const c = price > 0 ? Math.min(100, cost / price * 100) : 100;
        return `<div class="meter" aria-hidden="true"><i class="m-cost" style="width:${c}%"></i><i class="m-prof" style="width:${100 - c}%"></i></div>
          <p class="mlab small"><span><b class="dot g"></b>Product cost</span><span><b class="dot r"></b>Your profit</span></p>`;
      };
      el.innerHTML = `<p class="privacy"><b>Your numbers stay on your phone. Nothing is saved or sent.</b> Everything clears when you close or refresh this page. Nothing is shared unless you tap WhatsApp yourself.</p>
        <div class="card"><p class="eyebrow" style="margin:0 0 8px">I count what I sell per</p>
          <div class="seg" role="radiogroup"><label><input type="radio" name="pfPer" value="day"><span>Day</span></label><label><input type="radio" name="pfPer" value="week" checked><span>Week</span></label><label><input type="radio" name="pfPer" value="month"><span>Month</span></label></div>
          <div class="pfDays" hidden>${inp("pDays", "24", "Days open a month")}</div>
          <p class="muted small" style="margin:8px 0 0">Costs are OLAPLEX trade prices (PTT) from the ${h.esc(j.month || "current")} price list, incl. VAT, as in the OLAPLEX Profitability Guide.</p></div>
        <h2 class="sec">Salon services</h2>
        <div class="card"><label class="field" for="pfSvc"><span class="eyebrow">Add a service</span>
          <select id="pfSvc"><option value="">Choose a service…</option>${S.map((s, i) => `<option value="${i}">${h.esc(s.name)}</option>`).join("")}</select></label>
          <p class="muted small" style="margin:6px 0 0">Add as many as you offer. You can add the same service twice, e.g. short and long hair at different prices.</p></div>
        <ul class="cards slist" style="margin-top:10px"></ul>
        <h2 class="sec">Retail</h2>
        <div class="card"><label class="field" for="pfAdd"><span class="eyebrow">Add a product you sell</span>
          <select id="pfAdd"><option value="">Choose a product…</option>${P.map(p => `<option value="${h.esc(p.code)}">${h.esc(p.name)}</option>`).join("")}</select></label>
          <p class="muted small" style="margin:6px 0 0">Leave the price blank if you sell at the recommended retail price (RSP).</p></div>
        <ul class="cards rlist" style="margin-top:10px"></ul>
        <div class="card dark tot"></div>
        <div class="card pfShare" style="margin-top:10px"><label class="field" for="pfSalon"><span class="eyebrow">Your salon name (optional)</span>
            <input id="pfSalon" type="text" autocomplete="off" maxlength="80" value="${h.esc(salon)}"></label>
          <div class="acts"><button class="btn" type="button" data-wa>Send results on WhatsApp</button><button class="btn ghost sm" type="button" data-copy>Copy text</button></div>
          <p class="muted small">Opens WhatsApp with your results so you can choose who to send them to (your rep, or anyone). Nothing is sent until you tap Send in WhatsApp.</p></div>
        <button class="obar pbar" type="button" aria-live="polite"><span>Your OLAPLEX profit</span><b class="pbv">R0 / month</b></button>
        <p class="muted small">Suggested prices follow the OLAPLEX Profitability Guide (April 2026). Your own prices and costs (rent, staff, time) will change the real picture.</p>`;
      const perOf = () => el.querySelector('input[name="pfPer"]:checked').value;
      const days = () => { const d = num(el.querySelector(".pDays").value); return d && d <= 31 ? d : 24; };
      const monthly = n => perOf() === "day" ? n * days() : perOf() === "week" ? n * 52 / 12 : n;
      const sl = el.querySelector(".slist"), rl = el.querySelector(".rlist");
      let rows = { svc: [], ret: [], svcM: 0, retM: 0 };   // last results, for the WhatsApp text only (page memory)

      function calc() {
        let svc = 0, ret = 0; const sv = [], rt = [];
        el.querySelector(".pfDays").hidden = perOf() !== "day";
        el.querySelectorAll(".perw").forEach(x => { x.textContent = PER[perOf()]; });
        sl.querySelectorAll("li").forEach(li => {
          const s = S[+li.dataset.i], app = s.cost / s.apps, sug = app * s.markup / 100;
          const own = num(li.querySelector(".pPrice").value), price = own != null ? own : sug, cnt = num(li.querySelector(".pCount").value) || 0;
          const pr = price - app, m = price > 0 ? pr / price : 0, mon = pr * monthly(cnt);
          svc += mon; sv.push({ name: s.name, price, cnt, pr, m, mon });
          li.querySelector(".out").innerHTML = `${meter(app, price)}
            <dl class="tots"><dt>Cost per application</dt><dd>${R2(app)}</dd><dt>Profit per service</dt><dd class="${pr < 0 ? "neg" : ""}">${R2(pr)}</dd>
              <dt>Margin</dt><dd class="${pr < 0 ? "neg" : ""}">${pct(m)}</dd><dt><b>Profit per month</b></dt><dd><b>${RR(mon)}</b></dd><dt>Profit per year</dt><dd>${RR(mon * 12)}</dd></dl>
            <p class="small muted" style="margin:0">Per kit at this price: revenue ${RR(price * s.apps)}, profit ${RR(pr * s.apps)}.${own == null ? " Using the suggested price." : ""}</p>`;
        });
        rl.querySelectorAll("li").forEach(li => {
          const p = byCode[li.dataset.code], own = num(li.querySelector(".pPrice").value), price = own != null ? own : p.rsp, u = num(li.querySelector(".pCount").value) || 0;
          const pr = price - p.ptt, m = price > 0 ? pr / price : 0, mon = pr * monthly(u);
          ret += mon; rt.push({ name: p.name, price, cnt: u, pr, m, mon });
          li.querySelector(".out").innerHTML = `${meter(p.ptt, price)}<dl class="tots"><dt>Profit per unit</dt><dd class="${pr < 0 ? "neg" : ""}">${R2(pr)}</dd><dt>Margin</dt><dd class="${pr < 0 ? "neg" : ""}">${pct(m)}</dd><dt><b>Profit per month</b></dt><dd><b>${RR(mon)}</b></dd></dl>`;
        });
        rows = { svc: sv, ret: rt, svcM: svc, retM: ret };
        const all = svc + ret, mx = Math.max(Math.abs(svc), Math.abs(ret), 1);
        el.querySelector(".tot").innerHTML = `<p class="eyebrow" style="margin:0">Your OLAPLEX profit</p>
          <p class="big">${RR(all)} <span>per month</span></p><p class="big2">${RR(all * 12)} <span>per year</span></p>
          <div class="tbar"><span>Services</span><i style="width:${Math.max(0, svc) / mx * 100}%"></i><b>${RR(svc)}</b></div>
          <div class="tbar"><span>Retail</span><i style="width:${Math.max(0, ret) / mx * 100}%"></i><b>${RR(ret)}</b></div>`;
        el.querySelector(".pbv").textContent = `${RR(all)} / month`;
      }
      const removeBtn = name => `<button class="btn ghost sm" type="button" data-rm aria-label="Remove ${h.esc(name)}">Remove</button>`;
      function addService(i) {
        const s = S[+i]; if (!s) return;
        const app = s.cost / s.apps, sug = app * s.markup / 100;
        const li = document.createElement("li"); li.className = "card pfc"; li.dataset.i = i;
        li.innerHTML = `<div class="row top">${pic(s.image, "", "pic sm")}<div class="grow"><b>${h.esc(s.name)}</b>
            <p class="small muted" style="margin:2px 0 0">${h.esc(s.product)}: ${R(s.cost)} · ${s.apps} applications${s.appsNote && s.appsNote !== String(s.apps) ? ` (guide: ${h.esc(s.appsNote)})` : ""}</p>${s.note ? `<p class="small" style="margin:4px 0 0">${h.esc(s.note)}</p>` : ""}</div>${removeBtn(s.name)}</div>
          <p class="sug">Suggested salon price <b>${RR(sug)}</b> <span class="small muted">mark-up ${s.markup}% (${s.markup / 100}× cost, ${pct(1 - 100 / s.markup)} margin)</span></p>
          <div class="two">${inp("pPrice", RR(sug).replace("R", "R "), "Your service price")}${inp("pCount", "0", `Services per <span class="perw">${PER[perOf()]}</span>`)}</div>
          <div class="out"></div>`;
        sl.appendChild(li); calc(); li.querySelector(".pPrice").focus();
      }
      function addRetail(code) {
        const p = byCode[code]; if (!p || rl.querySelector(`[data-code="${code}"]`)) return;
        const li = document.createElement("li"); li.className = "card pfc"; li.dataset.code = code;
        li.innerHTML = `<div class="row top">${pic(p.image, "", "pic sm")}<div class="grow"><b>${h.esc(p.name)}</b>
            <p class="small muted" style="margin:2px 0 0">Cost ${R(p.ptt)} · RSP ${R(p.rsp)}</p>${p.note ? `<p class="small" style="margin:2px 0 0">${h.esc(p.note)}</p>` : ""}</div>${removeBtn(p.name)}</div>
          <div class="two">${inp("pCount", "0", `Units sold per <span class="perw">${PER[perOf()]}</span>`)}${inp("pPrice", RR(p.rsp).replace("R", "R "), "Your price (optional)")}</div><div class="out"></div>`;
        rl.appendChild(li); calc(); li.querySelector(".pCount").focus();
      }
      // the WhatsApp / copy text: built only when the salon taps a button, from what is on screen
      function resultText() {
        const sv = rows.svc.filter(r => r.cnt > 0), rt = rows.ret.filter(r => r.cnt > 0);
        if (!sv.length && !rt.length) { h.toast("Add a service or product and type how many first."); return null; }
        const per = PER[perOf()], name = el.querySelector("#pfSalon").value.trim();
        const line = (r, unit) => `• ${r.name}: ${r.cnt} a ${per} at ${RR(r.price)} = ${RR(r.pr)} profit ${unit} (${pct(r.m)} margin), ${RR(r.mon)} a month`;
        return [`MY OLAPLEX PROFIT${name ? ": " + name : ""}`, ``,
          ...(sv.length ? [`SALON SERVICES`, ...sv.map(r => line(r, "a service")), `Services: ${RR(rows.svcM)} a month`, ``] : []),
          ...(rt.length ? [`RETAIL`, ...rt.map(r => line(r, "a unit")), `Retail: ${RR(rows.retM)} a month`, ``] : []),
          `TOTAL OLAPLEX PROFIT: ${RR(rows.svcM + rows.retM)} a month, ${RR((rows.svcM + rows.retM) * 12)} a year`,
          ...(per === "day" ? [`(Based on ${days()} days open a month.)`] : []), ``,
          `Worked out with the OLAPLEX Profitability Guide. Costs: OLAPLEX trade prices from the ${j.month || "current"} price list, incl. VAT.`].join("\n");
      }
      h.shareButtons(el.querySelector(".pfShare"), resultText, "My OLAPLEX profit");
      el.querySelector("#pfSalon").addEventListener("input", e => { salon = e.target.value.trim(); });
      el.addEventListener("input", calc);
      el.addEventListener("change", e => {
        if (e.target.id === "pfAdd") { addRetail(e.target.value); e.target.value = ""; }
        else if (e.target.id === "pfSvc") { addService(e.target.value); e.target.value = ""; }
        else calc();
      });
      el.addEventListener("click", e => { if (e.target.closest(".pbar")) { el.querySelector(".tot").scrollIntoView({ behavior: "smooth", block: "center" }); return; } const b = e.target.closest("[data-rm]"); if (b) { b.closest("li").remove(); calc(); } });
      calc();
    }
  };

  /* ---------- 3. New Account Launch Plan ----------
     Ticks are remembered ONLY on the salon's own phone (localStorage "ola_launch_done", step ids only; Michelle 2026-12-15).
     Nothing is sent to us unless the salon taps WhatsApp. Image downloads: the phone packs a product's pictures into one
     .zip at the moment of the tap (no zip files are ever published). */
  const LKEY = "ola_launch_done";
  const crcT = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = crcT[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function makeZip(files) {   // files: [{name, data: Uint8Array}] -> Blob (stored, no compression: JPGs don't shrink anyway)
    const enc = new TextEncoder(), parts = [], cen = []; let off = 0;
    const d = new Date(), dt = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)), dd = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate());
    for (const f of files) {
      const nm = enc.encode(f.name), crc = crc32(f.data), sz = f.data.length;
      const lh = new DataView(new ArrayBuffer(30));
      [[0, 0x04034b50, 4], [4, 20, 2], [6, 0, 2], [8, 0, 2], [10, dt, 2], [12, dd, 2], [14, crc, 4], [18, sz, 4], [22, sz, 4], [26, nm.length, 2], [28, 0, 2]].forEach(([o, v, n]) => n === 4 ? lh.setUint32(o, v, true) : lh.setUint16(o, v, true));
      const ch = new DataView(new ArrayBuffer(46));
      [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0, 2], [10, 0, 2], [12, dt, 2], [14, dd, 2], [16, crc, 4], [20, sz, 4], [24, sz, 4], [28, nm.length, 2], [30, 0, 2], [32, 0, 2], [34, 0, 2], [36, 0, 2], [38, 0, 4], [42, off, 4]].forEach(([o, v, n]) => n === 4 ? ch.setUint32(o, v, true) : ch.setUint16(o, v, true));
      parts.push(lh, nm, f.data); cen.push(ch, nm); off += 30 + nm.length + sz;
    }
    const cenSize = cen.reduce((s, x) => s + x.byteLength, 0), end = new DataView(new ArrayBuffer(22));
    [[0, 0x06054b50, 4], [4, 0, 2], [6, 0, 2], [8, files.length, 2], [10, files.length, 2], [12, cenSize, 4], [16, off, 4], [20, 0, 2]].forEach(([o, v, n]) => n === 4 ? end.setUint32(o, v, true) : end.setUint16(o, v, true));
    return new Blob([...parts, ...cen, end], { type: "application/zip" });
  }
  const fileBase = s => s.replace(/[^\w.+-]+/g, "-").replace(/^-+|-+$/g, "");
  const saveBlob = (blob, name) => { const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); };

  const launch = {
    title: "New Account Launch Plan",
    async render(el, h) {
      const j = await h.json("data/launch.json");
      if (!j) return h.failed(el);
      let done; try { done = new Set(JSON.parse(localStorage.getItem(LKEY) || "[]")); } catch (e) { done = new Set(); }
      const saveTicks = () => { try { done.size ? localStorage.setItem(LKEY, JSON.stringify([...done])) : localStorage.removeItem(LKEY); } catch (e) { } };
      const link = (hash, label, ghost) => `<a class="btn${ghost ? " ghost" : ""} sm" href="#${hash}">${label}</a>`;
      const pdf = (d, label, ghost) => d ? `<a class="btn${ghost ? " ghost" : ""} sm" href="${h.esc(d.url)}" download>${label} (PDF, ${d.mb} MB)</a>` : "";
      const handles = (j.handles || []).map(x => x.handle).join(" ");
      const postText = () => `${(j.post || "We are now an OLAPLEX salon!").trim()}\n\n${handles ? handles + " " : ""}#OLAPLEX #OLAPLEXSA`;
      const STEPS = [
        { id: "account", t: "Open your account", why: "Twincare needs your signed credit application before your first order can be delivered.",
          act: pdf(j.credit, "Download the credit form") || `<p class="small muted">Ask your rep for the Twincare credit application form.</p>` },
        { id: "order", t: "Place your first order", why: "Stock your shelves and backbar so you can sell and treat from day one.",
          act: link("order-form", "Open the Order Form") + pdf(j.box, "What's in the New Account Box", true) },
        { id: "education", t: "Book your education", why: "Your team learns the services and how to recommend home care, and an OLAPLEX educator helps you sell on the day.",
          q: "Have you booked your education?", act: link("flex", "Book with Flex With OLAPLEX") },
        { id: "images", t: "Get your e-commerce images", why: "Sell OLAPLEX on your website and social pages with official, current-packaging pictures.",
          act: (j.images || []).length ? `<button class="btn sm" type="button" data-imgs aria-expanded="false">Show the product images</button>` : `<p class="small muted">Images coming soon. Ask your rep.</p>` },
        { id: "pos", t: "Request your Point of Sale", why: "Shelf talkers, displays and posters tell clients you are an OLAPLEX salon before you say a word.", act: link("pos", "Request Point of Sale") },
        { id: "shelf", t: "Set up your shelf", why: "A full, well-placed shelf sells the range for you.",
          act: (j.tips || []).length ? `<ol class="tips">${j.tips.map(x => `<li><b>${h.esc(x.tip)}</b>${x.detail ? `<span>${h.esc(x.detail)}</span>` : ""}</li>`).join("")}</ol>` : `<p class="small muted">Ask your rep for a shelf set-up guide.</p>` },
        { id: "price", t: "Price your services", why: "Price OLAPLEX treatments so every service earns you a healthy profit.", act: link("profitability", "Open the Profitability Guide") },
        { id: "consult", t: "Start consulting", why: "A quick consultation finds the right treatment and home regimen for every client.", act: link("consultation", "Start a consultation") },
        { id: "social", t: "Tell your clients", why: "Announce that you now offer OLAPLEX so clients book and ask for it.",
          act: `<label class="field"><span class="eyebrow">Your post (edit it if you like)</span><textarea rows="5" class="post" autocomplete="off">${h.esc(postText())}</textarea></label>
            <p class="small muted" style="margin:0 0 10px">${handles ? `Tag OLAPLEX SA: <b>${h.esc(handles)}</b>` : "Tag OLAPLEX SA in your post."}</p>
            <div class="acts" style="margin-top:0"><button class="btn sm" type="button" data-post-copy>Copy post</button>${navigator.share ? `<button class="btn ghost sm" type="button" data-post-share>Share</button>` : ""}</div>` },
        { id: "learn", t: "Keep learning", why: "Keep your team's bond-building knowledge sharp.",
          act: `${link("bond-lab", "Open the Bond Lab")}${link("bond-games", "Play Bond Games", true)}` }
      ];
      el.innerHTML = `<div class="card lprog"><p class="eyebrow" style="margin:0">Your launch progress</p><p class="lcount"></p>
          <div class="meter" aria-hidden="true"><i class="m-prof lbar"></i></div>
          <p class="muted small" style="margin:8px 0 0">Tick each step as you finish it. Your ticks are kept on this phone only; nothing is sent to us.</p></div>
        <ol class="cards lsteps">${STEPS.map((s, i) => `<li class="card lstep" data-id="${s.id}">
            <div class="row top"><span class="lnum">${i + 1}</span><div class="grow"><b class="lt">${h.esc(s.t)}</b><p class="small muted" style="margin:2px 0 0">${h.esc(s.why)}</p></div></div>
            ${s.q ? `<p class="small" style="margin:10px 0 0"><b>${h.esc(s.q)}</b></p>` : ""}
            <div class="lact">${s.act}</div>
            ${s.id === "images" ? `<div class="imgs" hidden></div>` : ""}
            <label class="ltick"><input type="checkbox" ${done.has(s.id) ? "checked" : ""}><span>${s.q ? "Yes, booked" : "Done"}</span></label></li>`).join("")}</ol>
        <div class="card lshare" style="margin-top:12px"><h2 style="margin:0 0 4px;font-size:1.125rem">Send my progress to my rep</h2>
          <label class="field" for="lpSalon"><span class="eyebrow">Your salon name</span><input id="lpSalon" type="text" autocomplete="off" maxlength="80" value="${h.esc(salon)}"></label>
          <div class="acts"><button class="btn" type="button" data-wa>Send on WhatsApp</button><button class="btn ghost sm" type="button" data-copy>Copy text</button></div>
          <p class="muted small">Opens WhatsApp so you can choose your rep (or anyone).</p>
          <button class="linkbtn small" type="button" data-clear>Clear my ticks</button></div>`;

      function paint() {
        const n = STEPS.filter(s => done.has(s.id)).length;
        el.querySelector(".lcount").innerHTML = `<b>${n} of ${STEPS.length}</b> done${n === STEPS.length ? ". Well done, you're launched!" : ""}`;
        el.querySelector(".lbar").style.width = `${n / STEPS.length * 100}%`;
        el.querySelectorAll(".lstep").forEach(li => li.classList.toggle("done", done.has(li.dataset.id)));
      }
      el.querySelector("#lpSalon").addEventListener("input", e => { salon = e.target.value.trim(); });
      h.shareButtons(el.querySelector(".lshare"), () => {
        const name = el.querySelector("#lpSalon").value.trim(), ok = STEPS.filter(s => done.has(s.id)), todo = STEPS.filter(s => !done.has(s.id));
        return [`Hi! Here is ${name ? name + "'s" : "our"} OLAPLEX launch progress: ${ok.length} of ${STEPS.length} steps done.`, ``,
          ...(ok.length ? [`DONE`, ...ok.map(s => `✓ ${s.t}`), ``] : []),
          ...(todo.length ? [`STILL TO DO`, ...todo.map(s => `○ ${s.t}`), ``] : []),
          todo.length ? `Please help us with the next step. Thank you!` : `We're fully launched. Thank you!`].join("\n");
      }, "OLAPLEX launch progress");

      // ---- e-commerce images
      let imgsBuilt = false;
      function buildImgs(box) {
        box.innerHTML = `<p class="small muted" style="margin:12px 0 8px">Current packaging, sized for websites (up to 1600 px). Tap <b>Download all</b> for one product's pictures in one file, or tap a picture to save just that one. On mobile data, download one product at a time.</p>
          <ul class="cards">${j.images.map((p, i) => `<li class="card ip" data-i="${i}"><div class="row"><div class="grow"><b>${h.esc(p.name)}</b>
              <p class="small muted" style="margin:2px 0 0">${p.files.length} picture${p.files.length > 1 ? "s" : ""} · ${p.mb} MB${p.mb > 8 ? " · large, use Wi-Fi" : ""}${p.note ? ` · ${h.esc(p.note)}` : ""}</p></div>
              <button class="btn sm" type="button" data-all>Download all</button></div>
            <div class="istrip">${p.files.map((f, k) => `<a href="${h.esc(f.u)}" download="${fileBase("OLAPLEX " + p.name)}-${k + 1}.${f.u.split(".").pop()}" aria-label="${h.esc(p.name)} picture ${k + 1}"><img src="${h.esc(f.t)}" alt="" loading="lazy" width="72" height="72"></a>`).join("")}</div></li>`).join("")}</ul>`;
      }
      async function downloadAll(btn, p) {
        const label = btn.textContent; btn.disabled = true;
        try {
          const out = [];
          for (let k = 0; k < p.files.length; k++) {
            btn.textContent = `Getting ${k + 1} of ${p.files.length}…`;
            const r = await fetch(p.files[k].u); if (!r.ok) throw new Error(r.status);
            out.push({ name: `${fileBase("OLAPLEX " + p.name)}-${k + 1}.${p.files[k].u.split(".").pop()}`, data: new Uint8Array(await r.arrayBuffer()) });
          }
          saveBlob(makeZip(out), `${fileBase("OLAPLEX " + p.name)}-images.zip`);
          h.toast("Saved. Open your Downloads (or Files) to find it.");
        } catch (e) { h.toast("Couldn't download right now. Check your signal and try again."); }
        btn.textContent = label; btn.disabled = false;
      }

      el.addEventListener("change", e => {
        const cb = e.target.closest(".ltick input"); if (!cb) return;
        const id = cb.closest(".lstep").dataset.id; cb.checked ? done.add(id) : done.delete(id); saveTicks(); paint();
      });
      el.addEventListener("click", e => {
        const t = e.target;
        if (t.closest("[data-soon]")) return h.toast("Bond Lab is coming soon.");
        if (t.closest("[data-imgs]")) {
          const b = t.closest("[data-imgs]"), box = el.querySelector(".imgs"), open = box.hidden;
          if (open && !imgsBuilt) { buildImgs(box); imgsBuilt = true; }
          box.hidden = !open; b.setAttribute("aria-expanded", open); b.textContent = open ? "Hide the product images" : "Show the product images"; return;
        }
        if (t.closest("[data-all]")) { const li = t.closest(".ip"); return downloadAll(t.closest("[data-all]"), j.images[+li.dataset.i]); }
        if (t.closest("[data-post-copy]")) return h.copy(el.querySelector(".post").value);
        if (t.closest("[data-post-share]")) { navigator.share({ text: el.querySelector(".post").value }).catch(() => { }); return; }
        if (t.closest("[data-clear]")) { done.clear(); saveTicks(); el.querySelectorAll(".ltick input").forEach(c => { c.checked = false; }); paint(); h.toast("Ticks cleared."); }
      });
      paint();
    }
  };

  /* ---------- 12. Quarterly Marketing Plan ----------
     marketing.json (built at publish): this quarter and the next (Mar-May, Jun-Aug, Sep-Nov, Dec-Feb), only rows the team marks for salons,
     salon dates only (never retailer dates or exclusivity). Stock watch = live stock.json, this quarter only. */
  const MON3 = MONTHS.map(m => m.slice(0, 3));
  const range = (a, b) => {
    const s = parse(a), e = parse(b); if (!s) return "";
    if (!e || +e === +s) return `${s.getDate()} ${MON3[s.getMonth()]} ${s.getFullYear()}`;
    if (s.getFullYear() !== e.getFullYear()) return `${s.getDate()} ${MON3[s.getMonth()]} ${s.getFullYear()} – ${e.getDate()} ${MON3[e.getMonth()]} ${e.getFullYear()}`;
    if (s.getMonth() !== e.getMonth()) return `${s.getDate()} ${MON3[s.getMonth()]} – ${e.getDate()} ${MON3[e.getMonth()]} ${e.getFullYear()}`;
    return `${s.getDate()}–${e.getDate()} ${MON3[e.getMonth()]} ${e.getFullYear()}`;
  };
  const marketing = {
    title: "Quarterly Marketing Plan",
    async render(el, h) {
      const [j, st] = await Promise.all([h.json("data/marketing.json"), h.json("data/stock.json")]);
      if (!j) return h.failed(el);
      const now = today();
      const Q = (j.quarters || []).filter(q => parse(q.end) >= now);           // a quarter that has ended drops off by itself
      const live = (j.items || []).filter(x => (parse(x.end) || parse(x.start)) >= now);
      const stock = ((st && st.items) || []).filter(x => x.status === "out" || x.status === "low");
      const SEC = [["launch", "Launches"], ["promo", "Promotions"], ["event", "Events"]];
      const ask = x => {
        const who = salon ? ` (${salon})` : "";
        if (x.status === "out") return `Hi${who}, ${x.name} is out of stock. When will it be back, and what can I use instead?`;
        if (x.status === "low") return `Hi${who}, I see ${x.name} is running low. Please help me order before it runs out.`;
        if (x.type === "event") return `Hi${who}, please tell me more about ${x.name} (${range(x.start, x.end)}) and how to attend.`;
        return `Hi${who}, please tell me more about the ${x.name} ${x.type === "launch" ? "launch" : "promotion"} and how to take part.`;
      };
      const card = (x, i, what) => `<li class="card mk"><div class="row top">${pic(x.image, "", "pic sm")}<div class="grow">
          <p class="eyebrow red" style="margin:0">${h.esc(what)}</p><b>${h.esc(x.name)}</b>
          ${x.desc ? `<p class="small" style="margin:2px 0 0">${h.esc(x.desc)}</p>` : ""}
          ${x.products && x.products.length ? `<p class="small muted" style="margin:2px 0 0">${h.esc(x.products.join(" · "))}</p>` : ""}</div></div>
        ${regLine(x.reg)}<div class="acts" style="margin-top:10px">${x.reg ? `<button class="btn sm" type="button" data-reg="${i}">Register</button>` : ""}<button class="btn ghost sm" type="button" data-ask="${i}">Ask my rep</button></div></li>`;
      if (!Q.length) { el.innerHTML = `<div class="card"><p>The new marketing plan is on its way.</p></div>`; return; }
      el.innerHTML = `${updated(j)}<div class="seg" role="radiogroup" aria-label="Quarter">${Q.map((q, i) => `<label><input type="radio" name="mkQ" value="${i}" ${i ? "" : "checked"}><span>${h.esc(q.label)}</span></label>`).join("")}</div>
        <div class="mkBody"></div>`;
      let asks = [];
      function show(qi) {
        const q = Q[qi], qs = parse(q.start), qe = parse(q.end);
        const inQ = live.filter(x => { const s = parse(x.start), e = parse(x.end) || s; return s <= qe && e >= qs; });
        const sw = qi === 0 ? stock : [];
        asks = [];
        const add = x => { asks.push(x); return asks.length - 1; };
        let html = "";
        for (const [k, title] of SEC) {
          const list = inQ.filter(x => x.type === k); if (!list.length) continue;
          html += `<h2 class="sec">${title}</h2><ul class="cards">${list.map(x => card(x, add(x), range(x.start, x.end))).join("")}</ul>`;
        }
        if (sw.length) html += `<h2 class="sec">Stock watch</h2><ul class="cards">${sw.map(x => card({ ...x, desc: x.status === "out" ? (x.expected ? `Expected back in ${x.expected}.` : "Return date to be confirmed.") : "Running low: order now." }, add(x), x.status === "out" ? "Out of stock" : "Low stock")).join("")}</ul>`;
        if (!html) html = `<div class="card" style="margin-top:12px"><p style="margin:0">Nothing planned for ${h.esc(q.label)} yet. Your rep will share news as it comes.</p></div>`;
        if (q.pdf) html += `<div class="acts" style="margin-top:16px"><a class="btn sm" href="${h.esc(q.pdf.url)}" download>Download ${h.esc(q.label)} (PDF, ${q.pdf.kb} KB)</a></div>`;
        el.querySelector(".mkBody").innerHTML = html;
      }
      el.addEventListener("change", e => { if (e.target.name === "mkQ") show(+e.target.value); });
      el.addEventListener("click", e => {
        const r = e.target.closest("[data-reg]"); if (r) { const x = asks[+r.dataset.reg]; return regForm(h, r.closest(".mk"), x, range(x.start, x.end)); }
        const b = e.target.closest("[data-ask]"); if (b) h.openWa(ask(asks[+b.dataset.ask]));
      });
      show(0);
    }
  };


  /* ---------- 5. Bond Lab (8A: experiments) ----------
     lab.json (built at publish from Bond Lab.xlsx): one experiment per row; "type" picks the interactive set-up below.
     Progress is kept on this phone only (localStorage ola_lab_done, experiment ids). Nothing is sent. */
  const LAB_KEY = "ola_lab_done";
  const labDone = () => { try { return new Set(JSON.parse(localStorage.getItem(LAB_KEY) || "[]")); } catch (e) { return new Set(); } };
  const labSave = s => { try { localStorage.setItem(LAB_KEY, JSON.stringify([...s])); } catch (e) { } };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const rnd = (seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647)(7);
  const gaugeHtml = (id, title, lo, hi) => `<div class="lg" id="${id}"><svg viewBox="0 0 120 68" aria-hidden="true">
      <path d="M10 62A50 50 0 0 1 110 62" class="garc"/><path d="M10 62A50 50 0 0 1 110 62" class="gfill" pathLength="100" stroke-dasharray="0 100"/>
      ${[0, 1, 2, 3, 4].map(i => { const a = Math.PI * (1 - i / 4); return `<line x1="${60 + 41 * Math.cos(a)}" y1="${62 - 41 * Math.sin(a)}" x2="${60 + 46 * Math.cos(a)}" y2="${62 - 46 * Math.sin(a)}" class="gtick"/>`; }).join("")}
      <line x1="60" y1="62" x2="60" y2="22" class="gneedle"/><circle cx="60" cy="62" r="4.5"/></svg>
      <b class="gval">–</b><span class="eyebrow">${title}</span><span class="gends"><i>${lo}</i><i>${hi}</i></span></div>`;
  function setGauge(root, id, f, txt) {
    const g = root.querySelector("#" + id); if (!g) return; f = Math.max(0, Math.min(1, f));
    g.querySelector(".gneedle").style.transform = `rotate(${-90 + 180 * f}deg)`;
    g.querySelector(".gfill").setAttribute("stroke-dasharray", `${(f * 100).toFixed(1)} 100`);
    if (txt != null) g.querySelector(".gval").textContent = txt;
  }
  function countUp(el, to, fmtN, ms = 1100) {
    return new Promise(res => { const t0 = performance.now(); const f = t => { const k = Math.min(1, (t - t0) / ms), v = to * (1 - Math.pow(1 - k, 3)); el.textContent = fmtN(Math.round(v)); k < 1 ? requestAnimationFrame(f) : res(); }; requestAnimationFrame(f); });
  }
  // a strand as a path: amp = frizz, wave = defined S-waves
  function strandD(x, y0, y1, amp, wave, seed) {
    let d = `M${x} ${y0}`; const n = 14; let r = seed;
    for (let i = 1; i <= n; i++) { r = (r * 9301 + 49297) % 233280; const y = y0 + (y1 - y0) * i / n, j = (r / 233280 - .5) * 2 * amp, w = wave ? Math.sin(i / n * Math.PI * 3 + seed) * wave : 0; d += ` L${(x + j + w).toFixed(1)} ${y.toFixed(1)}`; }
    return d;
  }
  const status = (st, txt) => { const s = st.querySelector(".lstat"); if (s) s.innerHTML = txt; };
  const btn = (id, label, ghost) => `<button class="btn sm${ghost ? " ghost" : ""}" type="button" id="${id}">${label}</button>`;

  const LAB = {
    /* 1. Strength rig: break bonds, pull test snaps, apply the product, pull test holds */
    strength(st, ex, done) {
      const N = 8;
      st.innerHTML = `<svg viewBox="0 0 320 200" class="lsvg" aria-label="Strand in a pull tester with a magnifier on its bonds">
          <rect x="22" y="8" width="56" height="16" rx="3" class="eq"/><line x1="50" y1="0" x2="50" y2="8" class="eqline"/>
          <g id="sTop"><path id="sStrand" d="M50 24 L50 176" class="strand"/></g>
          <path id="sSnap" d="M50 96 L46 104 L54 108 L50 114" class="snap" opacity="0"/>
          <g id="sBot"><rect x="22" y="176" width="56" height="16" rx="3" class="eq"/></g>
          <line x1="58" y1="100" x2="134" y2="100" class="eqline dash"/>
          <circle cx="216" cy="100" r="82" class="lens"/>
          <line x1="186" y1="34" x2="186" y2="166" class="chain"/><line x1="246" y1="34" x2="246" y2="166" class="chain"/>
          ${Array.from({ length: N }, (_, i) => { const y = 44 + i * 16; return `<g class="rung" data-i="${i}"><line x1="186" y1="${y}" x2="214" y2="${y}"/><line x1="218" y1="${y}" x2="246" y2="${y}"/><circle cx="212" cy="${y}" r="2.6"/><circle cx="220" cy="${y}" r="2.6"/></g>`; }).join("")}
          <text x="216" y="190" class="lbl">S–S bonds in the cortex</text>
          <g id="sDrops"></g></svg>
        <div class="lmeters">${gaugeHtml("gS", "Strand strength", "weaker", "stronger")}</div>
        <p class="lstat">Step 1: damage the strand. Tap each one.</p>
        <div class="lctl" id="sCtl">${btn("sL", "Lighten")}${btn("sH", "Heat style")}${btn("sB", "Brush")}</div>`;
      const rungs = [...st.querySelectorAll(".rung")], ctl = st.querySelector("#sCtl");
      const broken = new Set(), sets = { sL: [0, 3, 6], sH: [1, 4, 7], sB: [2, 5] }, names = { sL: ["Lightening", "chemical"], sH: ["Heat styling", "heat"], sB: ["Brushing", "mechanical"] };
      const intact = () => (N - broken.size) / N;
      setGauge(st, "gS", .62, "Healthy");
      const after = { used: 0 };
      ctl.addEventListener("click", async e => {
        const b = e.target.closest("button"); if (!b || b.disabled) return;
        if (sets[b.id]) {
          b.disabled = true; sets[b.id].forEach(i => { broken.add(i); rungs[i].classList.add("broken"); });
          setGauge(st, "gS", intact() * .62, "Damaged"); after.used++;
          status(st, `${names[b.id][0]} broke ${sets[b.id].length} bonds: ${names[b.id][1]} damage.`);
          if (after.used === 3) { await sleep(500); status(st, "Step 2: pull test. How does the damaged strand hold up?"); ctl.innerHTML = btn("sP", "Pull test"); }
        } else if (b.id === "sP") {
          b.disabled = true; st.querySelector("#sBot").style.transform = "translateY(8px)"; await sleep(500);
          st.querySelector("#sStrand").classList.add("broken"); st.querySelector("#sSnap").setAttribute("opacity", "1");
          setGauge(st, "gS", .12, "Snapped"); status(st, "Snapped. Broken disulfide bonds mean breakage.");
          await sleep(700); ctl.innerHTML = btn("sA", `Apply ${h_esc(shortP(ex.product))}`); status(st, `Step 3: treat it with ${h_esc(shortP(ex.product))}.`);
        } else if (b.id === "sA") {
          b.disabled = true; st.querySelector("#sBot").style.transform = ""; st.querySelector("#sSnap").setAttribute("opacity", "0");
          const drops = st.querySelector("#sDrops");
          for (let k = 0; k < 4; k++) { drops.insertAdjacentHTML("beforeend", `<circle cx="${196 + k * 13}" cy="20" r="4" class="drop" style="animation-delay:${k * .12}s"/>`); }
          await sleep(700);
          for (const i of [...broken].sort((a, c) => a - c)) { rungs[i].classList.remove("broken"); rungs[i].classList.add("relink"); await sleep(170); }
          broken.clear(); st.querySelector("#sStrand").classList.remove("broken");
          setGauge(st, "gS", .62, "Repaired"); status(st, "The bonds relink. Step 4: pull test again.");
          ctl.innerHTML = btn("sP2", "Pull test again");
        } else if (b.id === "sP2") {
          b.disabled = true; st.querySelector("#sBot").style.transform = "translateY(8px)"; await sleep(600);
          setGauge(st, "gS", .96, "Stronger"); status(st, "It holds. Stronger hair.");
          await sleep(500); st.querySelector("#sBot").style.transform = ""; ctl.innerHTML = ""; done();
        }
      });
    },

    /* 2. Wash test: lather both, moisture stays with the product, then brush and count broken pieces */
    wash(st, ex, done) {
      const beaker = (x, lab, id) => `<g><path d="M${x} 30 L${x} 140 Q${x} 156 ${x + 16} 156 L${x + 94} 156 Q${x + 110} 156 ${x + 110} 140 L${x + 110} 30" class="glass"/>
          <rect x="${x + 3}" y="70" width="104" height="83" rx="10" class="liquid"/>
          ${[0, 1, 2, 3, 4].map(k => `<path d="${strandD(x + 32 + k * 11, 20, 128, 0, 0, k)}" class="hair" id="${id}h${k}"/>`).join("")}
          <g id="${id}bub"></g><text x="${x + 55}" y="174" class="lbl">${lab}</text>
          <rect x="${x}" y="182" width="110" height="20" rx="6" class="tray"/><g id="${id}frag"></g></g>`;
      st.innerHTML = `<svg viewBox="0 0 320 210" class="lsvg" aria-label="Two beakers: ordinary shampoo and the product">
          ${beaker(20, "Ordinary shampoo", "wL")}${beaker(190, h_esc(shortP(ex.product)), "wR")}
          <g id="wBrush" opacity="0"><rect x="0" y="6" width="44" height="12" rx="4" class="eq"/>${[0, 1, 2, 3, 4, 5].map(k => `<line x1="${4 + k * 7}" y1="18" x2="${4 + k * 7}" y2="26" class="eqline"/>`).join("")}</g></svg>
        <div class="lmeters">${gaugeHtml("gL", "Ordinary", "dry", "moist")}${gaugeHtml("gR", h_esc(shortP(ex.product)), "dry", "moist")}</div>
        <p class="lstat">Step 1: slide to lather and rinse both swatches.</p>
        <label class="lslide"><span class="eyebrow">Wash</span><input type="range" min="0" max="100" value="0" id="wS"></label>
        <div class="lctl" id="wCtl"></div>`;
      setGauge(st, "gL", .8, "Hydrated"); setGauge(st, "gR", .8, "Hydrated");
      const bub = (id, n) => { const g = st.querySelector(`#${id}bub`), x = id === "wL" ? 20 : 190; g.innerHTML = Array.from({ length: n }, (_, k) => `<circle cx="${x + 12 + (k * 37) % 88}" cy="${78 + (k * 23) % 64}" r="${3 + k % 4}" class="bubble"/>`).join(""); };
      let washed = false;
      st.querySelector("#wS").addEventListener("input", e => {
        const v = +e.target.value; bub("wL", Math.round(v / 7)); bub("wR", Math.round(v / 7));
        setGauge(st, "gL", .8 - .62 * v / 100, v > 60 ? "Stripped" : "Drying"); setGauge(st, "gR", .8 + .1 * v / 100, "Hydrated");
        [0, 1, 2, 3, 4].forEach(k => st.querySelector(`#wLh${k}`).setAttribute("d", strandD(52 + k * 11, 20, 128, v / 100 * 3.5, 0, k + 3)));
        if (v >= 100 && !washed) {
          washed = true; e.target.disabled = true; bub("wL", 0); bub("wR", 0);
          status(st, "The ordinary shampoo stripped moisture. The other cleaned without stripping. Step 2: brush both 10 times.");
          st.querySelector("#wCtl").innerHTML = btn("wB", "Brush 10 strokes");
          st.querySelector("#wB").onclick = brush;
        }
      });
      async function brush(e) {
        e.target.disabled = true; const br = st.querySelector("#wBrush"); br.setAttribute("opacity", "1");
        const pct = ex.dial > 0 ? ex.dial : 50, left = 10, right = Math.round(left * (1 - pct / 100));
        const frag = (id, x, k) => st.querySelector(`#${id}frag`).insertAdjacentHTML("beforeend", `<line x1="${x + 10 + k * 9}" y1="${186 + (k % 3) * 4}" x2="${x + 17 + k * 9}" y2="${190 + (k % 2) * 4}" class="frag"/>`);
        let r = 0;
        for (let s = 0; s < 10; s++) {
          br.style.transform = `translate(${s % 2 ? 210 : 40}px, ${40 + s * 8}px)`; frag("wL", 20, s);
          if (r < right && s % Math.ceil(10 / right) === 0) { frag("wR", 190, r); r++; }
          status(st, `Stroke ${s + 1} of 10…`); await sleep(260);
        }
        while (r < right) { frag("wR", 190, r); r++; }
        br.setAttribute("opacity", "0");
        status(st, ex.dial > 0 ? `Broken pieces: ${left} vs ${right}. <b class="lbig" id="wN">0%</b> less breakage.` : `Broken pieces: ${left} vs ${right}. Less breakage.`);
        if (ex.dial > 0) await countUp(st.querySelector("#wN"), ex.dial, n => n + "%");
        st.querySelector("#wCtl").innerHTML = ""; done();
      }
    },

    /* 3. Detangle: the comb snags on untreated hair, glides after the conditioner */
    detangle(st, ex, done) {
      const xs = [92, 108, 124, 140, 156, 172, 188, 204, 220];
      st.innerHTML = `<svg viewBox="0 0 320 220" class="lsvg" aria-label="A tangled swatch and a comb">
          <rect x="84" y="6" width="152" height="14" rx="4" class="eq"/>
          ${xs.map((x, k) => `<path d="${strandD(x, 20, 200, 0, 0, k)}" class="hair" id="dh${k}"/>`).join("")}
          <g id="dKnots">${[[110, 96], [150, 112], [196, 100], [128, 140], [176, 150]].map(([x, y]) => `<path d="M${x - 14} ${y} q7 -10 14 0 t14 0 q-7 10 -14 0 t-14 0" class="knot"/>`).join("")}</g>
          <g id="dComb"><rect x="70" y="26" width="180" height="10" rx="3" class="eq"/>${Array.from({ length: 17 }, (_, k) => `<line x1="${78 + k * 10}" y1="36" x2="${78 + k * 10}" y2="46" class="eqline"/>`).join("")}</g>
          <g id="dDrops"></g><g id="dFrag"></g></svg>
        <div class="lmeters">${gaugeHtml("gD", "Moisture", "dry", "hydrated")}</div>
        <p class="lstat">Step 1: drag the comb down through the dry, damaged hair.</p>
        <label class="lslide"><span class="eyebrow">Comb</span><input type="range" min="0" max="100" value="0" id="dS"></label>
        <div class="lctl" id="dCtl"></div>`;
      setGauge(st, "gD", .2, "Dry");
      const comb = st.querySelector("#dComb"), sl = st.querySelector("#dS"); let treated = false, snags = 0, finished = false;
      sl.addEventListener("input", async () => {
        let v = +sl.value;
        if (!treated && v > 36) {
          v = 36; sl.value = 36;
          if (snags < 3) { snags++; st.querySelector("#dFrag").insertAdjacentHTML("beforeend", `<line x1="${120 + snags * 22}" y1="206" x2="${130 + snags * 22}" y2="212" class="frag"/>`); }
          status(st, "Snag! The comb catches and hairs break.");
          if (!st.querySelector("#dA")) { st.querySelector("#dCtl").innerHTML = btn("dA", `Apply ${h_esc(shortP(ex.product))}`); st.querySelector("#dA").onclick = apply; }
        }
        comb.style.transform = `translateY(${v * 1.5}px)`;
        if (treated && v >= 100 && !finished) {
          finished = true; sl.disabled = true;
          status(st, ex.dial > 0 ? `It glides from root to tip. <b class="lbig" id="dN">0%</b> less breakage.` : "It glides from root to tip. Less breakage.");
          if (ex.dial > 0) await countUp(st.querySelector("#dN"), ex.dial, n => n + "%");
          done();
        }
      });
      async function apply(e) {
        e.target.disabled = true; sl.value = 0; comb.style.transform = "";
        const d = st.querySelector("#dDrops");
        [["panthenol", 120], ["glycerin", 190]].forEach(([w, x], k) => d.insertAdjacentHTML("beforeend", `<g class="dropg" style="animation-delay:${k * .25}s"><circle cx="${x}" cy="60" r="5" class="drop2"/><text x="${x}" y="50" class="lbl sm">${w}</text></g>`));
        await sleep(900); st.querySelector("#dKnots").classList.add("gone");
        xs.forEach((x, k) => st.querySelector(`#dh${k}`).setAttribute("d", strandD(x, 20, 200, 0, 0, k)));
        setGauge(st, "gD", .9, "Hydrated"); treated = true;
        status(st, "Panthenol and glycerin draw moisture in. Step 2: comb again."); e.target.remove();
      }
    },

    /* 4. Humidity chamber: frizz rises with humidity, the treated swatch stays smooth; run the clock; air-dry */
    humidity(st, ex, done) {
      const L = [70, 82, 94, 106, 118, 130], R = [190, 202, 214, 226, 238, 250];
      st.innerHTML = `<svg viewBox="0 0 320 210" class="lsvg" aria-label="Humidity chamber with two swatches">
          <rect x="20" y="10" width="280" height="170" rx="18" class="glass"/><rect x="20" y="10" width="280" height="22" rx="10" class="eq"/>
          <g id="hDrops"></g>
          ${L.map((x, k) => `<path d="${strandD(x, 40, 160, 0, 0, k)}" class="hair" id="hL${k}"/>`).join("")}
          ${R.map((x, k) => `<path d="${strandD(x, 40, 160, 0, 0, k)}" class="hair" id="hR${k}"/>`).join("")}
          <text x="100" y="200" class="lbl">Untreated</text><text x="220" y="200" class="lbl">${h_esc(shortP(ex.product))}</text></svg>
        <div class="lmeters">${gaugeHtml("gH", "Hours smooth", "0 h", (ex.dial || 72) + " h")}</div>
        <p class="lstat">Step 1: turn up the humidity.</p>
        <label class="lslide"><span class="eyebrow">Humidity <b id="hV">20%</b></span><input type="range" min="20" max="100" value="20" id="hS"></label>
        <div class="lctl" id="hCtl"></div>`;
      setGauge(st, "gH", 0, "0 h");
      let ran = false, dried = false;
      st.querySelector("#hS").addEventListener("input", e => {
        const v = +e.target.value; st.querySelector("#hV").textContent = v + "%";
        L.forEach((x, k) => st.querySelector(`#hL${k}`).setAttribute("d", strandD(x, 40, 160, (v - 20) / 80 * 9, 0, k + 1)));
        st.querySelector("#hDrops").innerHTML = Array.from({ length: Math.round((v - 20) / 4) }, (_, k) => `<circle cx="${34 + (k * 53) % 252}" cy="${42 + (k * 31) % 126}" r="1.8" class="vapour"/>`).join("");
        if (v >= 85 && !st.querySelector("#hRun") && !ran) {
          status(st, "Humid air gets into the raised cuticle and the untreated swatch frizzes. Step 2: run the clock.");
          st.querySelector("#hCtl").innerHTML = btn("hRun", `Run ${ex.dial || 72} hours`); st.querySelector("#hRun").onclick = run;
        }
      });
      async function run(e) {
        e.target.disabled = true; st.querySelector("#hS").disabled = true; const to = ex.dial || 72;
        const val = st.querySelector("#gH .gval"); const t0 = performance.now();
        await new Promise(res => { const f = t => { const k = Math.min(1, (t - t0) / 1600); setGauge(st, "gH", k, Math.round(k * to) + " h"); k < 1 ? requestAnimationFrame(f) : res(); }; requestAnimationFrame(f); });
        ran = true; val.textContent = to + " h";
        status(st, `Still smooth after ${to} hours. Step 3: what about air-drying, no heat?`);
        st.querySelector("#hCtl").innerHTML = btn("hAir", "Air-dry, no heat"); st.querySelector("#hAir").onclick = air;
      }
      async function air(e) {
        e.target.disabled = true; if (dried) return; dried = true;
        R.forEach((x, k) => st.querySelector(`#hR${k}`).setAttribute("d", strandD(x, 40, 160, 0, 6, 0)));
        status(st, "A defined air-dried style, without weighing hair down."); st.querySelector("#hCtl").innerHTML = ""; await sleep(500); done();
      }
    },

    /* 5. Shine & heat bench: tap drops, measure shine, then the iron temperature up to 232 °C */
    shine(st, ex, done) {
      st.innerHTML = `<svg viewBox="0 0 320 200" class="lsvg" aria-label="Lamp, bleached swatch, oil bottle and flat iron">
          <g><path d="M30 10 L70 10 L80 34 L20 34 Z" class="eq"/><polygon points="24,36 76,36 150,120 40,120" class="beam" id="shBeam"/></g>
          <rect x="30" y="118" width="170" height="26" rx="12" class="swatch" id="shSw"/>
          <rect x="44" y="124" width="0" height="5" rx="2.5" class="gleam" id="shG"/>
          <g id="shBottle" class="bottle"><rect x="238" y="70" width="40" height="64" rx="8" class="eq2"/><rect x="250" y="56" width="16" height="14" rx="3" class="eq2"/><text x="258" y="106" class="lbl light">No.7</text></g>
          <g id="shDrops"></g>
          <g id="shIron" opacity="0"><rect x="20" y="96" width="190" height="16" rx="6" class="iron"/><rect x="20" y="150" width="190" height="16" rx="6" class="iron"/></g>
          <text x="115" y="190" class="lbl" id="shT"></text></svg>
        <div class="lmeters">${gaugeHtml("gSh", "Shine meter", "dull", "shiny")}</div>
        <p class="lstat">Step 1: turn the bottle upside down.</p>
        <div class="lctl" id="shCtl">${btn("shFlip", "Turn upside down")}</div>`;
      setGauge(st, "gSh", .15, "Dull");
      const ctl = st.querySelector("#shCtl"); let drops = 0;
      ctl.addEventListener("click", async e => {
        const b = e.target.closest("button"); if (!b || b.disabled) return;
        if (b.id === "shFlip") { st.querySelector("#shBottle").classList.add("flip"); status(st, "Step 2: tap the bottom of the bottle for a metered drop. 2–3 drops."); ctl.innerHTML = btn("shTap", "Tap"); }
        else if (b.id === "shTap") {
          drops++; st.querySelector("#shDrops").insertAdjacentHTML("beforeend", `<circle cx="${258 - drops * 4}" cy="150" r="4" class="drop fall2"/>`);
          await sleep(350); st.querySelector("#shG").setAttribute("width", 40 * drops); setGauge(st, "gSh", .15 + drops * .22, "Shinier");
          status(st, `${drops} drop${drops > 1 ? "s" : ""}.${drops === 2 ? " Enough for most hair; one more for longer, thicker hair." : ""}`);
          if (drops === 2) ctl.insertAdjacentHTML("beforeend", btn("shM", "Measure shine", true));
          if (drops >= 3) b.disabled = true;
        } else if (b.id === "shM") {
          ctl.innerHTML = ""; st.querySelector("#shG").setAttribute("width", 140); setGauge(st, "gSh", .95, "");
          const v = st.querySelector("#gSh .gval");
          if (ex.dial > 0) await countUp(v, ex.dial, n => "+" + n + "%"); else v.textContent = "Shinier";
          status(st, ex.dial > 0 ? `<b class="lbig">+${ex.dial}%</b> shine on bleached hair. Step 3: heat it up.` : "Visibly shinier. Step 3: heat it up.");
          st.querySelector("#shIron").setAttribute("opacity", "1");
          ctl.innerHTML = `<label class="lslide"><span class="eyebrow">Iron temperature <b id="shV">120 °C</b></span><input type="range" min="120" max="232" value="120" id="shS"></label>`;
          st.querySelector("#shS").addEventListener("input", async ev => {
            const t = +ev.target.value; st.querySelector("#shV").textContent = t + " °C"; st.querySelector("#shT").textContent = t + " °C";
            st.querySelectorAll(".iron").forEach(i => i.style.fill = `rgb(${Math.round(60 + (t - 120) / 112 * 157)},${Math.round(60 - (t - 120) / 112 * 35)},${Math.round(60 - (t - 120) / 112 * 28)})`);
            if (t >= 232 && !ev.target.disabled) { ev.target.disabled = true; st.querySelector("#shT").textContent = "Protected up to 232 °C"; status(st, "Heat protection up to 232 °C. The swatch stays protected."); await sleep(500); done(); }
          });
        }
      });
    },

    /* 6. Shake. Spritz. Shine.: mix the two phases, spritz a dry style, run 96 hours, then sort which oil when */
    mist(st, ex, done) {
      st.innerHTML = `<svg viewBox="0 0 320 200" class="lsvg" aria-label="A two-phase mist bottle and a styled swatch">
          <g id="mB" class="bottle"><rect x="40" y="56" width="56" height="120" rx="12" class="glass"/><rect x="58" y="34" width="20" height="22" rx="3" class="eq"/><rect x="50" y="26" width="36" height="10" rx="3" class="eq"/>
            <rect x="44" y="70" width="48" height="44" rx="6" class="oil" id="mOil"/><rect x="44" y="114" width="48" height="58" rx="6" class="serum" id="mSer"/><rect x="44" y="70" width="48" height="102" rx="6" class="mixed" id="mMix" opacity="0"/>
            <text x="68" y="190" class="lbl">oil + serum</text></g>
          <g id="mSpray"></g>
          ${[0, 1, 2, 3, 4].map(k => `<path d="${strandD(200 + k * 16, 40, 170, 0, 5, 1)}" class="hair" id="mh${k}"/>`).join("")}
          <rect x="196" y="40" width="78" height="130" rx="10" class="sheen" id="mSheen" opacity="0"/>
          <text x="236" y="190" class="lbl">dry, styled hair</text></svg>
        <div class="lmeters">${gaugeHtml("gM1", "Shine", "dull", "shiny")}${gaugeHtml("gM2", "Hydration", "dry", "hydrated")}</div>
        <p class="lstat">Step 1: two phases, sitting apart. Shake it (tap 5 times).</p>
        <div class="lctl" id="mCtl">${btn("mShake", "Shake")}</div>`;
      setGauge(st, "gM1", .2, "Dull"); setGauge(st, "gM2", .25, "Dry");
      const ctl = st.querySelector("#mCtl"); let shakes = 0, sprays = 0;
      ctl.addEventListener("click", async e => {
        const b = e.target.closest("button"); if (!b || b.disabled) return;
        if (b.id === "mShake") {
          shakes++; const bt = st.querySelector("#mB"); bt.classList.remove("shake"); void bt.getBBox(); bt.classList.add("shake");
          st.querySelector("#mMix").setAttribute("opacity", Math.min(1, shakes / 5));
          if (shakes >= 5) { status(st, "Shaken: the repair serum and the shine oils are combined. Step 2: spritz 2–4 times on dry hair."); ctl.innerHTML = btn("mSp", "Spritz"); }
          else status(st, `Shaking… ${shakes} of 5`);
        } else if (b.id === "mSp") {
          sprays++; const g = st.querySelector("#mSpray");
          g.innerHTML = Array.from({ length: 22 }, (_, k) => `<circle cx="100" cy="44" r="${1 + (k % 3) * .7}" class="mist" style="--dx:${100 + rnd() * 70}px;--dy:${-10 + rnd() * 120}px;animation-delay:${k * .02}s"/>`).join("");
          st.querySelector("#mSheen").setAttribute("opacity", Math.min(.55, sprays * .16));
          setGauge(st, "gM1", .2 + Math.min(4, sprays) * .19, "Shinier"); setGauge(st, "gM2", .25 + Math.min(4, sprays) * .17, "Hydrating");
          status(st, `${sprays} spritz${sprays > 1 ? "es" : ""}. The style keeps its shape: zero weight.`);
          if (sprays === 2) ctl.insertAdjacentHTML("beforeend", btn("mRun", `Run ${ex.dial || 96} hours`, true));
          if (sprays >= 4) b.disabled = true;
        } else if (b.id === "mRun") {
          ctl.innerHTML = ""; const to = ex.dial || 96, t0 = performance.now();
          await new Promise(res => { const f = t => { const k = Math.min(1, (t - t0) / 1500); st.querySelector("#gM1 .gval").textContent = st.querySelector("#gM2 .gval").textContent = Math.round(k * to) + " h"; k < 1 ? requestAnimationFrame(f) : res(); }; requestAnimationFrame(f); });
          setGauge(st, "gM1", .93); setGauge(st, "gM2", .93);
          status(st, `Still shining and hydrated after ${to} hours. Step 3: which one, when?`);
          const opts = `<span class="sortb"><button class="btn sm ghost" type="button" data-o="o7">No.7 Bonding Oil</button><button class="btn sm ghost" type="button" data-o="oM">Shine Mist</button></span>`;
          ctl.innerHTML = `<div class="sort"><div class="sortq" data-a="o7"><b>Damp hair, before heat styling</b>${opts}</div><div class="sortq" data-a="oM"><b>Dry hair: finish or refresh between washes</b>${opts}</div></div>`;
          let right = 0;
          ctl.querySelectorAll(".sortq").forEach(q => q.addEventListener("click", async ev => {
            const c = ev.target.closest("button"); if (!c || q.classList.contains("ok")) return;
            if (c.dataset.o === q.dataset.a) { q.classList.add("ok"); c.classList.remove("ghost"); right++; if (right === 2) { status(st, "Right: No.7 Bonding Oil before styling, Shine Mist to finish and refresh."); await sleep(400); done(); } }
            else { c.classList.add("nope"); setTimeout(() => c.classList.remove("nope"), 600); }
          }));
        }
      });
    }
  };
  let h_esc = s => s;
  const shortP = p => (String(p).match(/^No\.\S+( Plus)?/) || [p])[0];


  /* ---------- 5b. Bond Lab certificate quiz (8B) ----------
     quiz.json: question bank (correct answer first; shuffled here). Draw = one per product topic, then random, to `count`.
     A pass makes a certificate (canvas PNG + one-page PDF) and records name, salon, date, score and code with the
     certificate helper so OLAPLEX SA can check it. The certificate is also kept on this phone (ola_lab_cert). */
  const CERT_LOG = "https://bondlab-certificates.pages.dev/api/cert";
  const CERT_KEY = "ola_lab_cert";
  const certGet = () => { try { return JSON.parse(localStorage.getItem(CERT_KEY) || "null"); } catch (e) { return null; } };
  const certSet = c => { try { c ? localStorage.setItem(CERT_KEY, JSON.stringify(c)) : localStorage.removeItem(CERT_KEY); } catch (e) { } };
  const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = crypto.getRandomValues(new Uint32Array(1))[0] % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const newCode = () => { const A = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", r = crypto.getRandomValues(new Uint8Array(8)); const s = [...r].map(x => A[x % 32]).join(""); return `BL-${s.slice(0, 4)}-${s.slice(4)}`; };
  const longDate = iso => new Date(iso + "T12:00:00").toLocaleDateString("en-ZA", { day: "numeric", month: "long", year: "numeric" });
  const isoToday = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  function drawQuiz(qz) {
    const pool = shuffle(qz.questions), pick = [], used = new Set();
    for (const t of shuffle(qz.core || [])) { if (pick.length >= qz.count) break; const i = pool.findIndex((q, k) => !used.has(k) && q.t === t); if (i >= 0) { used.add(i); pick.push(pool[i]); } }
    pool.forEach((q, k) => { if (pick.length < qz.count && !used.has(k)) { used.add(k); pick.push(q); } });
    return shuffle(pick).map(q => ({ ...q, opts: shuffle(q.a.map((txt, k) => ({ txt, ok: k === 0 }))) }));
  }
  async function logCert(c) {
    try {
      const r = await fetch(CERT_LOG, { method: "POST", mode: "cors", headers: { "content-type": "text/plain" },
        body: JSON.stringify({ code: c.code, name: c.name, salon: c.salon, score: c.score, total: c.total, day: c.day, products: c.products }) });
      if (r.ok) { c.recorded = true; certSet(c); return "ok"; }
      return r.status === 409 ? "clash" : "fail";
    } catch (e) { return "fail"; }
  }
  async function certCanvas(c) {
    try { await Promise.all([document.fonts.load('700 40px "Azeret Mono"'), document.fonts.load('400 20px "Azeret Mono"')]); } catch (e) { }
    const W = 1600, H = 1131, cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d");
    const SANS = '"Helvetica Neue", Helvetica, Arial, sans-serif', MONO = '"Azeret Mono", Menlo, monospace';
    g.fillStyle = "#F6F4F2"; g.fillRect(0, 0, W, H);
    g.fillStyle = "#fff"; g.beginPath(); g.roundRect ? g.roundRect(48, 48, W - 96, H - 96, 28) : g.rect(48, 48, W - 96, H - 96); g.fill();
    // graph-paper strip and frame
    g.strokeStyle = "#ECE8E2"; g.lineWidth = 1; for (let y = 72; y < 260; y += 22) { g.beginPath(); g.moveTo(80, y); g.lineTo(W - 80, y); g.stroke(); }
    g.strokeStyle = "#000"; g.lineWidth = 3; g.strokeRect(80, 80, W - 160, H - 160);
    g.fillStyle = "#D91920"; g.fillRect(80, 80, 14, H - 160);
    const icon = await new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = "icon-192.png"; });
    if (icon) g.drawImage(icon, 130, 116, 84, 84);
    g.fillStyle = "#000"; g.font = `700 22px ${MONO}`; g.textBaseline = "alphabetic";
    g.fillText("OLAPLEX SA", 236, 152); g.fillStyle = "#6f6b66"; g.font = `400 18px ${MONO}`; g.fillText("THE LAB · BOND LAB", 236, 184);
    g.textAlign = "right"; g.fillStyle = "#D91920"; g.font = `700 18px ${MONO}`; g.fillText(c.code, W - 130, 152);
    g.fillStyle = "#6f6b66"; g.font = `400 16px ${MONO}`; g.fillText("CERTIFICATE CODE", W - 130, 184); g.textAlign = "left";
    g.fillStyle = "#000"; g.font = `800 92px ${SANS}`; g.fillText("OLAPLEX Bond Lab", 130, 340);
    g.fillStyle = "#D91920"; g.fillText("Certified.", 130, 438);
    g.fillStyle = "#6f6b66"; g.font = `400 20px ${MONO}`; g.fillText("THIS CERTIFIES THAT", 130, 520);
    const fit = (txt, size, weight, maxW) => { let s = size; do { g.font = `${weight} ${s}px ${SANS}`; s -= 2; } while (g.measureText(txt).width > maxW && s > 24); };
    g.fillStyle = "#000"; fit(c.name, 76, 700, W - 260); g.fillText(c.name, 130, 600);
    g.fillStyle = "#000"; fit(c.salon, 38, 400, W - 260); g.fillText(c.salon, 130, 656);
    g.fillStyle = "#6f6b66"; g.font = `400 24px ${SANS}`; g.fillText("has completed the OLAPLEX Bond Lab experiments and passed the certificate quiz.", 130, 708);
    g.strokeStyle = "#E2DED8"; g.lineWidth = 2; g.beginPath(); g.moveTo(130, 760); g.lineTo(W - 130, 760); g.stroke();
    const col = (x, label, val) => { g.fillStyle = "#6f6b66"; g.font = `400 18px ${MONO}`; g.fillText(label, x, 806); g.fillStyle = "#000"; g.font = `700 34px ${SANS}`; g.fillText(val, x, 850); };
    col(130, "DATE", longDate(c.day)); col(640, "SCORE", `${c.score} of ${c.total} (${Math.round(c.score / c.total * 100)}%)`); col(1060, "CODE", c.code);
    g.fillStyle = "#6f6b66"; g.font = `400 18px ${MONO}`; g.fillText("PRODUCTS COVERED", 130, 914);
    g.fillStyle = "#000";
    const wrap = size => { g.font = `400 ${size}px ${SANS}`; const out = []; let line = ""; for (const w of c.products.join("  ·  ").split(" ")) { const t = line ? line + " " + w : w; if (g.measureText(t).width > W - 260) { out.push(line); line = w; } else line = t; } if (line) out.push(line); return out; };
    let ps = 24, lines = wrap(ps); while (lines.length * ps * 1.4 > 80 && ps > 14) lines = wrap(--ps);   // fits above the footer line, however many products
    lines.forEach((l, k) => g.fillText(l, 130, 948 + k * Math.round(ps * 1.4)));
    g.fillStyle = "#6f6b66"; g.font = `400 16px ${MONO}`; g.fillText("OLAPLEX SA · CHECK THIS CERTIFICATE WITH YOUR OLAPLEX SA REP USING THE CODE", 130, H - 104);
    return cv;
  }
  function certPdf(cv) {   // one landscape A4 page holding the certificate picture
    const enc = new TextEncoder(), parts = [], off = []; let len = 0;
    const add = v => { const b = typeof v === "string" ? enc.encode(v) : v; parts.push(b); len += b.length; };
    const obj = (n, ...body) => { off[n] = len; add(`${n} 0 obj\n`); body.forEach(add); add("\nendobj\n"); };
    const PW = 841.89, PH = 595.28, b = atob(cv.toDataURL("image/jpeg", 0.9).split(",")[1]), jpg = new Uint8Array(b.length);
    for (let k = 0; k < b.length; k++) jpg[k] = b.charCodeAt(k);
    const draw = `q ${PW} 0 0 ${PH} 0 0 cm /Im0 Do Q`;
    add("%PDF-1.4\n%\xe2\xe3\xcf\xd3\n");
    obj(1, "<< /Type /Catalog /Pages 2 0 R >>"); obj(2, "<< /Type /Pages /Count 1 /Kids [3 0 R] >>");
    obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
    obj(4, `<< /Type /XObject /Subtype /Image /Width ${cv.width} /Height ${cv.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`, jpg, "\nendstream");
    obj(5, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
    const xref = len; add(`xref\n0 6\n0000000000 65535 f \n` + off.slice(1, 6).map(o => String(o).padStart(10, "0") + " 00000 n \n").join(""));
    add(`trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(parts, { type: "application/pdf" });
  }
  const certText = c => `I'm now OLAPLEX Bond Lab certified! #OLAPLEXSA\n${c.name}, ${c.salon} · ${longDate(c.day)} · Score ${c.score}/${c.total} · Code ${c.code}`;

  function quizView(el, h, qz, lab, back, openExp) {
    let qs = [], i = 0, right = 0, missed = [];
    const start = () => { qs = drawQuiz(qz); i = 0; right = 0; missed = []; ask(); };
    const intro = () => {
      el.innerHTML = `<p><button type="button" class="linkbtn" id="qBack">‹ All experiments</button></p>
        <section class="card lhero"><span class="eyebrow">Certificate quiz</span><h2 class="qh">${qz.count} questions. Pass with ${qz.pass}.</h2>
          <p>Questions are picked at random from everything in the Lab. Get ${qz.pass} or more right (${Math.round(qz.pass / qz.count * 100)}%) to earn your OLAPLEX Bond Lab certificate. You can retry as often as you like.</p>
          <div class="acts"><button class="btn" type="button" id="qGo">Start the quiz</button></div></section>`;
      el.querySelector("#qBack").onclick = back; el.querySelector("#qGo").onclick = start; scrollTo(0, 0);
    };
    const ask = () => {
      const q = qs[i];
      el.innerHTML = `<p><button type="button" class="linkbtn" id="qBack">‹ Leave the quiz</button></p>
        <section class="card qcard"><div class="qtop"><span class="eyebrow">Question ${i + 1} of ${qs.length}</span><span class="eyebrow muted">${h.esc(q.t)}</span></div>
          <div class="meter" aria-hidden="true"><i class="m-prof" style="width:${i / qs.length * 100}%"></i></div>
          <h2 class="qh">${h.esc(q.q)}</h2>
          <div class="qopts">${q.opts.map((o, k) => `<button type="button" class="qopt" data-k="${k}">${h.esc(o.txt)}</button>`).join("")}</div>
          <div id="qWhy"></div></section>`;
      el.querySelector("#qBack").onclick = () => { if (confirm("Leave the quiz? Your answers so far won't count.")) back(); };
      el.querySelector(".qopts").addEventListener("click", e => {
        const b = e.target.closest(".qopt"); if (!b || el.querySelector(".qopt.picked")) return;
        const o = q.opts[+b.dataset.k]; b.classList.add("picked", o.ok ? "right" : "wrong");
        el.querySelectorAll(".qopt").forEach((x, k) => { x.disabled = true; if (q.opts[k].ok) x.classList.add("right"); });
        if (o.ok) right++; else missed.push(q);
        el.querySelector("#qWhy").innerHTML = `<p class="qwhy"><b>${o.ok ? "Correct." : "Not quite."}</b> ${h.esc(q.why || "")}</p>
          <div class="acts"><button class="btn" type="button" id="qNext">${i + 1 < qs.length ? "Next question ›" : "See my score"}</button></div>`;
        el.querySelector("#qNext").onclick = () => { i++; i < qs.length ? ask() : result(); };
        el.querySelector("#qWhy").scrollIntoView({ behavior: "smooth", block: "nearest" });
      });
      scrollTo(0, 0);
    };
    const result = () => {
      const pass = right >= qz.pass, pct = Math.round(right / qs.length * 100);
      if (!pass) {
        const topics = new Map(); missed.forEach(q => { const t = topics.get(q.t) || { lab: q.lab, n: 0 }; t.n++; topics.set(q.t, t); });
        const exps = lab.experiments || [];
        el.innerHTML = `<section class="card qres fail"><span class="eyebrow">Not this time</span><div class="qscore">${right} <small>of ${qs.length}</small></div>
            <p>You need ${qz.pass} to pass (${pct}% this time). Have another look at these, then try again with new questions.</p></section>
          <section class="card"><span class="eyebrow">Topics to revisit</span><ul class="qtopics">${[...topics].map(([t, v]) => { const x = exps.find(e => e.id === v.lab);
            return `<li><span><b>${h.esc(t)}</b> <span class="muted small">${v.n} missed</span></span>${x ? `<button type="button" class="btn sm ghost" data-rev="${h.esc(x.id)}">Revisit ${h.esc(x.title)}</button>` : ""}</li>`; }).join("")}</ul></section>
          <div class="acts"><button class="btn" type="button" id="qRetry">Retry the quiz</button><button class="btn ghost" type="button" id="qHome">Back to the Lab</button></div>`;
        el.querySelector("#qRetry").onclick = start; el.querySelector("#qHome").onclick = back;
        el.querySelectorAll("[data-rev]").forEach(b => b.onclick = () => openExp(exps.findIndex(e => e.id === b.dataset.rev)));
        scrollTo(0, 0); return;
      }
      el.innerHTML = `<section class="card qres pass"><span class="eyebrow">You passed</span><div class="qscore">${right} <small>of ${qs.length}</small></div>
          <p>Well done! Add your details for your OLAPLEX Bond Lab certificate.</p></section>
        <section class="card"><label class="field"><span class="eyebrow">Full name</span><input id="cName" autocomplete="name" maxlength="80"></label>
          <label class="field"><span class="eyebrow">Salon</span><input id="cSalon" autocomplete="organization" maxlength="120" value="${h.esc(salon || "")}"></label>
          <label class="row top" for="cOk"><input type="checkbox" id="cOk"><span class="small">Your name, salon and score are kept by OLAPLEX SA so your certificate can be checked.</span></label>
          <div class="acts"><button class="btn" type="button" id="cMake" disabled>Create my certificate</button></div></section>`;
      const nm = el.querySelector("#cName"), sl = el.querySelector("#cSalon"), ok = el.querySelector("#cOk"), mk = el.querySelector("#cMake");
      const chk = () => { mk.disabled = !(nm.value.trim().length >= 2 && sl.value.trim().length >= 2 && ok.checked); };
      [nm, sl, ok].forEach(x => x.addEventListener("input", chk)); ok.addEventListener("change", chk);
      mk.onclick = () => {
        salon = sl.value.trim();
        const c = { code: newCode(), name: nm.value.trim().replace(/\s+/g, " "), salon: salon.replace(/\s+/g, " "), score: right, total: qs.length, day: isoToday(),
          products: (lab.experiments || []).map(x => x.product.replace(/\s+\d+\s*ml$/i, "")), recorded: false };
        certSet(c); certView(el, h, c, back);
      };
      scrollTo(0, 0);
    };
    intro();
  }

  async function certView(el, h, c, back) {
    el.innerHTML = `<p><button type="button" class="linkbtn" id="cBack">‹ Back to the Lab</button></p><section class="card"><p class="muted">Making your certificate…</p></section>`;
    el.querySelector("#cBack").onclick = back;
    const cv = await certCanvas(c), png = await new Promise(r => cv.toBlob(r, "image/png")), pdf = certPdf(cv);
    const base = `OLAPLEX Bond Lab Certificate - ${c.name.replace(/[\\/:*?"<>|]+/g, " ").trim()}`;
    const pngFile = new File([png], base + ".png", { type: "image/png" }), canShare = navigator.canShare && navigator.canShare({ files: [pngFile] });
    const pngUrl = URL.createObjectURL(png), pdfUrl = URL.createObjectURL(pdf);
    el.innerHTML = `<p><button type="button" class="linkbtn" id="cBack">‹ Back to the Lab</button></p>
      <section class="card certc"><span class="eyebrow">Your certificate</span><img class="certimg" src="${pngUrl}" alt="OLAPLEX Bond Lab certificate for ${h.esc(c.name)}">
        <p class="small">Code <b>${h.esc(c.code)}</b> · ${h.esc(longDate(c.day))} · ${c.score} of ${c.total}</p>
        <p class="small" id="cRec"></p></section>
      <section class="card"><span class="eyebrow">Share it</span>
        <div class="acts">${canShare ? `<button class="btn" type="button" id="cShare">Share on WhatsApp</button>` : `<button class="btn" type="button" data-wa>WhatsApp</button>`}
          <a class="btn ghost" href="${pdfUrl}" download="${h.esc(base)}.pdf">Download PDF</a>
          <a class="btn ghost sm" href="${pngUrl}" download="${h.esc(base)}.png">Save picture</a>
          <button class="btn ghost sm" type="button" data-copy>Copy text</button></div>
        <p class="muted small">${canShare ? "Share on WhatsApp opens your phone's share sheet with the certificate picture: pick WhatsApp." : "Save the picture, then attach it in WhatsApp."}</p></section>
      <p class="small"><button type="button" class="linkbtn" id="cDel">Remove the certificate from this phone</button></p>`;
    el.querySelector("#cBack").onclick = back;
    h.shareButtons(el, () => certText(c), "OLAPLEX Bond Lab certificate");
    const s = el.querySelector("#cShare");
    if (s) s.onclick = () => navigator.share({ files: [pngFile], text: certText(c) }).catch(() => { });
    el.querySelector("#cDel").onclick = () => { if (confirm("Remove the certificate from this phone? It stays on record with OLAPLEX SA.")) { certSet(null); back(); } };
    const rec = el.querySelector("#cRec");
    const show = st => { rec.innerHTML = st === "ok" ? "✓ Recorded with OLAPLEX SA. Your rep can check this code."
      : st === "clash" ? `This code is already in use. <button type="button" class="linkbtn" id="cNew">Make a new code</button>`
      : `Not recorded yet (no signal?). <button type="button" class="linkbtn" id="cRetry">Try again</button>`;
      const r = rec.querySelector("#cRetry"); if (r) r.onclick = async () => { rec.textContent = "Recording…"; show(await logCert(c)); };
      const n = rec.querySelector("#cNew"); if (n) n.onclick = () => { c.code = newCode(); c.recorded = false; certSet(c); certView(el, h, c, back); }; };
    if (c.recorded) show("ok"); else { rec.textContent = "Recording…"; show(await logCert(c)); }
    scrollTo(0, 0);
  }

  const lab = {
    title: "Bond Lab",
    async render(el, h) {
      h_esc = h.esc;
      const j = await h.json("data/lab.json"); if (!j) return h.failed(el);
      const list = j.experiments || [], quiz = await h.json("data/quiz.json");
      const home = () => {
        const d = labDone(), n = list.filter(x => d.has(x.id)).length, all = n === list.length && list.length > 0, cert = certGet();
        el.innerHTML = `<section class="card lhero"><span class="eyebrow">The Lab · OLAPLEX SA</span>
            <p>${list.length} quick experiments, about 2 minutes each. Finish them all to unlock the OLAPLEX Bond Lab certificate quiz.</p>
            <div class="lprog"><span class="eyebrow">Your progress</span><div class="lcount"><b>${n} of ${list.length}</b> experiments done</div><div class="meter" aria-hidden="true"><i class="m-prof" style="width:${list.length ? n / list.length * 100 : 0}%"></i></div></div></section>
          <ul class="cards lexps">${list.map((x, i) => `<li><button type="button" class="card lexp${d.has(x.id) ? " done" : ""}" data-i="${i}">
              <span class="spec">Specimen ${h.esc(x.specimen || String(i + 1).padStart(2, "0"))}</span>${pic(x.image, "", "pic")}
              <span class="grow"><b>${h.esc(x.title)}</b><span class="muted small">${h.esc(x.product)}</span></span>
              <span class="lgo eyebrow">${d.has(x.id) ? "Done ✓" : "Start ›"}</span></button></li>`).join("")}</ul>
          ${cert ? `<section class="card lquiz dark"><span class="eyebrow">Certified ✓</span><b>Your OLAPLEX Bond Lab certificate</b>
            <p class="small">${h.esc(cert.name)} · ${h.esc(longDate(cert.day))} · ${cert.score} of ${cert.total}</p>
            <div class="acts"><button class="btn sm inv" type="button" id="lCert">Open my certificate</button>${quiz ? `<button class="btn sm ghost inv" type="button" id="lQuiz">Take the quiz again</button>` : ""}</div></section>`
          : `<section class="card lquiz${all ? "" : " locked"}"><span class="eyebrow">${all ? "Unlocked" : "Locked"}</span><b>Certificate quiz</b>
            <p class="muted small">${!all ? `Unlocks when all ${list.length} experiments are done.` : quiz ? `${quiz.count} questions, pass with ${quiz.pass}. Earn your OLAPLEX Bond Lab certificate.` : "The quiz is coming soon."}</p>
            ${all && quiz ? `<div class="acts"><button class="btn" type="button" id="lQuiz">Start the quiz</button></div>` : ""}</section>`}
          ${n ? `<p class="small"><button type="button" class="linkbtn" id="lClear">Clear my progress</button></p>` : ""}
          <p class="muted small">Your progress is kept on this phone only. Nothing is sent until you pass the quiz and create your certificate.</p>${updated(j)}`;
        el.querySelector(".lexps").addEventListener("click", e => { const b = e.target.closest("[data-i]"); if (b) open(+b.dataset.i); });
        const qb = el.querySelector("#lQuiz"); if (qb) qb.onclick = () => quizView(el, h, quiz, j, home, open);
        const cb = el.querySelector("#lCert"); if (cb) cb.onclick = () => certView(el, h, certGet(), home);
        const c = el.querySelector("#lClear"); if (c) c.onclick = () => { labSave(new Set()); home(); h.toast("Progress cleared."); };
        scrollTo(0, 0);
      };
      const open = i => {
        const x = list[i], run = LAB[x.type]; if (!run) return h.toast("This experiment is coming soon.");
        el.innerHTML = `<p><button type="button" class="linkbtn" id="lBack">‹ All experiments</button></p>
          <section class="card lexpv"><div class="lhead"><span class="spec">Specimen ${h.esc(x.specimen || String(i + 1).padStart(2, "0"))}</span>${pic(x.image, "", "pic")}</div>
            <h2>${h.esc(x.title)}</h2><p class="muted small">${h.esc(x.product)}</p>
            <div class="lnote"><span class="eyebrow">What we're testing</span><p>${h.esc(x.testing)}</p></div>
            <div class="lstage" id="lStage"></div>
            <p class="muted small">Simplified illustration for training. Figures are OLAPLEX's published claims.</p></section>
          <div id="lRes"></div>`;
        el.querySelector("#lBack").onclick = home;
        run(el.querySelector("#lStage"), x, () => {
          const d = labDone(); d.add(x.id); labSave(d);
          const next = list.findIndex((y, k) => k > i && !d.has(y.id)), nx = next >= 0 ? next : list.findIndex(y => !d.has(y.id));
          el.querySelector("#lRes").innerHTML = `<section class="card lres"><span class="eyebrow">Result</span><p class="lresult">${h.esc(x.result)}</p>${x.foot ? `<p class="muted small">${h.esc(x.foot)}</p>` : ""}</section>
            <section class="card"><span class="eyebrow">Key takeaway</span><p>${h.esc(x.takeaway)}</p></section>
            <section class="card dark lsell"><span class="eyebrow">How to sell it</span><p>${h.esc(x.sell)}</p></section>
            <div class="acts">${nx >= 0 ? `<button class="btn" type="button" id="lNext">Next experiment ›</button>` : ""}<button class="btn ghost" type="button" id="lHome">Back to the Lab</button></div>`;
          if (nx >= 0) el.querySelector("#lNext").onclick = () => open(nx);
          el.querySelector("#lHome").onclick = home;
          el.querySelector("#lRes").scrollIntoView({ behavior: "smooth", block: "start" });
          if (nx < 0) h.toast("All experiments done! The certificate quiz is unlocked.");
        });
        scrollTo(0, 0);
      };
      home();
    }
  };

  return { "bond-lab": lab, "marketing-plan": marketing, "launch-plan": launch, "profitability": profit, "consultation": consult,"flex": flex,"out-of-stocks": stock, "product-guide": guide, "bond-games": games, "event-dates": events, "order-form": order, "pos": pos };
})();
