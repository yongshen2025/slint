# Research: Workspace support for SlintPad

**Feature**: 001-workspace-support  
**Date**: 2026-02-08  
**Phase**: 0 (Outline & Research)

## Purpose

This document resolves all "NEEDS CLARIFICATION" items from the Technical Context and investigates best practices for the chosen technology stack (TypeScript, Monaco Editor, Lumino widgets, browser-local persistence).

---

## Research Tasks

### 1. File storage: Browser-local vs Local filesystem via server

**Question**: How should workspace files and metadata be persisted?

**Findings**:

- **Browser-local storage (localStorage/IndexedDB)**: Limited to browser sandbox, ~5-10MB for localStorage, larger for IndexedDB. Suitable for pure web apps but no access to actual filesystem.
- **Local filesystem via server**: SlintPad architecture includes a local server component (packaged with the app, e.g., Electron/Tauri backend or local HTTP server). This server provides filesystem APIs (read/write/list files) that the web UI can call. File content lives on the user's local filesystem; workspace metadata stored in a `.slintpad-workspace.json` manifest file in the workspace root directory.

**Decision**: Use **local filesystem via server** for workspace file operations.

**Rationale**:
- SlintPad's architecture already includes server-side capabilities (as user clarified: web UI + local server packaged together).
- Actual filesystem access enables:
  - Opening existing directories as workspaces (user browses to folder on disk).
  - Reading/writing real `.slint` files (not just in-memory Monaco models).
  - Watching file changes (detect external edits).
  - No storage limits (uses disk space, not browser quota).
- Workspace manifest file (`.slintpad-workspace.json`) stores metadata: tree structure, last selected file, expanded folders, UI state.
- File content is read on-demand via server API (e.g., `GET /api/workspace/file?path=/ui/main.slint`).

**Alternatives considered**: Browser-local storage (rejected: insufficient for real file operations, no access to user's filesystem), cloud storage (rejected: requires backend infra, not suitable for local-first app).

---

### 2. Tree widget implementation: Custom Lumino widget vs third-party library

**Question**: Should we build a custom tree widget using Lumino's Widget class, or use a third-party tree library?

**Findings**:

- **Custom Lumino Widget**: Full control, no new dependencies, integrates seamlessly with existing Lumino layout (SplitPanel, BoxLayout). Estimated ~200-300 LOC for basic tree (expand/collapse, click handling, render).
- **Third-party libraries**: react-arborist, rc-tree, etc. — require React or add new dependencies; integration with Lumino non-trivial.

**Decision**: Build a **custom Lumino Widget** (`WorkspaceTreeWidget`).

**Rationale**:
- No new dependencies (aligns with Constitution: "Reuse existing components").
- Lumino's Widget class provides lifecycle hooks, event handling, and DOM rendering — sufficient for a tree view.
- Example: Lumino's own `TabPanel` is custom-built; we follow the same pattern.

**Alternatives considered**: Third-party tree libraries (rejected: new dependencies, React integration overhead, complexity).

---

### 3. Code view extensibility: Generic content display (Monaco + text + images)

**Question**: How to design the upper pane (code view) to support .slint files (Monaco editor), plaintext, and images?

**Findings**:

- Monaco Editor is the primary use case (editing .slint files).
- Plaintext content (e.g., README.md, LICENSE) can be displayed in a read-only Monaco editor or a simple `<pre>` element.
- Images (e.g., assets referenced in .slint files) can be displayed via `<img>` tag.

**Decision**: Create a **CodeViewWidget** (Lumino Widget) with a content type discriminator.

**Implementation**:
```typescript
type ContentType = 'monaco' | 'text' | 'image';

class CodeViewWidget extends Widget {
  private contentType: ContentType;
  private monacoEditor?: IStandaloneCodeEditor;
  private textElement?: HTMLPreElement;
  private imageElement?: HTMLImageElement;

  setContent(type: ContentType, content: string | monaco.Uri) {
    // Clear previous content, render based on type
    if (type === 'monaco') {
      // Use existing Monaco editor integration
    } else if (type === 'text') {
      // Render plaintext in <pre>
    } else if (type === 'image') {
      // Render image via <img src="...">
    }
  }
}
```

**Rationale**:
- Simple type switch (no complex plugin system).
- Reuses Monaco editor for `.slint` and code files.
- Handles text and images without new dependencies.
- Extensible: future content types (e.g., PDF, video) can be added by extending the discriminator.

**Alternatives considered**:
- Separate widgets for each content type (rejected: over-engineering, harder to manage in layout).
- Plugin system (rejected: premature abstraction, violates YAGNI).

---

### 4. Workspace persistence format

**Question**: How should workspace metadata be persisted on the local filesystem?

**Findings**:

- **JSON format** is standard for configuration files (human-readable, editable, debuggable).
- Need to store: workspace root path, tree structure (derived from filesystem scan), last selected file, tree expansion state.
- File content itself is NOT stored in the manifest — it's read directly from the filesystem via server API.

**Decision**: Use **JSON manifest file** (`.slintpad-workspace.json`) stored in the workspace root directory:

```typescript
interface WorkspaceManifest {
  version: number;              // Schema version (for future migrations)
  workspaceId: string;          // Unique ID for workspace
  name: string;                 // Workspace name (e.g., "My Project")
  rootPath: string;             // Absolute path to workspace root (set by server)
  selectedFilePath?: string;    // Relative path of last selected file (e.g., "ui/main.slint")
  expandedFolderPaths: string[]; // Relative paths of expanded folders (e.g., ["ui", "ui/components"])
  lastModified: number;         // Timestamp (milliseconds since epoch)
}

// Tree structure (WorkspaceNode) is dynamically built by scanning the filesystem,
// not persisted in the manifest. The manifest only stores UI state (selected file, expanded folders).
```

**File location**: `<workspace_root>/.slintpad-workspace.json`

**Server API** (needed to read/write manifest and files):
- `GET /api/workspace/open?path=/abs/path/to/workspace` — Open workspace, return manifest + file tree
- `GET /api/workspace/file?path=ui/main.slint` — Read file content (relative to workspace root)
- `POST /api/workspace/file?path=ui/main.slint` (body: file content) — Write file content
- `GET /api/workspace/list?path=ui` — List directory contents (folders/files)
- `PUT /api/workspace/manifest` (body: WorkspaceManifest JSON) — Update workspace manifest

**Rationale**:
- JSON manifest is lightweight (only UI state, not file content).
- File tree is dynamically scanned from filesystem (always up-to-date if files are added/removed externally).
- Manifest file is hidden (`.slintpad-workspace.json`) and git-ignorable.
- Server API provides filesystem abstraction (UI doesn't need direct FS access).

**Alternatives considered**: 
- Storing tree structure in manifest (rejected: becomes stale if files change on disk).
- Binary format (rejected: harder to debug, no performance gain).
- Global config file outside workspace (rejected: not portable, harder to share workspaces).

---

### 5. Startup behavior: Demo vs workspace priority

**Question**: How to handle URL params (`load_demo`, `load_url`, `snippet`) vs workspace restoration?

**Findings**:

- Current code (in `editor_widget.ts`): URL params are checked in `open_default_content()`. If present, they override default content.
- Desired behavior: URL params should still work (for sharing demos/snippets), but if NO params present, restore workspace instead of auto-loading demo.

**Decision**: Priority order (in `index.ts` or `editor_widget.ts`):

1. **URL params present** (`snippet`, `load_url`, `load_demo`) → Load from URL (existing behavior).
2. **No URL params + last workspace exists** → Restore last opened workspace from server (check if server has "last workspace" setting or prompt user to open a workspace).
3. **No URL params + no workspace** → Do nothing (empty state, no auto-demo). User must explicitly open a workspace via menu/file dialog.

**Implementation**:
```typescript
// In editor_widget.ts, modify open_default_content():
private async open_default_content() {
  const params = new URLSearchParams(window.location.search);
  const compressed = params.get("gz");
  let code = params.get("snippet");
  // ... (existing URL param handling)

  if (code || load_url || load_demo) {
    // Existing behavior: load from URL
    // ...
  } else {
    // NEW: Check for last opened workspace via server API
    const lastWorkspace = await fetch('/api/workspace/last').then(r => r.ok ? r.json() : null);
    if (lastWorkspace?.path) {
      await this.openWorkspace(lastWorkspace.path);
    } else {
      // Do nothing (empty state) - user must open workspace via File > Open Workspace
    }
  }
}

// NEW: Open workspace from filesystem path
async openWorkspace(workspacePath: string) {
  const response = await fetch(`/api/workspace/open?path=${encodeURIComponent(workspacePath)}`);
  const { manifest, fileTree } = await response.json();
  // Populate workspace tree widget with fileTree
  // Load selected file if manifest.selectedFilePath exists
}
```

**Rationale**:
- Preserves existing URL-based sharing (no breaking changes).
- Workspace restoration only kicks in when user opens SlintPad "normally" (no URL params).

**Alternatives considered**: Always restore workspace and ignore URL params (rejected: breaks demo sharing).

---

### 6. 25% code column width: CSS or Lumino SplitPanel ratio?

**Question**: How to enforce 25% width for the code column?

**Findings**:

- Lumino's `SplitPanel` supports programmatic size setting via `setRelativeSizes([75, 25])` (percentages).
- CSS can also enforce column widths, but Lumino manages layout internally.

**Decision**: Use **Lumino's `setRelativeSizes()`** in `index.ts` when creating the main SplitPanel.

**Implementation**:
```typescript
// In index.ts, setup():
const main = new SplitPanel({ orientation: "horizontal" });
main.addWidget(preview);  // Left: 75%
main.addWidget(editor);   // Right: 25%
main.setRelativeSizes([75, 25]);  // Enforce 25% for code column
```

**Rationale**:
- Lumino's API is the idiomatic way to control SplitPanel sizes.
- Avoids CSS conflicts with Lumino's internal layout calculations.

**Alternatives considered**: CSS `flex: 0 0 25%` (rejected: may conflict with Lumino's resize handling).

---

### 7. Tree expand/collapse: State management

**Question**: How to track and persist expanded/collapsed folder state?

**Findings**:

- Tree UI libraries typically maintain an internal set of "expanded node IDs".
- When a folder is clicked, its ID is added/removed from the set.
- On render, the set determines which folders show children.

**Decision**: Store `expandedFolderPaths: string[]` in `WorkspaceManifest` (persisted to `.slintpad-workspace.json` in workspace root).

---

### 8. Wrapper Communication (Parent Window Notification)

**Question**: How to notify parent window (iframe wrapper) when workspace or file changes?

**Requirements**:
- SlintPad may be embedded in iframe (e.g., Electron wrapper, desktop app shell, browser extension).
- Wrapper application needs to know current workspace path and active file for:
  - Updating window title
  - Synchronizing external state
  - Saving window session

**Decision**: Use **`window.postMessage` API** for cross-frame communication.

**Implementation Pattern**:
```typescript
// Event payload interfaces
interface WorkspaceChangeEvent {
  type: 'slintpad:workspace-changed';
  workspacePath: string | null;  // null if no workspace loaded
  selectedFilePath: string | null;  // null if no file selected
}

interface FileChangeEvent {
  type: 'slintpad:file-changed';
  filePath: string;
}

// Notify parent when workspace changes
function notifyParentWorkspaceChange(workspacePath: string | null, selectedFilePath: string | null) {
  if (window.parent !== window) {  // Check if in iframe
    const event: WorkspaceChangeEvent = {
      type: 'slintpad:workspace-changed',
      workspacePath,
      selectedFilePath
    };
    window.parent.postMessage(event, '*');  // Use specific origin in production
  }
}

// Notify parent when file selection changes
function notifyParentFileChange(filePath: string) {
  if (window.parent !== window) {
    const event: FileChangeEvent = {
      type: 'slintpad:file-changed',
      filePath
    };
    window.parent.postMessage(event, '*');
  }
}
```

**Wrapper (parent window) listens**:
```typescript
window.addEventListener('message', (event) => {
  if (event.data.type === 'slintpad:workspace-changed') {
    console.log('Workspace:', event.data.workspacePath);
    console.log('Active file:', event.data.selectedFilePath);
    // Update window title, save state, etc.
  } else if (event.data.type === 'slintpad:file-changed') {
    console.log('File changed:', event.data.filePath);
  }
});
```

**Rationale**:
- Standard browser API, no dependencies.
- Works across iframe boundaries.
- Allows wrapper to listen without tight coupling.
- Can be ignored if SlintPad runs standalone (no parent window).

**Implementation Points**:
- Call `notifyParentWorkspaceChange()` when:
  - Workspace loaded (`WorkspaceManager.loadWorkspace()`)
  - Workspace cleared (`WorkspaceManager.clearWorkspace()`)
  - File selected in tree (`WorkspaceTreeWidget.onFileSelected()`)
- Call `notifyParentFileChange()` when:
  - File content modified (optional for MVP, useful for autosave)
- Use origin validation in production (replace `'*'` with specific allowed origins like `'https://app.example.com'`).
- Event type prefixed with `slintpad:` to avoid conflicts with other iframe messages.

**Alternatives considered**: 
- Custom events (`new CustomEvent()`): rejected, doesn't cross iframe boundaries.
- Browser extension APIs: rejected, too specific to one wrapper type.
- Callback functions passed via query params: rejected, breaks URL sharing and complicates API.

---

### 9. Workspace Open/Switch: Reusing Demo Loading Pattern

**Question**: How to integrate workspace switching with existing SlintPad architecture?

**Current Pattern (Demo Loading)**:
- `editor_widget.ts::set_demo(location: string)`: Loads demo from GitHub URL using `project_from_url()`.
- `index.ts`: `SlintPadCallbackFunction.OpenDemoUrl` callback triggers `editor.set_demo(args)`.
- Pattern: Menu → Preview widget callback → `SlintPadCallbackFunction` enum → Editor method.

**Decision**: **Extend the same pattern** for workspace operations.

**Implementation Pattern**:
1. Extend `SlintPadCallbackFunction` enum in `tools/lsp/preview/connector/wasm.rs`:
   ```rust
   #[wasm_bindgen]
   pub enum SlintPadCallbackFunction {
       OpenDemoUrl,
       ShowAbout,
       CopyPermalink,
       OpenWorkspace,  // NEW
   }
   ```

2. Add callback handler in `index.ts`:
   ```typescript
   (func_type, args) => {
       if (func_type === SlintPadCallbackFunction.OpenDemoUrl) {
           void editor.set_demo(args as string);
       } else if (func_type === SlintPadCallbackFunction.OpenWorkspace) {
           void editor.open_workspace(args as string);  // NEW
       } else if (func_type === SlintPadCallbackFunction.ShowAbout) {
           about_dialog();
       } else if (func_type === SlintPadCallbackFunction.CopyPermalink) {
           void editor.copy_permalink_to_clipboard();
       }
   }
   ```

3. Add `open_workspace()` method to `EditorWidget`:
   ```typescript
   public async open_workspace(workspacePath: string): Promise<void> {
       // Clear current editors
       this.clear_editors();
       
       // Load workspace via server API
       const response = await fetch(`/api/workspace/open?path=${encodeURIComponent(workspacePath)}`);
       const { manifest, fileTree } = await response.json();
       
       // Populate workspace tree widget
       this.#workspace_tree.loadTree(fileTree);
       
       // Load selected file if exists
       if (manifest.selectedFilePath) {
           const content = await this.#workspace_manager.loadFile(manifest.selectedFilePath);
           this.open_file_with_content(monaco.Uri.file(manifest.selectedFilePath), content);
       }
       
       // Notify parent window
       notifyParentWorkspaceChange(manifest.rootPath, manifest.selectedFilePath);
   }
   ```

**Rationale**:
- **Reuse existing components**: Leverages `SlintPadCallbackFunction` pattern already used for demo loading.
- **Simplicity**: No new callback mechanism needed.
- **Consistency**: Workspace switching works exactly like demo switching from user perspective.
- **Fast iteration**: Minimal changes to existing architecture.

**Constitution Compliance**:
- ✅ **Library-First & Reuse**: Reuses `SlintPadCallbackFunction` enum and callback pattern.
- ✅ **Simplicity**: One unified callback mechanism for all SlintPad actions.
- ✅ **Fast Iteration**: Avoids architectural redesign.

**Implementation Tasks** (to be added to tasks.md):
- Extend `SlintPadCallbackFunction` enum with `OpenWorkspace` variant.
- Add `editor.open_workspace()` method similar to `set_demo()`.
- Update callback handler in `index.ts` to handle `OpenWorkspace`.
- Add "Open Workspace" menu item that triggers callback with workspace path.

**Decision**: Store `expandedNodeIds: string[]` in `WorkspaceState` (persisted to localStorage).

**Implementation**:
- `WorkspaceTreeWidget` maintains a local `Set<string>` of expanded IDs.
- On folder click, toggle ID in set and re-render.
- On workspace save, convert set to array and include in `WorkspaceState`.
- On workspace restore, populate set from array.

**Rationale**:
- Simple, standard approach used by most tree libraries.
- Persisting expansion state improves UX (user returns to same tree view they left).

**Alternatives considered**: Always expand all folders (rejected: bad UX for large trees), always collapse (rejected: user loses context).

---

## Technology Choices Summary

| Technology | Choice | Rationale |
|------------|--------|-----------|
| Storage | Local filesystem via server API | SlintPad architecture includes local server for file I/O; workspace manifest stored as `.slintpad-workspace.json` in workspace root |
| Server API | HTTP REST endpoints | Simple, stateless; provides file read/write/list operations |
| Tree widget | Custom Lumino Widget | No new dependencies, full control, seamless integration |
| Code view | CodeViewWidget (generic) | Supports Monaco + text + images; simple type switch, extensible |
| Persistence format | JSON manifest file | Human-readable, editable, supports schema versioning; tree structure scanned from filesystem dynamically |
| Startup priority | URL params > last workspace > empty | Preserves demo sharing, restores last workspace when appropriate |
| Column width | Lumino `setRelativeSizes()` | Idiomatic Lumino API, avoids CSS conflicts |
| Tree state | `expandedFolderPaths` in manifest | Persists expanded folder paths in workspace manifest file |
| Wrapper communication | `window.postMessage` API | Standard browser API, cross-frame, no dependencies, optional (ignored if standalone) |
| Workspace switching | Reuse `SlintPadCallbackFunction` enum + callback pattern | Extends existing demo loading mechanism, reuses infrastructure, simplicity |

---

## Best Practices

### TypeScript

- Use strict type checking (`"strict": true` in `tsconfig.json`, already configured).
- Define interfaces for all data structures (`WorkspaceState`, `WorkspaceNode`, etc.).
- Avoid `any`; prefer `unknown` with type guards where dynamic types needed.

### Monaco Editor Integration

- Reuse `RegisteredFileSystemProvider` (already in use) for virtual file management.
- File URIs use `slintpad://` scheme (existing pattern).
- Use `monaco.editor.createModelReference()` for opening files (existing pattern in `editor_widget.ts`).

### Lumino Widgets

- Subclass `Widget` for custom components (`WorkspaceTreeWidget`, `CodeViewWidget`).
- Override `onAfterAttach()` and `onBeforeDetach()` for DOM event setup/teardown.
- Use `BoxLayout` or `StackedLayout` for internal widget layout if needed.

### Testing

- **Unit tests**: Use Node.js test runner (or add Jest/Vitest if needed; check if Playwright can run unit tests).
- **Integration tests**: Playwright for browser automation (already configured).
- **Screenshot tests**: Playwright's `expect(page).toHaveScreenshot()` for layout regression.

### Performance

- **Lazy loading**: If tree has >1000 nodes, render only visible nodes (virtual scrolling). For MVP, assume <1000 nodes and render all.
- **Debounce**: Debounce localStorage writes (e.g., save workspace 500ms after last change) to avoid excessive writes.

---

## Open Questions (Resolved)

All "NEEDS CLARIFICATION" items from Technical Context are now resolved. No open questions remain.

---

## Next Steps

Proceed to **Phase 1: Design & Contracts**:
1. Generate `data-model.md` (entities: Workspace, WorkspaceNode, etc.).
2. Define API contracts (internal TypeScript interfaces, no external API).
3. Generate `quickstart.md` (how to run SlintPad with workspace feature).
4. Update agent context (run `.specify/scripts/bash/update-agent-context.sh`).
