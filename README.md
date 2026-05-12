# PickPrompt

Click any element on a web page and copy its prompt-ready context to your clipboard — ready to paste directly into Claude, ChatGPT, or any AI chat interface.

## Install (Load unpacked)

1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode** (toggle in the top-right corner).
3. Click **Load unpacked**.
4. Select the `pickprompt/` folder inside this repo.
5. Pin the PickPrompt icon from the puzzle-piece (Extensions) menu in your toolbar so it's always one click away.

## How to use

1. Click the **PickPrompt icon** in the toolbar to enter selection mode. A dark banner appears at the top of the page.
2. **Hover** over any element — a red outline highlights it.
3. **Click** the element to copy its context to your clipboard.
4. **Paste** into Claude, ChatGPT, or any AI chat.
5. Press **Esc** or click the icon again to exit without copying.

## Example output

```
--- PickPrompt selection ---
Selector: article.specimen-card:nth-of-type(2) > h4
Tag: <h4>
Text: "Turkey tail"
Attributes: (none)
Bounding box: 412×24 at (560, 980)

Ancestor context:
  article.specimen-card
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

## Known limitations

- **No shadow DOM internals.** Elements inside a shadow root are captured as an opaque element with a note.
- **No iframes.** Clicking an iframe captures the iframe element itself, not its contents.
- **Viewport coords only.** The bounding box is relative to the visible viewport, not the document.
- **No root selection.** Clicking `<body>` or `<html>` is blocked (you'll see a hint in the banner).
- **Clipboard requires focus.** The page must be focused for `navigator.clipboard.writeText` to succeed.

## Roadmap (v2+)

- Multi-element selection
- Persistent side panel showing captured elements
- Comments / annotations attached to selections
- Natural-language element search
- Direct integration with Claude / ChatGPT
- Capturing computed styles or runtime form state
- Firefox port
