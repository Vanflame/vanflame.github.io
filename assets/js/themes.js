/* Theme presets, shared by the site and the CMS (Theme panel).
   Every color on the site is derived from these 10 tokens, including the
   watermark words, glows, gradients and the mosaic face. */
window.VF_THEMES = {
  flame: {
    label: "Flame (Vanflame)",
    colors: { ink: "#120c0a", paper: "#ffffff", cream: "#fdf6f1", dark: "#0b0706", accent: "#d93a00", accent2: "#ff5a1f", hot: "#ff8a00", glow: "#ffc247", muted: "#a39890", ok: "#39ff70" }
  },
  crimson: {
    label: "Crimson (reference)",
    colors: { ink: "#171413", paper: "#ffffff", cream: "#fbf8f7", dark: "#000000", accent: "#920000", accent2: "#a90000", hot: "#dd0000", glow: "#ff4d4d", muted: "#9d9996", ok: "#39ff70" }
  },
  blueflame: {
    label: "Blue flame",
    colors: { ink: "#0b0f17", paper: "#ffffff", cream: "#f4f7fb", dark: "#05070b", accent: "#0047ff", accent2: "#1f6bff", hot: "#00b4ff", glow: "#7fe3ff", muted: "#8e98a8", ok: "#39ff70" }
  },
  toxic: {
    label: "Toxic",
    colors: { ink: "#0c110c", paper: "#ffffff", cream: "#f5f9f2", dark: "#050805", accent: "#1f8f00", accent2: "#34b800", hot: "#6fe82a", glow: "#d4ff6b", muted: "#94a08e", ok: "#39ff70" }
  },
  violet: {
    label: "Violet",
    colors: { ink: "#120d18", paper: "#ffffff", cream: "#f8f5fb", dark: "#07040a", accent: "#6a00d9", accent2: "#8a2bff", hot: "#c13bff", glow: "#ff7ae0", muted: "#9d93a8", ok: "#39ff70" }
  },
  gold: {
    label: "Gold",
    colors: { ink: "#13110c", paper: "#ffffff", cream: "#fbf8f0", dark: "#080704", accent: "#a87400", accent2: "#c98f00", hot: "#ffb300", glow: "#ffe08a", muted: "#a39e8f", ok: "#39ff70" }
  }
};

window.VF_TOKEN_INFO = {
  ink: "Dark section background",
  paper: "Light sections (hero, process, cards)",
  cream: "Soft light sections (about, contact)",
  dark: "Text on light + black UI",
  accent: "Primary brand color: big numbers, headline accents",
  accent2: "Accent on dark backgrounds, folder tab",
  hot: "Highlights, dots, active states",
  glow: "End of gradients, ember sparks",
  muted: "Secondary text",
  ok: "\"Available\" status dot"
};
