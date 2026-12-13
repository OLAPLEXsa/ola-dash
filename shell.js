/* OLAPLEX SA dashboards: shared shell. Each site sets window.SITE before loading this file. */
(function () {
  const S = window.SITE, $ = (q, el) => (el || document).querySelector(q);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function toast(msg) {
    const old = $(".toast"); if (old) old.remove();
    const t = document.createElement("div"); t.className = "toast"; t.setAttribute("role", "status"); t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2200);
  }

  function render() {
    $("#app").innerHTML = `
      <header class="topbar"><div class="in"><a class="word eyebrow cursor" href="./">${esc(S.brand)}</a></div></header>
      <main class="wrap">
        <section class="land">
          <div>
            <p class="eyebrow muted" style="margin:0 0 16px">${esc(S.eyebrow)}</p>
            <h1>${S.title}</h1>
            <p class="lead">${esc(S.lead)}</p>
          </div>
          <div class="vid"><video id="hero" muted loop playsinline preload="metadata" aria-label="OLAPLEX Lab film"><source src="landing.mp4" type="video/mp4"></video></div>
        </section>
        <div class="grid">${S.tiles.map((t, i) => `
          <button class="tile" type="button" data-i="${i}">
            <span class="n">${String(i + 1).padStart(2, "0")}</span>
            <b>${esc(t.title)}</b>${t.blurb ? `<small>${esc(t.blurb)}</small>` : ""}
            <span class="soon"><span>Coming soon</span></span>
          </button>`).join("")}
        </div>
        <p class="foot muted eyebrow">${esc(S.foot || "")}</p>
      </main>`;
    $(".grid").addEventListener("click", e => {
      const b = e.target.closest(".tile"); if (!b) return;
      toast(S.tiles[+b.dataset.i].title + " is coming soon.");
    });
    const v = $("#hero");
    if (v && !matchMedia("(prefers-reduced-motion: reduce)").matches) { v.autoplay = true; const p = v.play(); if (p && p.catch) p.catch(() => {}); }
  }

  /* the OLAPLEX Lab film greets people once per visit, same as Bond Rewards */
  function splash() {
    try { if (sessionStorage.getItem(S.key + "_splash")) return; sessionStorage.setItem(S.key + "_splash", "1"); } catch (e) {}
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const o = document.createElement("div"); o.className = "splash"; o.setAttribute("role", "dialog"); o.setAttribute("aria-label", "OLAPLEX Lab film");
    o.innerHTML = `<video muted playsinline autoplay preload="auto"><source src="landing.mp4" type="video/mp4"></video>
      <p class="eyebrow cursor" style="margin:0">${esc(S.brand)}</p><button class="btn" data-skip>${esc(S.go || "Let's go")}</button>`;
    document.body.appendChild(o);
    let gone = false; const done = () => { if (gone) return; gone = true; o.classList.add("out"); setTimeout(() => o.remove(), 450); };
    const v = $("video", o); v.addEventListener("ended", done); v.addEventListener("error", done);
    const p = v.play(); if (p && p.catch) p.catch(() => {});
    $("[data-skip]", o).onclick = done;
    setTimeout(() => { if (v.readyState < 2) done(); }, 4000);   // weak signal: don't make anyone wait
    setTimeout(done, 9000);
  }

  render(); splash();
  if ("serviceWorker" in navigator) addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
})();
