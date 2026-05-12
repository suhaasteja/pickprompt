(function () {
  const html = document.documentElement;
  const ACTIVE_CLASS = "pickprompt-active";

  if (html.classList.contains(ACTIVE_CLASS)) {
    deactivate();
    return;
  }
  activate();

  // ── Activation / deactivation ─────────────────────────────────────────────

  function activate() {
    html.classList.add(ACTIVE_CLASS);
    ensureBanner();
    ensureOverlay();
    document.addEventListener("mousemove", onMouseMove, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("keydown", onKeyDown, true);
  }

  function deactivate() {
    html.classList.remove(ACTIVE_CLASS);
    removeBanner();
    removeOverlay();
    document.removeEventListener("mousemove", onMouseMove, true);
    document.removeEventListener("click", onClick, true);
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

  function updateBanner(text) {
    const el = document.getElementById("pickprompt-banner");
    if (el) el.textContent = text;
  }

  function resetBanner() {
    updateBanner("PickPrompt: selection mode ON · click any element · Esc to exit");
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

  // ── Toast ─────────────────────────────────────────────────────────────────

  function showToast(msg) {
    const existing = document.getElementById("pickprompt-toast");
    if (existing) existing.remove();
    const toast = document.createElement("div");
    toast.id = "pickprompt-toast";
    toast.textContent = msg;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 1500);
  }

  // ── Event handlers ────────────────────────────────────────────────────────

  let rafPending = false;

  function onMouseMove(e) {
    if (rafPending) return;
    rafPending = true;
    requestAnimationFrame(() => {
      rafPending = false;
      const el = document.elementFromPoint(e.clientX, e.clientY);
      if (!el || isPickPromptNode(el) || isRootNode(el)) {
        hideOverlay();
        return;
      }
      positionOverlay(el);
    });
  }

  function onClick(e) {
    const el = document.elementFromPoint(e.clientX, e.clientY);

    if (!el || isPickPromptNode(el)) return;

    if (isRootNode(el)) {
      updateBanner("PickPrompt: Can't select root elements · click an element inside the page · Esc to exit");
      setTimeout(resetBanner, 2000);
      e.preventDefault();
      e.stopPropagation();
      return;
    }

    e.preventDefault();
    e.stopPropagation();

    const text = buildContextBlock(el);
    navigator.clipboard.writeText(text).then(() => {
      showToast("Copied element context — paste into your chat.");
    });

    deactivate();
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

  function isRootNode(el) {
    return el === document.body || el === document.documentElement;
  }

  // ── Context extraction ────────────────────────────────────────────────────

  function buildContextBlock(el) {
    const tag = el.tagName.toLowerCase();
    const inShadow = isInShadowRoot(el);
    const selector = inShadow ? "(inside shadow root)" : generateSelector(el);
    const text = truncate(directText(el), 200);
    const attrs = getAttributes(el);
    const rect = el.getBoundingClientRect();
    // getBoundingClientRect returns viewport-relative coords (scroll-independent)
    const bbox = `${Math.round(rect.width)}×${Math.round(rect.height)} at (${Math.round(rect.left)}, ${Math.round(rect.top)})`;
    const ancestors = inShadow ? [] : getAncestorChain(el, 3);
    const siblings = getSiblingContext(el);
    const notes = [];
    if (inShadow) notes.push("(inside shadow root)");
    if (tag === "iframe") notes.push("(iframe — internal content not captured)");
    return formatContextBlock({ tag, selector, text, attrs, bbox, ancestors, siblings, notes });
  }

  function isInShadowRoot(el) {
    let node = el;
    while (node) {
      if (node instanceof ShadowRoot) return true;
      node = node.parentNode;
    }
    return false;
  }

  function directText(el) {
    let t = "";
    for (const node of el.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) t += node.textContent;
    }
    return t.trim() || "(empty)";
  }

  function truncate(str, max) {
    if (str.length <= max) return str;
    return str.slice(0, max - 1) + "…";
  }

  function getAttributes(el) {
    const skip = new Set(["class", "id", "style"]);
    const pairs = [];
    for (const attr of el.attributes) {
      if (!skip.has(attr.name)) pairs.push(`${attr.name}="${truncate(attr.value, 100)}"`);
    }
    return pairs;
  }

  // ── Selector generation ───────────────────────────────────────────────────

  function generateSelector(el) {
    if (el.id && document.querySelectorAll("#" + CSS.escape(el.id)).length === 1) {
      return "#" + CSS.escape(el.id);
    }

    const parts = [];
    let node = el;
    while (node && node !== document.body && node !== document.documentElement) {
      parts.unshift(nodeSelector(node));
      const candidate = parts.join(" > ");
      try {
        if (document.querySelectorAll(candidate).length === 1) return candidate;
      } catch (_) { /* malformed selector — keep building */ }
      node = node.parentElement;
    }
    return parts.join(" > ");
  }

  function nodeSelector(el) {
    const tag = el.tagName.toLowerCase();
    if (el.id && document.querySelectorAll("#" + CSS.escape(el.id)).length === 1) {
      return tag + "#" + CSS.escape(el.id);
    }
    let sel = tag;
    if (el.classList.length > 0) {
      sel += "." + Array.from(el.classList).map(c => CSS.escape(c)).join(".");
    }
    const parent = el.parentElement;
    if (parent) {
      const sameType = Array.from(parent.children).filter(c => c.tagName === el.tagName);
      if (sameType.length > 1) {
        sel += `:nth-of-type(${sameType.indexOf(el) + 1})`;
      }
    }
    return sel;
  }

  // ── Ancestor chain ────────────────────────────────────────────────────────

  function getAncestorChain(el, maxDepth) {
    const ancestors = [];
    let node = el.parentElement;
    let depth = 0;
    while (node && node !== document.body && node !== document.documentElement && depth < maxDepth) {
      ancestors.push(describeNode(node));
      node = node.parentElement;
      depth++;
    }
    return ancestors;
  }

  function describeNode(el) {
    const tag = el.tagName.toLowerCase();
    const id = el.id ? `#${el.id}` : "";
    const cls = el.classList.length > 0 ? `.${el.classList[0]}` : "";
    return tag + id + cls;
  }

  // ── Sibling context ───────────────────────────────────────────────────────

  function getSiblingContext(el) {
    const parent = el.parentElement;
    if (!parent) return [];
    const MAX = 10;
    const allSiblings = Array.from(parent.children);
    const total = allSiblings.length;
    const slice = allSiblings.slice(0, MAX);
    const result = slice.map(sib => {
      const tag = sib.tagName.toLowerCase();
      const cls = sib.classList.length > 0 ? `.${sib.classList[0]}` : "";
      const label = tag + cls;
      const isSelected = sib === el;
      let text = directText(sib);
      if (text === "(empty)" && sib.children.length > 0) {
        text = `[${sib.children.length} children]`;
      } else {
        text = `"${truncate(text, 80)}"`;
      }
      return { label, text, isSelected };
    });
    if (total > MAX) result.push({ label: `... and ${total - MAX} more`, text: "", isSelected: false, extra: true });
    return result;
  }

  // ── Format ────────────────────────────────────────────────────────────────

  function formatContextBlock({ tag, selector, text, attrs, bbox, ancestors, siblings, notes }) {
    const lines = ["--- PickPrompt selection ---"];
    lines.push(`Selector: ${selector}`);
    lines.push(`Tag: <${tag}>`);
    lines.push(`Text: "${truncate(text, 500)}"`);
    if (attrs.length > 0) {
      lines.push("Attributes:");
      attrs.forEach(a => lines.push(`  ${truncate(a, 500)}`));
    } else {
      lines.push("Attributes: (none)");
    }
    lines.push(`Bounding box: ${bbox}`);

    if (notes.length > 0) {
      lines.push("");
      notes.forEach(n => lines.push(`Note: ${n}`));
    }

    if (ancestors.length > 0) {
      lines.push("");
      lines.push("Ancestor context:");
      ancestors.forEach((a, i) => {
        lines.push("  " + "  ".repeat(i) + (i === 0 ? a : "└─ " + a));
      });
    }

    if (siblings.length > 0) {
      lines.push("");
      lines.push("Siblings of selected element (within parent):");
      siblings.forEach(s => {
        if (s.extra) {
          lines.push(`  ${s.label}`);
        } else {
          lines.push(`  - ${s.label}: ${s.text}${s.isSelected ? "   ← selected" : ""}`);
        }
      });
    }

    lines.push("---");
    return lines.join("\n");
  }
})();
