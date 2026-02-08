# Quickstart: Workspace support for SlintPad

**Feature**: 001-workspace-support  
**Date**: 2026-02-08  
**Phase**: 1 (Design & Contracts)

## Purpose

This guide explains how to build, run, and test the workspace feature in SlintPad after implementation.

---

## Prerequisites

- **Node.js**: v18+ (check with `node --version`)
- **pnpm**: v8+ (install via `npm install -g pnpm`)
- **Rust**: Latest stable (for building WASM LSP; see main repo README)

---

## Build & Run

### 1. Install Dependencies

From the repository root:

```bash
cd tools/slintpad
pnpm install
```

### 2. Build WASM LSP (Required for SlintPad)

From `tools/slintpad`:

```bash
pnpm build:wasm_lsp
```

This builds the Slint LSP server as a WASM module. **Note**: This can take several minutes on first build.

### 3. Start Development Server

From `tools/slintpad`:

```bash
pnpm start
```

This will:
- Clean the `dist` directory.
- Build the WASM LSP (if not already built).
- Start the Vite dev server (usually at `http://localhost:5173`).

Open the URL in your browser to see SlintPad.

---

## Testing the Workspace Feature

### Test Scenario 1: Empty Startup (No Workspace, No URL Params)

**Steps**:
1. Open SlintPad in a browser (fresh session, no localStorage).
2. Verify: Preview pane is empty, code column shows workspace tree (empty), no files loaded.

**Expected**:
- No demos auto-loaded.
- Workspace tree is empty (or shows a placeholder like "No workspace active").

---

### Test Scenario 2: Restore Workspace on Startup

**Steps**:
1. In SlintPad, create a workspace (e.g., add some .slint files).
2. Select a file and expand a folder.
3. Close the browser tab/window.
4. Reopen SlintPad (same browser, same origin).

**Expected**:
- Workspace tree is restored with same files and folders.
- Previously selected file is loaded in the code view.
- Previously expanded folders are expanded.
- Preview pane is inactive (no auto-run).

---

### Test Scenario 3: URL Params Override Workspace

**Steps**:
1. With a workspace active in localStorage, open SlintPad with a demo URL param:
   ```
   http://localhost:5173/?load_demo=examples/gallery/gallery.slint
   ```

**Expected**:
- Demo is loaded (existing behavior).
- Workspace is NOT restored (URL param takes priority).

---

### Test Scenario 4: Workspace Tree Interactions

**Steps**:
1. Open SlintPad with a workspace containing folders and files.
2. Click a folder to expand it.
3. Click a .slint file to load it in the code view.
4. Click an image file to display it in the code view.

**Expected**:
- Folder expands/collapses on click.
- File content is displayed in upper pane (Monaco for .slint, image viewer for .png).
- Tree highlights the selected file.

---

### Test Scenario 5: 25% Code Column Width

**Steps**:
1. Open SlintPad and measure the code column width (use browser DevTools or visual inspection).

**Expected**:
- Code column is approximately 25% of window width.
- Preview pane is approximately 75% of window width.

---

## Running Tests

### Playwright Tests (Integration/UI)

From `tools/slintpad`:

```bash
pnpm test
```

This runs the Playwright test suite (including new workspace tests).

### Unit Tests (If Added)

If unit tests are added for `WorkspaceManager`:

```bash
# Example (depends on test runner choice):
pnpm test:unit
```

**Note**: Unit tests are not currently configured in SlintPad. If added, update `package.json` with a `test:unit` script.

---

## Manual Testing Checklist

- [ ] **Empty startup**: No workspace, no URL params → empty state.
- [ ] **Restore workspace**: Workspace saved → close → reopen → workspace restored.
- [ ] **URL param priority**: URL param present → demo loaded, workspace ignored.
- [ ] **Tree expand/collapse**: Click folder → toggles expand/collapse.
- [ ] **File selection**: Click .slint file → loads in code view with Monaco editor.
- [ ] **Text file**: Click .md file → displays as plaintext.
- [ ] **Image file**: Click .png file → displays as image.
- [ ] **Column width**: Code column is 25% of window width.
- [ ] **No auto-demo**: On fresh startup (no URL params, no workspace) → no demo loaded.

---

## Debugging

### Check localStorage

In browser DevTools (Console tab):

```javascript
// View active workspace
JSON.parse(localStorage.getItem('slintpad:workspace:active'));

// Clear workspace (to test empty startup)
localStorage.removeItem('slintpad:workspace:active');
```

### Check Console Logs

The feature should log debug messages for:
- Workspace load/save operations.
- Validation errors.
- File selection events.

Look for messages prefixed with `[WorkspaceManager]` or `[WorkspaceTreeWidget]`.

---

## Troubleshooting

### Issue: Workspace Not Restored

**Possible causes**:
- localStorage is disabled in browser.
- localStorage was cleared by user or browser.
- Workspace data is corrupted (invalid JSON).

**Solution**:
- Check browser console for errors.
- Verify localStorage access: `localStorage.setItem('test', 'value')` in console.

### Issue: Tree Not Rendering

**Possible causes**:
- `rootNodes` array is empty.
- CSS styles for tree not loaded.

**Solution**:
- Check workspace data in localStorage.
- Inspect tree DOM in DevTools.

### Issue: Code View Not Displaying Files

**Possible causes**:
- `filePath` is invalid or file not in Monaco virtual FS.
- `contentType` is incorrect.

**Solution**:
- Check `WorkspaceNode.filePath` format (must be `slintpad:///...`).
- Verify Monaco file registration in `editor_widget.ts`.

---

## Building for Production

From `tools/slintpad`:

```bash
pnpm slintpad:prepublish
```

This will:
- Build WASM LSP (release mode).
- Build WASM interpreter (release mode).
- Run Vite production build (output to `dist/`).

Deploy the `dist/` directory to a web server.

---

## CI/CD Integration

The workspace feature tests should be added to the existing CI pipeline (`.github/workflows/`).

**Suggested CI steps**:
1. `pnpm install` (install dependencies).
2. `pnpm build:wasm_lsp-release` (build WASM).
3. `pnpm build` (build SlintPad).
4. `pnpm test` (run Playwright tests, including workspace tests).

**Screenshot tests**: Ensure Playwright screenshot tests are enabled in CI (may require headless browser setup).

---

## Next Steps

After implementation:
1. Verify all test scenarios pass.
2. Run `pnpm test` to ensure no regressions.
3. Update SlintPad documentation (if applicable).
4. Submit PR with link to this spec and plan.

---

## Notes

- Workspace persistence is browser-local (no server-side sync in MVP).
- To support multiple workspaces or cross-device sync, future versions could add a backend API and user accounts.
- The 25% column width is fixed in MVP; future versions could add resizability with state persistence.
