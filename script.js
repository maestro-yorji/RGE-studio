// ---------------------------------------------
// RGE Studio - v0.2
// Monaco editor + formatting tools + per-line copy
// ---------------------------------------------

let editor;
let glyphs;  // decoration collection: the 📋 buttons
let copied;  // decoration collection: green copied lines
let next;    // decoration collection: "paste this one next" highlight

require.config({
  paths: {
    vs: "https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.45.0/min/vs",
  },
});

require(["vs/editor/editor.main"], function () {
  editor = monaco.editor.create(document.getElementById("editor-container"), {
    value: "",
    language: "plaintext",
    theme: "vs-dark",
    fontSize: 14,
    minimap: { enabled: false },
    automaticLayout: true,
    glyphMargin: true, // room for the 📋 buttons next to line numbers
  });

  glyphs = editor.createDecorationsCollection();
  copied = editor.createDecorationsCollection();
  next = editor.createDecorationsCollection();

  // Keep a 📋 on every non-empty line, even as you type/paste
  editor.onDidChangeModelContent(() => {
    refreshGlyphs();
    cleanupProgress();
  });
  refreshGlyphs();

  // Clicking the 📋 in the gutter copies that line
  editor.onMouseDown((e) => {
    if (e.target.type === monaco.editor.MouseTargetType.GUTTER_GLYPH_MARGIN) {
      copyLine(e.target.position.lineNumber);
    }
  });

  setupToolbar();
});

// ---------- Per-line copy ----------

function refreshGlyphs() {
  const model = editor.getModel();
  const decos = [];
  for (let n = 1; n <= model.getLineCount(); n++) {
    if (model.getLineContent(n).trim() !== "") {
      decos.push({
        range: new monaco.Range(n, 1, n, 1),
        options: { glyphMarginClassName: "copy-glyph" },
      });
    }
  }
  glyphs.set(decos);
}

function copyLine(lineNumber) {
  const model = editor.getModel();
  const text = model.getLineContent(lineNumber).trim();
  if (text === "") return;

  navigator.clipboard.writeText(text).then(() => {
    markCopied(lineNumber);
    highlightNext(lineNumber);
  });
}

function markCopied(lineNumber) {
  const existing = copied.getRanges().map((r) => r.startLineNumber);
  if (existing.includes(lineNumber)) return;

  copied.set(existing.concat(lineNumber).map(copiedDecoration));
}

function copiedDecoration(n) {
  return {
    range: new monaco.Range(n, 1, n, 1),
    options: {
      isWholeLine: true,
      className: "line-copied",
      beforeContentClassName: "copied-check",
    },
  };
}

// Line number of the blue "next" highlight, or null if there isn't one
function nextLineNumber() {
  const r = next.getRanges();
  return r.length ? r[0].startLineNumber : null;
}

// Copies the highlighted next line (or the first line not copied yet)
function copyNextLine() {
  const model = editor.getModel();
  const done = new Set(copied.getRanges().map((r) => r.startLineNumber));

  let target = nextLineNumber();
  if (target === null || model.getLineContent(target).trim() === "") {
    target = null;
    for (let n = 1; n <= model.getLineCount(); n++) {
      if (model.getLineContent(n).trim() !== "" && !done.has(n)) { target = n; break; }
    }
  }

  if (target === null) {
    flashButton("btn-copy-next", "All lines done!");
    return;
  }
  copyLine(target);
  flashButton("btn-copy-next", "Copied line " + target);
}

// Next line = first non-empty line after the one you just copied
function highlightNext(fromLine) {
  const model = editor.getModel();
  for (let n = fromLine + 1; n <= model.getLineCount(); n++) {
    if (model.getLineContent(n).trim() !== "") {
      next.set([
        {
          range: new monaco.Range(n, 1, n, 1),
          options: { isWholeLine: true, className: "line-next" },
        },
      ]);
      editor.revealLineInCenterIfOutsideViewport(n);
      return;
    }
  }
  next.clear(); // that was the last line
}

// After edits/deletions Monaco can squash marks onto the same line.
// Keep one mark per line, and only on lines that still have text.
function cleanupProgress() {
  const model = editor.getModel();
  const hasText = (n) => n <= model.getLineCount() && model.getLineContent(n).trim() !== "";

  const lines = [...new Set(copied.getRanges().map((r) => r.startLineNumber))].filter(hasText);
  copied.set(lines.map(copiedDecoration));

  const nextLine = nextLineNumber();
  if (nextLine !== null && !hasText(nextLine)) next.clear();
}

function resetProgress() {
  copied.clear();
  next.clear();
}

// ---------- Toolbar ----------

function setupToolbar() {
  document.getElementById("btn-remove-commas").addEventListener("click", removeCommas);
  document.getElementById("btn-trim-spaces").addEventListener("click", trimSpaces);
  document.getElementById("btn-copy-all").addEventListener("click", copyAll);
  document.getElementById("btn-clear").addEventListener("click", clearEditor);
  document.getElementById("btn-copy-next").addEventListener("click", copyNextLine);
  document.getElementById("btn-reset").addEventListener("click", resetProgress);
}

// Replaces the whole editor text but keeps Ctrl+Z working
function replaceAll(text) {
  const model = editor.getModel();
  editor.executeEdits("rge-tools", [
    { range: model.getFullModelRange(), text: text },
  ]);
  resetProgress(); // line positions changed, so old progress no longer applies
}

function removeCommas() {
  replaceAll(editor.getValue().replace(/,/g, ""));
}

function trimSpaces() {
  const updated = editor
    .getValue()
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .join("\n");
  replaceAll(updated);
}

function copyAll() {
  navigator.clipboard.writeText(editor.getValue()).then(() => {
    flashButton("btn-copy-all", "Copied!");
  });
}

function clearEditor() {
  replaceAll("");
}

function flashButton(buttonId, tempLabel) {
  const btn = document.getElementById(buttonId);
  const original = btn.textContent;
  btn.textContent = tempLabel;
  setTimeout(() => { btn.textContent = original; }, 900);
}