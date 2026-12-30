/* Follow the light or dark style chosen in Cockpit's menu, as its own pages do. */
"use strict";
(() => {
    const system = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = choice => {
        let style = choice;
        if (!style) { try { style = localStorage.getItem("shell:style"); } catch (e) { /* no storage: follow the system */ } }
        document.documentElement.classList.toggle("pf-v6-theme-dark", style === "dark" || (style !== "light" && system.matches));
    };
    window.addEventListener("storage", e => { if (e.key === "shell:style") apply(); });
    window.addEventListener("cockpit-style", e => apply(e.detail && e.detail.style));
    system.addEventListener("change", () => apply());
    apply();
})();
