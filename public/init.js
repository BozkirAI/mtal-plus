(function () {
  try {
    var preset = localStorage.getItem("mtal-theme-preset");
    var osDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    var darkPresets = {
      "bw-dark": "#09090b",
      midnight: "#0b1120",
      terminal: "#07100a",
      nordic: "#111821",
      forest: "#0c1712",
      amber: "#14100b",
    };
    var lightPresets = {
      "bw-light": "#ffffff",
      paper: "#f7f4ec",
      latte: "#f5eee6",
      slate: "#f1f5f9",
    };
    var validPreset =
      darkPresets[preset] || lightPresets[preset]
        ? preset
        : osDark
          ? "bw-dark"
          : "bw-light";
    var isDark = Boolean(darkPresets[validPreset]);
    var root = document.documentElement;
    root.dataset.theme = isDark ? "dark" : "light";
    root.dataset.preset = validPreset;

    var schemeMeta = document.querySelector('meta[name="color-scheme"]');
    if (schemeMeta) {
      schemeMeta.setAttribute("content", isDark ? "dark" : "light");
    }
    var themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) {
      themeMeta.setAttribute(
        "content",
        darkPresets[validPreset] || lightPresets[validPreset]
      );
    }

    var motionPref = localStorage.getItem("mtal-animation-mode");
    if (motionPref !== "animated" && motionPref !== "none") {
      motionPref = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "none"
        : "animated";
    }
    root.dataset.motion = motionPref;
    root.dataset.animations = motionPref === "none" ? "off" : "on";
  } catch (e) {}
})();
