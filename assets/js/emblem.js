/* =========================================================
   Emblems + early theme boot, shared by the site and the CMS.

   VF_EMBLEMS[id].svg(colors, letter) → SVG markup drawn in the theme's
   colors (accent → hot → glow, cut-outs in ink). Used for the logo,
   loading screen, CMS header and the favicon.

   VF_BOOT: caches the last theme + logo in localStorage and applies it
   before first paint, so a non-flame theme never flashes orange.
   ========================================================= */
(function () {
  "use strict";
  let uid = 0;
  const grad = (id, c) =>
    `<defs><linearGradient id="${id}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${c.accent}"/><stop offset=".55" stop-color="${c.hot}"/><stop offset="1" stop-color="${c.glow}"/></linearGradient></defs>`;
  const wrap = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" aria-hidden="true">${inner}</svg>`;

  // hue of a hex color (0–360), used to re-tint the photographic fire to the theme
  const hueOf = (hex) => {
    let h = String(hex || "#d93a00").replace("#", ""); if (h.length <= 4) h = h.split("").map((x) => x + x).join("");
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (!d) return 0;
    const v = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (v * 60 + 360) % 360;
  };
  const FIRE_SRC = "/assets/img/fire-emblem.webp", FIRE_HUE = 20; // the photo's native hue
  const fireShift = (c) => Math.round(hueOf(c.accent) - FIRE_HUE);
  window.VF_FIRE = { src: FIRE_SRC, shift: fireShift };

  window.VF_EMBLEMS = {
    realfire: {
      label: "Real fire (HDR)",
      svg: (c, L) => {
        const f = "vff" + uid++, sh = fireShift(c);
        return wrap(`<defs><filter id="${f}" x="0" y="0" width="1" height="1"><feColorMatrix type="hueRotate" values="${sh}"/></filter></defs>`
          + `<image href="${FIRE_SRC}" x="0" y="0" width="48" height="48" preserveAspectRatio="xMidYMid meet"${sh ? ` filter="url(#${f})"` : ""}/>`
          + `<text x="24" y="40" text-anchor="middle" font-family="Anton,Impact,Arial Black,sans-serif" font-size="19" fill="${c.ink}" fill-opacity=".9" stroke="${c.glow}" stroke-opacity=".35" stroke-width=".6">${L}</text>`);
      },
    },
    vflame: {
      label: "V-flame (Vanflame mark)",
      svg: (c) => { const g = "vfg" + uid++; return wrap(`${grad(g, c)}<path fill="url(#${g})" d="M24 3c3 8 13.5 12.5 13.5 25.5C37.5 37.6 31.4 45 24 45S10.5 37.6 10.5 28.5c0-7.4 4.4-11.2 6.6-17.2 1.2 5.6 3.2 8.5 6 9.6-1.7-6.2-.6-12.4.9-17.9z"/><path fill="${c.ink}" d="M15.5 22.5h4.6L24 31.8l3.9-9.3h4.6L24 41z"/>`); },
    },
    flame: {
      label: "Flame drop",
      svg: (c) => { const g = "vfg" + uid++; return wrap(`${grad(g, c)}<path fill="url(#${g})" d="M25 4c2.5 9.5 13 14 13 27a14 14 0 0 1-28 0c0-7.5 4-11.5 7-14.5 0 5 2 8 5 9.2C20 18 22.6 10.8 25 4z"/><path fill="${c.ink}" opacity=".5" d="M24.5 30c1.2 4 6 5.8 6 10.5a6.5 6.5 0 0 1-13 0c0-3 2-5 3.2-6 0 2 1 3.2 2.2 4-.4-3 .3-6 1.6-8.5z"/>`); },
    },
    shield: {
      label: "Ember shield",
      svg: (c, L) => { const g = "vfg" + uid++; return wrap(`${grad(g, c)}<path fill="url(#${g})" d="M24 3l17 6v13.5C41 33.6 33.7 42 24 45 14.3 42 7 33.6 7 22.5V9z"/><text x="24" y="31" text-anchor="middle" font-family="Anton,Impact,Arial Black,sans-serif" font-size="21" fill="${c.ink}">${L}</text>`); },
    },
    monogram: {
      label: "Monogram tile",
      svg: (c, L) => { const g = "vfg" + uid++; return wrap(`${grad(g, c)}<rect x="4" y="4" width="40" height="40" rx="11" fill="url(#${g})"/><text x="24" y="33" text-anchor="middle" font-family="Anton,Impact,Arial Black,sans-serif" font-size="25" fill="${c.ink}">${L}</text>`); },
    },
    ember: {
      label: "Ember ring",
      svg: (c) => { const g = "vfg" + uid++; return wrap(`${grad(g, c)}<circle cx="24" cy="24" r="17" fill="none" stroke="url(#${g})" stroke-width="5"/><circle cx="24" cy="24" r="7.5" fill="url(#${g})"/><circle cx="36" cy="10" r="3.2" fill="${c.glow}"/>`); },
    },
  };

  const DEFAULT = { accent: "#d93a00", hot: "#ff8a00", glow: "#ffc247", ink: "#120c0a" };
  const letterOf = (s) => (String(s || "V").replace(/[^A-Za-z0-9]/g, "")[0] || "V").toUpperCase();

  /** SVG markup for a logo config ({ emblem, image }), or "" for text-only / image. */
  window.VF_EMBLEM_SVG = (logo = {}, colors = {}, name = "") => {
    const e = window.VF_EMBLEMS[logo.emblem] || window.VF_EMBLEMS.vflame;
    return e.svg({ ...DEFAULT, ...colors }, letterOf(name));
  };

  /** Point the favicon at the current emblem (or uploaded logo image). */
  window.VF_SET_FAVICON = (logo = {}, colors = {}, name = "") => {
    let href;
    if (logo.mode === "image" && logo.image) href = logo.image;
    else if (logo.mode === "text") return;
    else if (logo.emblem === "realfire") {
      const img = new Image();
      img.onload = () => {
        const cv = document.createElement("canvas"); cv.width = cv.height = 64;
        const x = cv.getContext("2d"), col = { ...DEFAULT, ...colors };
        x.filter = `hue-rotate(${fireShift(col)}deg)`; x.drawImage(img, 0, 0, 64, 64); x.filter = "none";
        x.font = "26px Anton, Impact, sans-serif"; x.textAlign = "center"; x.fillStyle = col.ink; x.fillText(letterOf(name), 32, 54);
        window.VF_SET_FAVICON({ mode: "image", image: cv.toDataURL("image/png") });
      };
      img.src = FIRE_SRC;
      return;
    }
    else href = "data:image/svg+xml," + encodeURIComponent(window.VF_EMBLEM_SVG(logo, colors, name).replace('aria-hidden="true"', ""));
    let link = document.querySelector('link[rel="icon"]');
    if (!link) { link = document.createElement("link"); link.rel = "icon"; document.head.appendChild(link); }
    link.type = href.startsWith("data:") ? "image/svg+xml" : "";
    link.href = href;
  };

  const VARS = { ink: "--ink", paper: "--paper", cream: "--cream", dark: "--dark", accent: "--accent", accent2: "--accent-2", hot: "--hot", glow: "--glow", muted: "--muted", ok: "--ok" };
  const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
  window.VF_BOOT = {
    save(colors, logo, name) {
      try { localStorage.setItem("vf-boot", JSON.stringify({ colors, logo, name })); } catch (e) { /* storage blocked */ }
    },
    load() {
      try { return JSON.parse(localStorage.getItem("vf-boot") || "null"); } catch (e) { return null; }
    },
    applyVars(colors, root = document.documentElement) {
      for (const [k, v] of Object.entries(VARS)) if (HEX.test(colors[k] || "")) root.style.setProperty(v, colors[k]);
    },
  };

  // Early boot: runs synchronously from <head>, before the body paints.
  const cached = window.VF_BOOT.load();
  if (cached && cached.colors) {
    window.VF_BOOT.applyVars(cached.colors);
    window.VF_SET_FAVICON(cached.logo || {}, cached.colors, cached.name);
  }
})();
