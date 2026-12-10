/* =========================================================
   Vanflame portfolio renderer.
   Loads static content from /content.json and renders every section.
   Preview mode (/?preview=1) accepts live drafts from the CMS via
   postMessage, so the admin shows changes before they're saved.

   Text formatting in any CMS text field:
     *word*   → accent color      **word** → bold      new line → line break
   ========================================================= */
(function () {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const pad = (n) => String(n).padStart(2, "0");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isPreview = new URLSearchParams(location.search).has("preview");

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const fmt = (s) => esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/\n/g, "<br>");
  const plain = (s) => String(s ?? "").replace(/\*+/g, "");
  const safeUrl = (u) => {
    u = String(u || "").trim();
    if (!u || u === "#") return "#";
    if (/^https?:\/\//i.test(u)) return u;
    if (/^(\/|assets\/|uploads\/)/.test(u) && !u.startsWith("//") && !u.includes(":")) return u;
    return "#";
  };
  const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
  const visible = (list) => (Array.isArray(list) ? list.filter((x) => x && !x.hidden) : []);

  /* ---------- color helpers (mosaic uses the theme) ---------- */
  function rgb(hex) {
    let h = hex.replace("#", "");
    if (h.length <= 4) h = h.split("").map((c) => c + c).join("");
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  }
  function mix(a, b, t) {
    const A = rgb(a), B = rgb(b);
    return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(",")})`;
  }

  /* ---------- theme ---------- */
  const TOKEN_VARS = { ink: "--ink", paper: "--paper", cream: "--cream", dark: "--dark", accent: "--accent", accent2: "--accent-2", hot: "--hot", glow: "--glow", muted: "--muted", ok: "--ok" };
  function applyTheme(theme = {}) {
    const preset = (window.VF_THEMES || {})[theme.preset] || window.VF_THEMES.flame;
    const colors = Object.assign({}, preset.colors, theme.colors || {});
    for (const [k, v] of Object.entries(TOKEN_VARS)) {
      if (HEX.test(colors[k] || "")) document.documentElement.style.setProperty(v, colors[k]);
    }
    document.documentElement.classList.toggle("has-grain", theme.grain !== false);
    const meta = $('meta[name="theme-color"]');
    if (meta) meta.content = colors.ink;
    return colors;
  }

  /* ---------- shared bits ---------- */
  function head(sec, { dark = false, watermark = "head" } = {}) {
    const wm = sec.watermark && watermark === "head" ? `<span class="ghost ghost--head" aria-hidden="true">${esc(sec.watermark)}</span>` : "";
    return `
      <div class="sec__head">
        ${wm}
        <div class="sec__meta">
          <p class="eyebrow"><b>${esc(sec.num || "")}</b>${sec.num ? " / " : ""}${esc(sec.eyebrow || "")}</p>
          ${sec.side ? `<p class="sec__side">${esc(sec.side)}</p>` : ""}
        </div>
        <h2 class="h2 reveal">${fmt(sec.title)}</h2>
        ${sec.lede ? `<p class="lede reveal">${fmt(sec.lede)}${sec.note ? `<br><small class="muted">${esc(sec.note)}</small>` : ""}</p>` : ""}
      </div>`;
  }

  function mosaicHTML(colors) {
    const N = 14;
    let seed = 11;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const cells = [];
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const dx = (x + .5 - 7) / 3.4, dy = (y + .5 - 5.4) / 4.1;
        const head = dx * dx + dy * dy < 1;
        const neck = y >= 9 && y < 11 && Math.abs(x + .5 - 7) < 1.6;
        const shoulders = y >= 11 && Math.abs(x + .5 - 7) < 3.2 + (y - 11) * 2.2;
        const n = rand();
        let c;
        if (head || neck || shoulders) {
          // 1 = lit (top-left), 0 = shadow
          let L = 1 - Math.hypot(x - 4.5, y - 2.5) / 12 - n * .28 - (neck ? .2 : 0);
          L = Math.max(0, Math.min(1, L));
          c = L < .45 ? mix(colors.dark, colors.accent, L / .45) : L < .8 ? mix(colors.accent, colors.hot, (L - .45) / .35) : mix(colors.hot, colors.glow, (L - .8) / .2);
        } else {
          c = n > .9 ? mix(colors.ink, colors.accent, .18) : n > .55 ? mix(colors.ink, "#ffffff", .05) : colors.ink;
        }
        cells.push(`<i style="background:${c}"></i>`);
      }
    }
    return cells.join("");
  }

  function embersHTML() {
    let seed = 3;
    const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    return Array.from({ length: 22 }, () =>
      `<i style="left:${(r() * 100).toFixed(1)}%;--s:${(2 + r() * 5).toFixed(1)}px;--d:${(7 + r() * 9).toFixed(1)}s;--delay:${(-r() * 14).toFixed(1)}s;--x:${(r() * 120 - 60).toFixed(0)}px"></i>`
    ).join("");
  }

  /* ---------- logo (emblem / image / text, set in CMS → Brand) ---------- */
  function markHTML(b, colors) {
    const l = b.logo || {};
    if (l.mode === "image" && safeUrl(l.image) !== "#") return `<img src="${esc(safeUrl(l.image))}" alt="">`;
    return window.VF_EMBLEM_SVG ? window.VF_EMBLEM_SVG(l, colors, b.logoText || plain(b.alias)) : "";
  }
  function logoHTML(b, colors) {
    const l = b.logo || {}, text = esc(b.logoText || plain(b.alias));
    if (l.mode === "text") return `<a class="logo logo--text" href="#top" aria-label="Home">${text}</a>`;
    const showText = l.showText !== false;
    return `<a class="logo" href="#top" aria-label="${text || "Home"}"><span class="logo__mark${l.mode !== "image" && l.emblem === "realfire" ? " logo__mark--photo" : ""}">${markHTML(b, colors)}</span>${showText ? text : ""}</a>`;
  }

  /* ---------- personal mode (CMS → Identity) ---------- */
  const personal = (c) => (c.identity || {}).mode === "personal";
  const portrait = (url, cls, alt) => `<figure class="portrait ${cls}"><img src="${esc(safeUrl(url))}" alt="${esc(alt || "")}" loading="lazy"></figure>`;
  const safeContact = (u) => (/^(mailto:|tel:)[^\s"'<>]+$/i.test(String(u || "")) ? String(u) : safeUrl(u));

  /* ---------- sections ---------- */
  function renderGate(c) {
    const g = c.gate || {};
    $("#gate").innerHTML = `
      <div class="gate__panel">
        <p class="gate__kicker mono">${esc(g.kicker)}</p>
        <h2 class="gate__title">${fmt(g.title)}</h2>
        <button class="gate__btn" id="gate-enter" type="button">${esc(g.button || "Enter")} <span aria-hidden="true">↗</span></button>
        ${(g.music === "synth" || (g.music !== "off" && g.audioSrc)) ? `<p class="gate__note">${esc(g.note)}</p>` : ""}
      </div>`;
  }

  function renderHero(c, colors) {
    const b = c.brand || {}, h = c.hero || {}, roles = b.roles || [];
    const id = c.identity || {}, me = personal(c);
    const name = me && id.realName
      ? `<p class="alias">${fmt(id.realName)}</p>`
      : b.showAlias && b.alias
      ? `<p class="alias">${fmt(b.alias)}</p>`
      : `<p class="redacted" title="Name withheld. The work does the talking."><span class="redacted__bar" aria-hidden="true"></span><span class="sr-only">Name withheld</span></p>`;
    $("#top").innerHTML = `
      ${c.theme?.embers !== false ? `<div class="embers" aria-hidden="true">${embersHTML()}</div>` : ""}
      <div class="topbar">
        ${logoHTML(b, colors)}
        <p class="status ${b.available === false ? "status--off" : ""}"><span class="status__dot"></span>${esc(b.availableLabel)}</p>
      </div>
      <h1 class="hero__word" aria-label="${esc(h.word)}">${esc(h.word)}</h1>
      <div class="hero__intro">
        <p class="script">${esc(h.script)}</p>
        ${name}
        <p class="hero__tagline">${fmt(me && id.tagline ? id.tagline : b.tagline)}</p>
      </div>
      ${me && id.heroPortrait ? portrait(id.heroPortrait, "portrait--hero", id.realName || plain(b.alias)) : `<div class="idcard" aria-hidden="true">
        <div class="idcard__tab mono"><span class="dot"></span> ${esc(h.fileNo)} <span class="idcard__tab-right">IDENTITY PROTECTED</span></div>
        <div class="idcard__body">
          <div class="mosaic">${mosaicHTML(colors)}</div>
          <dl class="idcard__fields mono">
            <div><dt>ALIAS</dt><dd class="hot">${b.showAlias && b.alias ? esc(plain(b.alias).toUpperCase()) : '<span class="bar"></span>'}</dd></div>
            <div><dt>NAME</dt><dd><span class="bar"></span></dd></div>
            <div><dt>FACE</dt><dd><span class="bar bar--short"></span></dd></div>
            <div><dt>ROLE</dt><dd>${esc(roles[0] || "")}</dd></div>
            <div><dt>STATUS</dt><dd class="ok">${esc(h.status)}</dd></div>
          </dl>
        </div>
        <div class="idcard__stamp">${esc(h.stamp)}</div>
        <div class="idcard__barcode"></div>
      </div>`}
      <div class="rolepill">${roles.map(esc).join("<br>")}</div>
      <p class="hero__base mono">${esc(b.base)}<br>${esc(b.reach)}</p>
      <a class="hero__scroll mono" href="#work">${esc(h.scrollLabel)} <span aria-hidden="true">↓</span></a>`;
  }

  function projectCard(p, i, stackLabels = {}) {
    const screen = p.image
      ? `<img src="${esc(safeUrl(p.image))}" alt="${esc(p.title)} preview" loading="lazy">`
      : `<div class="ph" style="${HEX.test(p.accent || "") ? `--pa:${p.accent}` : ""}"><span class="ph__nav"></span><span class="ph__h"></span><span class="ph__h2"></span><span class="ph__btn"></span><span class="ph__img"></span><span class="ph__label mono">PREVIEW SOON</span></div>`;
    const link = safeUrl(p.url) !== "#";
    const tag = link ? "a" : "article";
    const href = link ? ` href="${esc(safeUrl(p.url))}" target="_blank" rel="noopener"` : "";
    const types = Array.isArray(p.type) ? p.type : String(p.type || "").split(",").map((s) => s.trim()).filter(Boolean);
    const icons = (Array.isArray(p.stackIcons) ? p.stackIcons : []).map((slug) => {
      const label = stackLabels[slug] || slug;
      const img = stackIconImg(slug, label);
      return img ? `<li title="${esc(label)}">${img}<span class="sr-only">${esc(label)}</span></li>` : "";
    }).filter(Boolean);
    return `
      <${tag} class="pcard ${p.featured ? "pcard--lg" : ""}"${href} data-link="${link ? 1 : 0}" style="--i:${i}">
        <span class="pcard__num" aria-hidden="true">${pad(i + 1)}</span>
        <header class="pcard__head">
          <div class="pcard__spec">
            <ul class="pcard__tags mono">${types.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>
            ${p.platform ? `<span class="pcard__platform mono">${esc(p.platform)}</span>` : ""}
          </div>
        </header>
        <div class="laptop"><div class="laptop__screen">${screen}</div><div class="laptop__base"></div></div>
        <div class="pcard__foot">
          <h3>${esc(p.title)}</h3>
          ${p.description ? `<p class="pcard__desc">${fmt(p.description)}</p>` : ""}
          <p class="pcard__meta mono">${esc(p.client || "")}${p.client && types.length ? " · " : ""}${esc(types.join(" / "))}</p>
          ${icons.length ? `<ul class="pcard__stack" aria-label="Technology stack">${icons.join("")}</ul>` : ""}
        </div>
      </${tag}>`;
  }

  function renderWork(c) {
    const s = c.sections.work, list = visible(c.projects);
    const stackLabels = Object.fromEntries(visible(c.stack).map((x) => [x.slug, x.name]));
    return `
      <section class="sec sec--dark sec--glow" id="work">
        <div class="wrap">
          ${head(s)}
          <div class="folder reveal">
            <div class="folder__tab mono"><span class="dot"></span> ${esc(s.folderLabel || "PROJECT ARCHIVE")} <span class="folder__count">${list.length} FILE${list.length === 1 ? "" : "S"}</span></div>
            <div class="folder__shell">
              <div class="folder__scroll" id="projects">${list.length ? list.map((p, i) => projectCard(p, i, stackLabels)).join("") : `<p class="folder__empty mono">No projects yet. Add some in the CMS.</p>`}</div>
            </div>
          </div>
        </div>
      </section>`;
  }

  function renderAbout(c) {
    const s = c.sections.about, d = s.diagram || {};
    const layers = (d.layers || []).slice(0, 6);
    const step = layers.length > 1 ? 54 / (layers.length - 1) : 0;
    return `
      <section class="sec sec--cream sec--grid${personal(c) && (c.identity || {}).aboutPortrait ? " about--portrait" : ""}" id="about">
        <div class="wrap">
          ${head({ ...s, watermark: "" })}
          <div class="about__grid">
            <div class="about__copy reveal">
              ${(s.body || []).map((p) => `<p>${fmt(p)}</p>`).join("")}
              ${s.rule ? `<p class="about__rule">${fmt(s.rule)}</p>` : ""}
              ${(s.facts || []).length ? `<ul class="factcard mono">${s.facts.map((f) => `<li><span class="factcard__ico">${esc(f.icon)}</span><span><b>${fmt(f.title)}</b>${f.sub ? `<small>${esc(f.sub)}</small>` : ""}</span></li>`).join("")}</ul>` : ""}
            </div>
            ${personal(c) && (c.identity || {}).aboutPortrait ? `<figure class="funnel funnel--photo reveal">
              ${s.watermark ? `<span class="ghost ghost--figure" aria-hidden="true">${esc(s.watermark)}</span>` : ""}
              <img class="funnel__img" src="${esc(safeUrl(c.identity.aboutPortrait))}" alt="" loading="lazy">
              ${(d.callouts || []).slice(0, 4).map((t, i) => `<span class="callout callout--${i} mono">${esc(t)}</span>`).join("")}
            </figure>` : `<figure class="funnel reveal" aria-label="${esc(layers.join(", "))}">
              ${s.watermark ? `<span class="ghost ghost--figure" aria-hidden="true">${esc(s.watermark)}</span>` : ""}
              <div class="funnel__stack">
                ${layers.map((l, i) => `<div class="funnel__layer" style="--w:${100 - i * step}%"><span>${esc(l)}</span></div>`).join("")}
                <div class="funnel__drip"></div>
              </div>
              ${(d.callouts || []).slice(0, 4).map((t, i) => `<span class="callout callout--${i} mono">${esc(t)}</span>`).join("")}
            </figure>`}
          </div>
        </div>
      </section>`;
  }

  function stackIconImg(slug, label, cls = "") {
    const clean = String(slug || "").toLowerCase().replace(/[^a-z0-9]/g, "");
    if (!clean) return "";
    return `<img class="${esc(cls)}" src="/assets/img/stack/${clean}.svg" alt="${esc(label || clean)}" loading="lazy">`;
  }

  function stackDetailMarkup(item, groupLabel) {
    if (!item) return "";
    return `
      <span class="stackdetail__icon">${stackIconImg(item.slug, item.name)}</span>
      <span class="stackdetail__copy">
        <span class="stackdetail__kicker mono">${esc(groupLabel)} / ${esc(item.use)}</span>
        <b>${esc(item.name)}</b>
        <span>${esc(item.detail)}</span>
      </span>`;
  }

  function renderStack(c) {
    const s = c.sections.stack, items = visible(c.stack), groups = visible(c.stackGroups);
    if (!s || !items.length) return "";
    const groupLabels = Object.fromEntries(groups.map((g) => [g.id, g.label]));
    const initial = items.find((x) => x.slug === "react") || items[0];
    const orbitItems = items.slice(0, 10);
    const orbitStep = orbitItems.length ? 360 / orbitItems.length : 0;
    return `
      <section class="sec sec--dark stacksec" id="stack">
        <div class="wrap">
          ${head(s)}
          <div class="stacklab reveal">
            <div class="stackvisual" aria-hidden="true">
              <span class="stackvisual__ring stackvisual__ring--outer"></span>
              <span class="stackvisual__ring stackvisual__ring--inner"></span>
              <span class="stackvisual__scan"></span>
              <span class="stackvisual__core"><img src="/assets/img/fire-emblem.webp" alt="" loading="lazy"></span>
              ${orbitItems.map((x, i) => `<span class="orbitpos" style="--a:${(i * orbitStep).toFixed(2)}deg;--d:${(2.6 + (i % 5) * .32).toFixed(2)}s"><span class="orbitpos__in">${stackIconImg(x.slug, x.name)}</span></span>`).join("")}
            </div>
            <div class="stackpanel">
              <div class="stackfilter mono" role="group" aria-label="Filter technologies">
                <button type="button" class="is-active" data-stack-filter="all" aria-pressed="true">All <span>${items.length}</span></button>
                ${groups.map((g) => `<button type="button" data-stack-filter="${esc(g.id)}" aria-pressed="false">${esc(g.label)}</button>`).join("")}
              </div>
              <div class="stackgrid">
                ${items.map((x) => `<button type="button" class="stackcard${x.slug === initial.slug ? " is-selected" : ""}" data-slug="${esc(x.slug)}" data-group="${esc(x.group)}" data-grouplabel="${esc(groupLabels[x.group] || x.group)}" data-name="${esc(x.name)}" data-use="${esc(x.use)}" data-detail="${esc(x.detail)}" aria-pressed="${x.slug === initial.slug ? "true" : "false"}" aria-label="Show ${esc(x.name)} details">
                  <span class="stackcard__icon">${stackIconImg(x.slug, x.name)}</span>
                  <span class="stackcard__name">${esc(x.name)}</span>
                  <span class="stackcard__use mono">${esc(x.use)}</span>
                </button>`).join("")}
              </div>
              <div class="stackdetail" id="stack-detail" aria-live="polite">${stackDetailMarkup(initial, groupLabels[initial.group] || initial.group)}</div>
            </div>
          </div>
        </div>
      </section>`;
  }

  function bindStack() {
    const rootEl = $("#stack");
    if (!rootEl) return;
    const filterButtons = $$("[data-stack-filter]", rootEl);
    const cards = $$(".stackcard", rootEl);
    const detail = $("#stack-detail", rootEl);

    const setDetail = (card) => {
      cards.forEach((x) => {
        const active = x === card;
        x.classList.toggle("is-selected", active);
        x.setAttribute("aria-pressed", active ? "true" : "false");
      });
      if (!detail) return;
      const item = {
        slug: card.dataset.slug,
        name: card.dataset.name,
        use: card.dataset.use,
        detail: card.dataset.detail
      };
      detail.innerHTML = stackDetailMarkup(item, card.dataset.grouplabel || card.dataset.group || "stack");
    };

    filterButtons.forEach((btn) => btn.addEventListener("click", () => {
      const filter = btn.dataset.stackFilter || "all";
      filterButtons.forEach((x) => {
        const active = x === btn;
        x.classList.toggle("is-active", active);
        x.setAttribute("aria-pressed", active ? "true" : "false");
      });
      cards.forEach((card) => {
        const match = filter === "all" || card.dataset.group === filter;
        card.classList.toggle("is-dimmed", !match);
      });
    }));

    cards.forEach((card) => {
      card.addEventListener("click", () => setDetail(card));
      if (window.matchMedia("(pointer: fine)").matches) {
        card.addEventListener("pointermove", (e) => {
          const r = card.getBoundingClientRect();
          card.style.setProperty("--mx", `${e.clientX - r.left}px`);
          card.style.setProperty("--my", `${e.clientY - r.top}px`);
        });
      }
    });
  }

  function renderServices(c) {
    const s = c.sections.services;
    return `
      <section class="sec sec--dark" id="services">
        <div class="wrap">
          ${head(s)}
          <div class="services">
            ${visible(c.services).map((x) => `
              <article class="scard reveal">
                <h3>${x.script ? `<span class="scard__script">${esc(x.script)}</span>` : ""}${esc(x.title)}</h3>
                <p class="scard__hook">${fmt(x.hook)}</p>
                <p class="scard__body">${fmt(x.body)}</p>
                ${x.tags ? `<span class="chip mono">${esc(x.tags)}</span>` : ""}
              </article>`).join("")}
          </div>
        </div>
      </section>`;
  }

  function renderProcess(c) {
    const s = c.sections.process;
    return `
      <section class="sec sec--light" id="process">
        <div class="wrap">
          ${head(s)}
          <ol class="steps" id="steps">
            <span class="steps__track"><span class="steps__fill"></span><span class="steps__dot"></span></span>
            ${visible(c.process).map((p, i) => `
              <li class="step reveal">
                <span class="step__num">${pad(i + 1)}</span>
                <div><h3>${esc(p.title)}</h3><p class="step__hook">${fmt(p.hook)}</p><p class="step__body">${fmt(p.body)}</p></div>
              </li>`).join("")}
          </ol>
        </div>
      </section>`;
  }

  function renderProof(c) {
    const s = c.sections.proof, T = visible(c.testimonials), S = visible(c.stats);
    return `
      <section class="sec sec--dark" id="proof">
        <div class="wrap">
          ${head(s)}
          ${T.length ? `
          <div class="carousel" aria-roledescription="carousel">
            <div class="carousel__stage" id="carousel-stage">
              ${T.map((t) => `
                <figure class="tcard">
                  <span class="tcard__q" aria-hidden="true">“</span>
                  <blockquote>${fmt(t.quote)}</blockquote>
                  <figcaption class="mono"><b>${esc(t.who)}</b><span>${esc(t.niche)}</span><em>${esc(t.result)}</em></figcaption>
                </figure>`).join("")}
            </div>
            ${T.length > 1 ? `
            <div class="carousel__nav">
              <button class="carousel__btn" id="prev" type="button" aria-label="Previous testimonial">←</button>
              <p class="carousel__count mono"><b id="c-index">01</b> / <span>${pad(T.length)}</span></p>
              <button class="carousel__btn" id="next" type="button" aria-label="Next testimonial">→</button>
            </div>` : ""}
          </div>` : ""}
          <div class="stats">
            ${S.map((x) => `
              <div class="stat reveal">
                <p class="stat__num" data-to="${Number(x.value) || 0}" data-pre="${esc(x.prefix)}" data-suf="${esc(x.suffix)}">${esc(x.prefix)}0${esc(x.suffix)}</p>
                <h3>${fmt(x.label)}</h3>
                <p class="stat__sub">${fmt(x.sub)}</p>
              </div>`).join("")}
          </div>
        </div>
      </section>`;
  }

  function renderContact(c) {
    const s = c.sections.contact, t = s.ticket || {}, btn = s.button || {}, f = c.sections.footer || {}, b = c.brand || {};
    const fill = (str) => String(str || "").replace(/\{year\}/g, new Date().getFullYear()).replace(/\{alias\}/g, personal(c) && (c.identity || {}).realName ? plain(c.identity.realName) : plain(b.alias));
    const url = safeUrl(btn.url);
    const ext = /^https?:/.test(url);
    const links = visible(b.links).filter((l) => safeUrl(l.url) !== "#");
    return `
      <section class="sec sec--cream sec--grid cta${personal(c) && (c.identity || {}).contactPortrait ? " cta--portrait" : ""}" id="contact">
        ${s.watermark ? `<span class="ghost ghost--top" aria-hidden="true">${esc(s.watermark)}</span>` : ""}
        <div class="wrap cta__grid">
          <div class="cta__copy">
            <h2 class="h2 reveal">${fmt(s.title)}</h2>
            ${s.lede ? `<p class="lede reveal">${fmt(s.lede)}</p>` : ""}
            <a class="btn" href="${btn.action === "link" ? esc(url) : "#contact-form"}"${btn.action === "link" ? (ext ? ' target="_blank" rel="noopener"' : "") : ' data-open-form'}>
              <span class="btn__label">${esc(btn.label)} <span aria-hidden="true">⟶</span></span>
              ${btn.sublabel ? `<small>${esc(btn.sublabel)}</small>` : ""}
            </a>
            ${s.tags ? `<p class="cta__tags mono">${esc(s.tags)}</p>` : ""}
            ${s.avail ? `<p class="cta__avail">${esc(s.avail)}</p>` : ""}
            ${personal(c) ? (() => { const cs = visible((c.identity || {}).contacts).filter((x) => x.value || x.url); return cs.length ? `<ul class="contacts mono">${cs.map((x) => `<li><span>${esc(x.label)}</span>${safeContact(x.url) !== "#" ? `<a href="${esc(safeContact(x.url))}"${/^https?:/.test(x.url) ? ' target="_blank" rel="noopener me"' : ""}>${esc(x.value || x.url)}</a>` : `<b>${esc(x.value)}</b>`}</li>`).join("")}</ul>` : ""; })() : ""}
          </div>
          ${personal(c) && (c.identity || {}).contactPortrait ? portrait(c.identity.contactPortrait, "portrait--cta reveal", "") : `<div class="ticket reveal" aria-hidden="true">
            <div class="ticket__head mono"><span class="dot"></span> ${esc(t.fileNo)} <span>${esc(t.label)}</span></div>
            <dl class="ticket__rows mono">
              ${(t.rows || []).map((r) => `<div><dt>${esc(r.k)}</dt><dd class="${r.v ? "" : "blank"}">${esc(r.v)}</dd></div>`).join("")}
              ${t.status ? `<div><dt>STATUS</dt><dd class="hot">${esc(t.status)}</dd></div>` : ""}
            </dl>
            <div class="ticket__perf"></div>
            <p class="ticket__foot mono">${esc(t.foot)}</p>
          </div>`}
        </div>
        <footer class="footer">
          <p>${fmt(fill(f.line1))}</p>
          <p>${fmt(fill(f.line2))}</p>
          ${links.length ? `<p class="footer__links mono">${links.map((l) => `<a href="${esc(safeUrl(l.url))}" target="_blank" rel="noopener me">${esc(l.label)}</a>`).join("")}</p>` : ""}
        </footer>
      </section>`;
  }

  /* ---------- interactions (re-bound after every render) ---------- */
  let carouselTimer = null;
  let io = null;

  function bind(c) {
    // project folder fades + cursor
    const host = $("#projects"), shell = $(".folder__shell"), cursor = $("#cursor");
    if (host && shell) {
      const upd = () => {
        shell.classList.toggle("at-top", host.scrollTop < 8);
        shell.classList.toggle("at-end", host.scrollTop + host.clientHeight >= host.scrollHeight - 8);
      };
      host.addEventListener("scroll", upd, { passive: true });
      upd();
      if (window.matchMedia("(pointer: fine)").matches) {
        host.addEventListener("pointermove", (e) => {
          const card = e.target.closest(".pcard");
          cursor.classList.toggle("is-on", !!card);
          if (card) cursor.textContent = card.dataset.link === "1" ? "View project ↗" : "Case study soon";
          cursor.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
        });
        host.addEventListener("pointerleave", () => cursor.classList.remove("is-on"));
      }
    }

    // carousel
    clearInterval(carouselTimer);
    const stage = $("#carousel-stage");
    if (stage) {
      const cards = $$(".tcard", stage), n = cards.length;
      let i = 0;
      const render = () => {
        cards.forEach((el, k) => {
          const rel = (k - i + n) % n;
          el.className = "tcard" + (rel === 0 ? " is-active" : n > 1 && rel === 1 ? " is-next" : n > 2 && rel === n - 1 ? " is-prev" : "");
          el.setAttribute("aria-hidden", rel === 0 ? "false" : "true");
        });
        const idx = $("#c-index"); if (idx) idx.textContent = pad(i + 1);
      };
      const restart = () => { clearInterval(carouselTimer); if (!reduceMotion && n > 1) carouselTimer = setInterval(() => { i = (i + 1) % n; render(); }, 6000); };
      const go = (d) => { i = (i + d + n) % n; render(); restart(); };
      $("#prev")?.addEventListener("click", () => go(-1));
      $("#next")?.addEventListener("click", () => go(1));
      stage.addEventListener("click", (e) => {
        const el = e.target.closest(".tcard");
        if (el?.classList.contains("is-next")) go(1);
        if (el?.classList.contains("is-prev")) go(-1);
      });
      let x0 = null;
      stage.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
      stage.addEventListener("touchend", (e) => {
        if (x0 == null) return;
        const dx = e.changedTouches[0].clientX - x0;
        if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
        x0 = null;
      });
      render(); restart();
    }

    bindStack();

    // reveal + count-ups
    io?.disconnect();
    io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        en.target.classList.add("is-in");
        const num = en.target.querySelector(".stat__num");
        if (num) countUp(num);
        io.unobserve(en.target);
      });
    }, { threshold: 0.15 });
    $$(".reveal").forEach((el) => io.observe(el));
    timeline();
  }

  function countUp(el) {
    const to = +el.dataset.to, pre = el.dataset.pre, suf = el.dataset.suf;
    if (reduceMotion) { el.textContent = pre + to + suf; return; }
    const dur = to < 10 ? 1100 : 2000, t0 = performance.now();
    (function tick(now) {
      const p = Math.min(1, (now - t0) / dur);
      el.textContent = pre + Math.floor((1 - Math.pow(1 - p, 3)) * to) + suf;
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
  }

  function archiveRail() {
    if (reduceMotion) return;
    const shell = $(".folder__shell");
    if (!shell) return;
    const r = shell.getBoundingClientRect(), mid = window.innerHeight * 0.62;
    const p = Math.min(1, Math.max(0, (mid - r.top) / r.height));
    shell.style.setProperty("--rail-y", `${(p * 194).toFixed(1)}%`);
  }

  function timeline() {
    archiveRail();
    const steps = $("#steps");
    if (!steps) return;
    const r = steps.getBoundingClientRect(), mid = window.innerHeight * 0.55;
    const p = Math.min(1, Math.max(0, (mid - r.top) / r.height));
    $(".steps__fill", steps).style.transform = `scaleY(${p})`;
    $(".steps__dot", steps).style.top = `${p * 100}%`;
    $$(".step", steps).forEach((li) => li.classList.toggle("is-active", li.getBoundingClientRect().top < mid));
  }
  let ticking = false;
  window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { timeline(); ticking = false; }); } }, { passive: true });

  /* ---------- gate + audio (once per page load) ---------- */
  let gateDone = false;
  function gate(c) {
    if (gateDone) return;
    gateDone = true;
    const g = c.gate || {}, el = $("#gate"), audio = $("#audio"), card = $("#music");
    // music: "synth" = generated live (soundtrack.js), "file" = uploaded audio, "off"
    const src = safeUrl(g.audioSrc);
    const mode = g.music || (src !== "#" ? "file" : "off");
    let player = null;
    if (mode === "file" && src !== "#") {
      audio.src = src; audio.preload = "auto"; audio.volume = Math.min(1, Math.max(0, g.volume ?? 0.6));
      player = { play: () => audio.play(), pause: () => audio.pause(), get playing() { return !audio.paused; } };
    } else if (mode === "synth" && window.VFSynth) {
      player = window.VFSynth.create({ volume: g.volume ?? 0.5 });
    }

    if (player) {
      const title = g.trackTitle || (mode === "synth" ? "Ember Drift (generated)" : decodeURIComponent(src.split("/").pop() || "").replace(/-[A-Za-z0-9]{20,}(?=\.)/, "").replace(/^\d+-/, "").replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").replace(/\s+\d{3,}$/, "").trim());
      card.innerHTML = `
        <span class="music__btn" aria-hidden="true"><i class="music__play"></i><i class="music__pause"></i></span>
        <span class="music__meta"><small>${esc(g.trackLabel || "PORTFOLIO SOUNDTRACK")}</small><b id="music-status">TAP TO PLAY</b><em class="music__title">${esc(title)}</em></span>
        <span class="music__eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        <span class="music__bar" aria-hidden="true"><i id="music-progress"></i></span>`;
      card.hidden = false;
    }
    const status = () => $("#music-status");
    let userPaused = false;
    try { userPaused = localStorage.getItem("vf-music-off") === "1"; } catch (e) { /* storage blocked */ }
    const setState = (state) => {
      card.classList.toggle("is-playing", state === "playing");
      card.classList.toggle("is-loading", state === "loading");
      const st = status(); if (st) st.textContent = { playing: "NOW PLAYING", loading: "LOADING…", paused: "PAUSED", blocked: "TAP TO PLAY" }[state];
      card.setAttribute("aria-label", state === "playing" ? "Pause soundtrack" : "Play soundtrack");
    };
    const play = () => {
      if (!player) return Promise.resolve(false);
      setState("loading");
      return Promise.resolve(player.play()).then(() => { setState("playing"); return true; }).catch(() => { setState("blocked"); return false; });
    };
    if (mode === "file") {
      audio.addEventListener("waiting", () => !audio.paused && setState("loading"));
      audio.addEventListener("playing", () => setState("playing"));
      audio.addEventListener("timeupdate", () => { const b = $("#music-progress"); if (b && audio.duration) b.style.width = `${(audio.currentTime / audio.duration) * 100}%`; });
      audio.addEventListener("error", () => { const st = status(); if (st) st.textContent = "AUDIO ERROR"; });
    }
    card.addEventListener("click", (e) => {
      e.stopPropagation();
      if (player?.playing) { player.pause(); setState("paused"); userPaused = true; try { localStorage.setItem("vf-music-off", "1"); } catch (_) {} }
      else { userPaused = false; try { localStorage.removeItem("vf-music-off"); } catch (_) {} play(); }
    });

    // Browsers block sound until the visitor interacts. Try right away; if blocked,
    // start on the first click / tap / key press anywhere (unless they paused it before).
    const armFirstGesture = () => {
      const go = () => { ["pointerdown", "keydown", "touchstart"].forEach((t) => window.removeEventListener(t, go, true)); if (!userPaused && !player.playing) play(); };
      ["pointerdown", "keydown", "touchstart"].forEach((t) => window.addEventListener(t, go, { capture: true, once: true }));
    };

    let seen = false;
    try { seen = sessionStorage.getItem("vf-gate") === "1"; } catch (e) { /* storage blocked */ }
    const showGate = g.enabled && !seen && !isPreview;
    if (player && !isPreview && !showGate) {
      if (userPaused) setState("paused"); else play().then((ok) => { if (!ok) armFirstGesture(); });
    }
    if (!showGate) return;
    el.hidden = false;
    document.documentElement.classList.add("is-locked");
    $("#gate-enter").focus();
    $("#gate-enter").addEventListener("click", () => {
      try { sessionStorage.setItem("vf-gate", "1"); } catch (e) { /* ignore */ }
      el.classList.add("is-leaving");
      document.documentElement.classList.remove("is-locked");
      if (player && !userPaused) play();
      setTimeout(() => { el.hidden = true; }, reduceMotion ? 0 : 700);
    });
  }

  /* ---------- main render ---------- */
  function render(c) {
    c.sections = c.sections || {};
    const colors = applyTheme(c.theme);
    if (c.seo?.title) document.title = plain(c.seo.title);
    if (c.seo?.description) $('meta[name="description"]')?.setAttribute("content", c.seo.description);
    renderGate(c);
    renderHero(c, colors);
    const b = c.brand || {}, name = b.logoText || plain(b.alias);
    window.VF_SET_FAVICON?.(b.logo || {}, colors, name);
    if (!isPreview) window.VF_BOOT?.save(colors, b.logo || {}, name);
    const bm = $("#boot-mark"); if (bm) bm.innerHTML = markHTML(b, colors);
    const order = [["work", renderWork], ["about", renderAbout], ["stack", renderStack], ["services", renderServices], ["process", renderProcess], ["proof", renderProof], ["contact", renderContact]];
    $("#main").innerHTML = order.filter(([k]) => c.sections[k] && c.sections[k].show !== false).map(([, fn]) => fn(c)).join("");
    bind(c);
    gate(c);
    chatbot(c);
    $("#boot").classList.add("is-done");
  }

  // Chat widget (CMS → Chatbot). Same script other sites embed; here it follows the page theme.
  function chatbot(c) {
    if (isPreview || !c.chat || !c.chat.enabled || c.chat.showOnPortfolio === false || window.__vfChat) return;
    const s = document.createElement("script");
    s.src = "/embed/chat.js"; s.defer = true;
    s.dataset.theme = "site"; s.dataset.source = "portfolio";
    // sit above the soundtrack card instead of covering it
    const card = $(".music");
    if (card && card.getBoundingClientRect().height > 0) { const lift = Math.round(innerHeight - card.getBoundingClientRect().top + 12); s.dataset.bottom = lift; s.dataset.bottomMobile = lift; }
    document.body.appendChild(s);
  }
  // Preview: the CMS posts drafts here (same origin only).
  if (isPreview) {
    document.body.insertAdjacentHTML("beforeend", '<div class="preview-badge">PREVIEW · NOT SAVED</div>');
    window.addEventListener("message", (e) => {
      if (e.origin !== location.origin || !e.data || e.data.type !== "vf-preview") return;
      const y = window.scrollY;
      render(e.data.content);
      window.scrollTo(0, y);
    });
    window.parent?.postMessage({ type: "vf-preview-ready" }, location.origin);
  }

  fetch("/content.json", { headers: { Accept: "application/json" } })
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(render)
    .catch((err) => {
      console.error(err);
      $("#boot").innerHTML = '<p class="boot__err">Couldn\'t load the portfolio content. Refresh to try again.</p>';
    });
})();
