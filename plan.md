# PickPrompt — Build Plan

A minimal Chrome extension that lets you click any element on a page and get prompt-ready context for it on your clipboard.

> **Note:** Repo name `pickprompt` is a placeholder. Change it everywhere if you pick a different name.

---

## Guiding principles for the implementing agent

- **No dependencies beyond what's strictly needed.** Vanilla JS, no build step, no bundler, no framework. This is a small extension.
- **Manifest V3.** No background page; use a service worker if needed.
- **No external network calls. Ever.** No telemetry, no analytics.
- **Each stage ends with a commit.** Use the exact commit message in each stage. Don't bundle stages into one commit.
- **Each stage ends with a verification step the human can run.** Don't move on until the human confirms.
- **Stop and ask if anything is ambiguous.** Don't guess on UX choices.

---

## Stage 0 — Repository setup

**Goal:** Get a clean, initialized repo with the basic structure in place.

**Tasks:**

1. Run `git init` in the project directory.
2. Create the following files and folders (empty or minimal):
   ```
   pickprompt/
   ├── manifest.json
   ├── src/
   │   ├── content.js
   │   ├── content.css
   │   └── background.js
   ├── icons/
   │   ├── icon-16.png
   │   ├── icon-48.png
   │   └── icon-128.png
   ├── README.md
   └── .gitignore
   ```
3. `.gitignore` should include at minimum: `.DS_Store`, `node_modules/`, `*.zip`, `dist/`.
4. `README.md` should have just the project name, a one-line description, and a "Load unpacked" instructions section (placeholder for now).
5. Use placeholder PNGs for the icons (any solid-color 16/48/128 px square is fine — the human can replace them later).

**Commit message:** `chore: initial project structure`

**Verification:**
- Run `git log` — should show one commit.
- The directory structure matches above.
- Open Chrome → `chrome://extensions` → enable Developer Mode → "Load unpacked" → select the `pickprompt/` folder. **It should fail** with an error about manifest.json being empty/invalid. That's expected; we fix it next stage.

---

## Stage 1 — Minimal valid extension that loads

**Goal:** A working Manifest V3 extension that installs without errors and shows up in the toolbar. It doesn't do anything yet — clicking the icon does nothing visible.

**Tasks:**

1. Write `manifest.json` with:
   - `manifest_version: 3`
   - `name: "PickPrompt"`
   - `version: "0.1.0"`
   - `description: "Click any element to copy its context as a prompt."`
   - `action`: defines the toolbar icon (uses the 16/48/128 icons from `icons/`)
   - `permissions`: `["activeTab", "scripting", "clipboardWrite"]`
   - `background`: service worker pointing to `src/background.js`
   - `icons`: standard 16/48/128 mapping
2. `src/background.js`: empty or a single `console.log("PickPrompt loaded")`. No logic yet.
3. Update `README.md` with real "Load unpacked" instructions.

**Commit message:** `feat: minimal manifest v3 extension shell`

**Verification:**
- `chrome://extensions` → reload the extension → no errors shown.
- The PickPrompt icon appears in the toolbar (may need to pin from the puzzle-piece menu).
- Click the icon — nothing happens visibly, but in `chrome://extensions` → "Inspect views: service worker" → console should show `PickPrompt loaded` (printed when the worker starts).
- Run `git log --oneline` — shows two commits.

---

## Stage 2 — Toggle selection mode on/off

**Goal:** Clicking the extension icon toggles a "selection mode" on the active tab. When ON, the page gets a subtle border or top banner indicating it's active. Clicking the icon again turns it off.

**No element selection yet** — just the on/off state, with a clear visual signal.

**Tasks:**

1. In `background.js`, listen for `chrome.action.onClicked`. On click:
   - Inject `content.js` and `content.css` into the active tab via `chrome.scripting.executeScript` / `insertCSS`.
   - The content script should toggle a state (e.g., a class on `<html>`: `pickprompt-active`).
2. In `content.js`:
   - On injection, toggle the active class on `document.documentElement`.
   - When active, display a small fixed-position banner at the top of the page (e.g., 28px tall, dark background, white text: "PickPrompt: selection mode ON · click any element · Esc to exit").
   - When inactive, remove the banner.
   - Listen for `Esc` key when active → turn off and remove banner.
3. In `content.css`:
   - Style the banner. Use a high `z-index` (e.g., `2147483647`) so it sits above page content.
   - Use a unique class prefix (`pickprompt-`) for everything to avoid clashing with page styles.

**Edge case to handle:** Re-injection. If the user clicks the icon twice quickly, don't end up with two banners. The content script should be idempotent — check if the banner already exists before adding it.

**Commit message:** `feat: toggle selection mode with visual banner`

**Verification:**
- Open any web page (e.g., the test HTML file from earlier — `lichen-and-loam.html`).
- Click the extension icon → banner appears at the top.
- Click the icon again → banner disappears.
- Click the icon to turn on → press Esc → banner disappears.
- Toggle on and off 5 times quickly → only one banner ever exists at a time, never zero when "on."

---

## Stage 3 — Hover highlight

**Goal:** When selection mode is ON, hovering over any element draws a visible outline around it. Hovering off removes it. No clicking behavior yet.

**Tasks:**

1. In `content.js`, when selection mode activates:
   - Add a `mousemove` listener on `document`.
   - On each move, use `document.elementFromPoint(e.clientX, e.clientY)` to find the element under the cursor.
   - Skip the element if it's the PickPrompt banner or any PickPrompt-injected node (use the class prefix to detect).
2. To draw the outline, use ONE of these approaches (pick whichever is simpler — document the choice in a code comment):
   - **(A)** A floating absolutely-positioned `<div>` overlay sized to the hovered element's `getBoundingClientRect()`. Updates position on every mousemove. Has `pointer-events: none`.
   - **(B)** Toggle a class `pickprompt-hover` on the element itself, with CSS like `outline: 2px solid red; outline-offset: 2px;`. Remove the class on mouseout.
   - (A) is more robust (doesn't pollute page state) but slightly more code. Prefer (A).
3. The outline should be visually clear but not garish. Suggested: 2px solid `#ff3b30` outline with a faint translucent fill (`rgba(255, 59, 48, 0.08)`).
4. Throttle mousemove handling if needed (requestAnimationFrame is fine).

**Commit message:** `feat: hover highlight in selection mode`

**Verification:**
- Toggle selection mode ON on the test HTML page.
- Move the mouse across the page. A red outline should follow elements smoothly.
- Hovering nested elements should highlight the deepest one under the cursor (e.g., hovering a card's title should outline the title, not the whole card).
- Hovering the banner itself should NOT highlight the banner.
- Toggle OFF → outline disappears, no more highlights on hover.

---

## Stage 4 — Click to capture & copy

**Goal:** While in selection mode, clicking an element captures its context, copies a prompt-ready text block to the clipboard, briefly shows a "Copied!" toast, and exits selection mode.

**Tasks:**

1. In `content.js`, while selection mode is active, listen for `click` on `document` in the capture phase, with `preventDefault()` and `stopPropagation()` so the click doesn't activate page links/buttons.
2. On click:
   - Identify the target element via `elementFromPoint` (or `event.target` — verify they match).
   - Skip if the target is a PickPrompt element.
   - Run the **context extractor** (see below) to produce the text block.
   - Copy to clipboard using `navigator.clipboard.writeText(...)`.
   - Show a brief toast: "Copied element context — paste into your chat." Auto-dismiss after 1.5s.
   - Exit selection mode (remove banner, listeners, outline overlay).
3. **Context extractor — what to include:**

   The output is plain text (NOT JSON), formatted to drop straight into a chat. Example:

   ```
   --- PickPrompt selection ---
   Selector: article.specimen-card:nth-of-type(2) > h4
   Tag: <h4>
   Text: "Turkey tail"
   Attributes: (none)
   Bounding box: 412×24 at (560, 980)
   
   Ancestor context:
     article.specimen-card[data-specimen-id="sp-002"]
       └─ section#specimens
           └─ main
   
   Siblings of selected element (within parent):
     - span.badge: "No. 02"
     - h4: "Turkey tail"   ← selected
     - div.latin: "Trametes versicolor"
     - p: "Concentric bands of brown, ochre, and slate spread..."
     - div.stats: [6 children]
   ---
   ```

   **Rules for what to include:**
   - **Selector:** Generate a unique CSS selector. Prefer `#id` if present and unique; else use a class chain + `nth-of-type` as needed. Walk up the DOM until the selector is unique on the page.
   - **Tag:** the lowercase tag name in `<>` form.
   - **Text:** the element's direct text content, trimmed and truncated to ~200 chars. Use ellipsis if truncated. If no text, write `(empty)`.
   - **Attributes:** all attributes except `class`, `id`, and `style` (those are reflected in the selector). One per line if there are any.
   - **Bounding box:** `width×height at (x, y)` rounded to integers, where x/y are relative to the viewport.
   - **Ancestor context:** up to 3 ancestors, showing tag + id + first class, in indented tree form. Stop at `<body>`.
   - **Siblings:** all direct siblings of the selected element within its parent. Mark the selected one with `← selected`. Truncate sibling text to ~80 chars. For sibling elements with children but no direct text, show `[N children]`.

4. Helper functions to write:
   - `generateSelector(element)` → string
   - `getAncestorChain(element, maxDepth=3)` → array
   - `getSiblingContext(element)` → array
   - `formatContextBlock(parts)` → string
   - Keep these in `content.js`. No need to split into modules yet.

**Commit message:** `feat: click to capture element context and copy to clipboard`

**Verification:**
- Toggle ON, click the "Turkey tail" heading on the test page. Toast appears, selection mode exits.
- Paste somewhere (a text editor, or directly into Claude). Output should match the format above with the right values.
- Try several different element types and confirm the output looks right for each:
  - A specimen card's `<h4>` heading
  - A table cell (`<td>`) — should show row context via siblings
  - An SVG element — should still produce a sensible selector (may have no text)
  - A form input — should capture `type`, `name`, `placeholder` attributes
  - A deeply nested item from the index `<ol>` — should show ancestor chain correctly
- Verify clicking a link or button in selection mode does NOT navigate or trigger the page's own click handler.

---

## Stage 5 — Polish & robustness

**Goal:** Handle edge cases and small UX issues that emerged in Stage 4 testing.

**Tasks (only do the ones that actually showed up as problems in Stage 4 verification — skip the rest):**

1. **Selector edge cases:** If an element has no unique selector even with `nth-of-type`, fall back to a path with parent context (e.g., `main > section:nth-of-type(2) > div > article:nth-of-type(2) > h4`).
2. **iframes:** Don't try to traverse into iframes. If the click target is an iframe, capture it as one opaque element.
3. **Shadow DOM:** Document-level only for v1. If an element is inside a shadow root, capture what we can but note it in the output: `(inside shadow root)`.
4. **Scroll position:** The bounding-box coordinates should be the visible-viewport coords. Note that in a comment so the human doesn't get confused later.
5. **Very large text content:** Truncate aggressively. No single field should be longer than 500 chars.
6. **Very large sibling lists:** Cap at 10 siblings; show `... and N more` if exceeded.
7. **`<body>` / `<html>` selection:** Block selection of `body` and `html` — show a small inline message in the banner ("Can't select root elements") and stay in selection mode.

**Commit message:** `fix: edge cases and robustness polish`

**Verification:**
- Repeat the Stage 4 checks. None should fail.
- Try to click `<body>` (e.g., the page margin) — should be blocked with a hint.
- Try a page with an iframe (e.g., any embedded YouTube) — should not crash.

---

## Stage 6 — README + load instructions

**Goal:** Make it possible for someone else (or future-you) to install and use this without asking questions.

**Tasks:**

1. Flesh out `README.md` with:
   - What it does (one paragraph)
   - How to install (load unpacked, with screenshots optional)
   - How to use (toggle, hover, click)
   - Example output (paste the actual format)
   - Known limitations (no shadow DOM internals, no iframes, etc.)
   - Roadmap section listing what's not built yet (multi-select, comments, etc.)
2. Add a `LICENSE` file (MIT is a fine default — ask the human if they prefer something else).

**Commit message:** `docs: write README and add license`

**Verification:**
- A friend (or you, pretending to be one) reads the README and successfully installs and uses the extension without asking anything.

---

## Out of scope for v1 (do NOT build these — they're for later)

The following are intentionally deferred. If they come up during build, flag and skip:

- Multi-element selection
- Comments / annotations attached to selections
- A persistent side panel showing captured elements
- A queue/batch system for accumulating multiple selections
- Natural-language element search
- Direct integration with Claude/ChatGPT
- Settings page / options page
- Selector format customization
- Capturing computed styles
- Capturing input values or runtime form state
- Firefox port
- Web Store submission

These belong to a v2 plan, after the v1 is verified to feel good in real use.

---

## Final stage summary (for quick reference)

| Stage | What ships | Commit msg |
|---|---|---|
| 0 | Repo + folder structure | `chore: initial project structure` |
| 1 | Extension loads in Chrome | `feat: minimal manifest v3 extension shell` |
| 2 | Toggle on/off with banner | `feat: toggle selection mode with visual banner` |
| 3 | Hover highlights elements | `feat: hover highlight in selection mode` |
| 4 | Click → copy context to clipboard | `feat: click to capture element context and copy to clipboard` |
| 5 | Edge cases | `fix: edge cases and robustness polish` |
| 6 | README + license | `docs: write README and add license` |

If at any point a stage's verification fails, fix and amend the commit — don't proceed to the next stage.
