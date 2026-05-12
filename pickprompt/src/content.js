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
    document.addEventListener("keydown", onKeyDown, true);
  }

  function deactivate() {
    html.classList.remove(ACTIVE_CLASS);
    removeBanner();
    document.removeEventListener("keydown", onKeyDown, true);
  }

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

  function onKeyDown(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      deactivate();
    }
  }
})();
