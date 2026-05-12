(function () {
  const html = document.documentElement;
  const ACTIVE_CLASS = "pickprompt-active";

  if (html.classList.contains(ACTIVE_CLASS)) {
    deactivate();
    return;
  }
  activate();

  function activate() {
    html.classList.add(ACTIVE_CLASS);
    ensureBanner();
    ensureOverlay();
    document.addEventListener("mousemove", onMouseMove, true);
    document.addEventListener("keydown", onKeyDown, true);
  }

  function deactivate() {
    html.classList.remove(ACTIVE_CLASS);
    removeBanner();
    removeOverlay();
    document.removeEventListener("mousemove", onMouseMove, true);
    document.removeEventListener("keydown", onKeyDown, true);
  }

  // ── Banner ────────────────────────────────────────────────────────────────

  function ensureBanner() {
    if (document.getElementById("pickprompt-banner")) return;
    const banner = document.createElement("div");
    banner.id = "pickprompt-banner";
    banner.textContent = "PickPrompt: selection mode ON · click any element · Esc to exit";
    document.body.appendChild(banner);
  }

  function removeBanner() {
    const el = document.getElementById("pickprompt-banner");
    if (el) el.remove();
  }

  // ── Overlay (Approach A: floating div, not mutating page DOM) ─────────────

  function ensureOverlay() {
    if (document.getElementById("pickprompt-overlay")) return;
    const overlay = document.createElement("div");
    overlay.id = "pickprompt-overlay";
    document.body.appendChild(overlay);
  }

  function removeOverlay() {
    const el = document.getElementById("pickprompt-overlay");
    if (el) el.remove();
  }

  function positionOverlay(el) {
    const overlay = document.getElementById("pickprompt-overlay");
    if (!overlay) return;
    const rect = el.getBoundingClientRect();
    overlay.style.display = "block";
    overlay.style.top = rect.top + "px";
    overlay.style.left = rect.left + "px";
    overlay.style.width = rect.width + "px";
    overlay.style.height = rect.height + "px";
  }

  function hideOverlay() {
    const overlay = document.getElementById("pickprompt-overlay");
    if (overlay) overlay.style.display = "none";
  }

  // ── Event handlers ────────────────────────────────────────────────────────

  let rafPending = false;

  function onMouseMove(e) {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      if (!el || isPickPromptNode(el) || el === document.body || el === document.documentElement) {
        hideOverlay();
        return;
      }
      positionOverlay(el);
    });
  }

  function onKeyDown(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      deactivate();
    }
  }

  function isPickPromptNode(el) {
    return el.id && el.id.startsWith("pickprompt-");
  }
})();
