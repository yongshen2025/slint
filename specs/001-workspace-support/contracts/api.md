# API Contracts: Workspace support for SlintPad

**Feature**: 001-workspace-support  
**Date**: 2026-02-08  
**Phase**: 1 (Design & Contracts)

## Purpose

This document defines the internal TypeScript API contracts for the workspace feature. These are interfaces and method signatures for modules and widgets.

**Note**: This is an internal API (not exposed as REST/GraphQL). All contracts are TypeScript interfaces and class method signatures.

---

## Module: WorkspaceManager

**Responsibility**: Manage workspace persistence (save/load from localStorage) and validation.

### Interface

```typescript
/**
 * WorkspaceManager: Handles workspace persistence and state management.
 */
export class WorkspaceManager {
  /**
   * Load the active workspace from localStorage.
   * Returns null if no workspace exists or if data is invalid.
   */
  static loadWorkspace(): WorkspaceState | null;

  /**
   * Save the given workspace to localStorage as the active workspace.
   * Throws an error if validation fails.
   */
  static saveWorkspace(workspace: WorkspaceState): void;

  /**
   * Clear the active workspace from localStorage.
   */
  static clearWorkspace(): void;

  /**
   * Validate a workspace state object.
   * Returns an array of validation errors (empty if valid).
   */
  static validateWorkspace(workspace: WorkspaceState): string[];

  /**
   * Generate a new workspace ID (UUID or timestamp-based).
   */
  static generateWorkspaceId(): string;

  /**
   * Generate a new node ID (UUID or timestamp-based).
   */
  static generateNodeId(): string;
}
```

### Error Handling

- `loadWorkspace()`: Returns `null` on error (invalid JSON, validation failure, missing data). Logs errors to console for debugging.
- `saveWorkspace()`: Throws an error if validation fails (caller should catch and handle).
- `validateWorkspace()`: Returns array of error messages (e.g., `["Invalid version", "Missing workspaceId"]`).

---

## Widget: WorkspaceTreeWidget

**Responsibility**: Render the workspace tree (folders/files) and handle user interactions (expand/collapse, click).

### Interface

```typescript
/**
 * WorkspaceTreeWidget: Lumino widget for displaying workspace tree.
 */
export class WorkspaceTreeWidget extends Widget {
  /**
   * Constructor: Initialize tree widget.
   * @param onFileSelect - Callback when a file node is clicked.
   * @param onNodeExpand - Callback when a folder node is expanded/collapsed.
   */
  constructor(
    onFileSelect: (fileNode: WorkspaceNode) => void,
    onNodeExpand: (folderId: string, expanded: boolean) => void
  );

  /**
   * Set the root nodes and render the tree.
   */
  setRootNodes(nodes: WorkspaceNode[]): void;

  /**
   * Set the currently selected file node ID (for visual highlight).
   */
  setSelectedNodeId(nodeId: string | undefined): void;

  /**
   * Set the expanded folder node IDs (restore tree state).
   */
  setExpandedNodeIds(nodeIds: string[]): void;

  /**
   * Get the current set of expanded folder node IDs.
   */
  getExpandedNodeIds(): string[];

  /**
   * Re-render the tree (e.g., after node addition/removal).
   */
  refresh(): void;
}
```

### Events

- `onFileSelect(fileNode)`: Fired when user clicks a file node. Caller should load the file into `CodeViewWidget`.
- `onNodeExpand(folderId, expanded)`: Fired when user expands/collapses a folder. Caller should update `expandedNodeIds` and persist workspace state.

---

## Widget: CodeViewWidget

**Responsibility**: Display content in the upper pane (Monaco editor for .slint, plaintext, or image).

### Interface

```typescript
/**
 * CodeViewWidget: Generic content display widget.
 */
export class CodeViewWidget extends Widget {
  /**
   * Constructor: Initialize content view widget.
   */
  constructor();

  /**
   * Display content based on type.
   * @param contentType - Type of content ('slint', 'text', 'image').
   * @param content - Content to display (Monaco URI for 'slint', text string for 'text', URI for 'image').
   */
  setContent(contentType: ContentType, content: string | monaco.Uri): void;

  /**
   * Clear the content view (show empty state).
   */
  clear(): void;

  /**
   * Get the current Monaco editor instance (if contentType is 'slint').
   * Returns undefined if not using Monaco.
   */
  getMonacoEditor(): monaco.editor.IStandaloneCodeEditor | undefined;
}
```

### Content Display

- **'slint'**: Use Monaco editor (reuse existing `EditorWidget` logic for creating Monaco instance).
- **'text'**: Render in read-only Monaco editor OR `<pre>` element (decision during implementation).
- **'image'**: Render via `<img>` element with `src` set to content URI.

---

## New Endpoint: /api/workspace/open-demo

**Purpose**: Open a demo's workspace rooted at the directory containing a demo `.slint` file located in the repository. This endpoint resolves `location` relative to the repository root and returns `{ manifest, fileTree }` for consumption by the UI. The demo workspace is ephemeral and the server will not set it as the last opened workspace.

**Request**: GET /api/workspace/open-demo?location=<repo-relative-path-to-demo-file>
- `location` (string): Repository relative path to a demo `.slint` file, e.g., `demos/printerdemo/ui/printerdemo.slint`.

**Response**: 200 OK
```json
{
  "manifest": { /* WorkspaceManifest */ },
  "fileTree": [ /* WorkspaceNode[] */ ]
}
```

**Errors**:
- 400: Invalid or missing `location` parameter
- 404: Demo directory not found
- 500: Internal server error


## Modified Module: EditorWidget

**Changes**: Remove auto-demo-load logic from `open_default_content()`.

### Modified Method

```typescript
/**
 * EditorWidget: Multi-file editor manager (existing module, modified).
 */
export class EditorWidget extends Widget {
  // ... existing methods ...

  /**
   * Open default content on startup.
   * MODIFIED: Check URL params first, then workspace, then empty state (no auto-demo).
   */
  private async open_default_content(): Promise<void>;

  /**
   * NEW: Restore workspace from WorkspaceState.
   * @param workspace - Workspace state to restore.
   */
  restoreWorkspace(workspace: WorkspaceState): void;

  /**
   * EXISTING: Set demo (now only called on explicit user action, not auto-load).
   */
  public set_demo(location: string): Promise<monaco.Uri | null>;
}
```

### Behavior Change

**Before**: `open_default_content()` auto-loads a demo if no URL params present.  
**After**: `open_default_content()` checks workspace first, only loads demo if explicitly requested via URL param or menu action.

---

## Modified Module: index.ts

**Changes**: Adjust layout to use 25% code column width and integrate workspace widgets.

### Modified Setup Function

```typescript
/**
 * Setup SlintPad main layout.
 * MODIFIED: Add workspace tree, code view, adjust column sizes.
 */
function setup(lsp: Lsp): void {
  const editor = new EditorWidget(lsp);
  const preview = new PreviewWidget(/* ... */);

  // NEW: Create workspace widgets
  const codeView = new CodeViewWidget();
  const workspaceTree = new WorkspaceTreeWidget(
    (fileNode) => {
      // Load file into codeView
      codeView.setContent(fileNode.contentType, fileNode.filePath);
    },
    (folderId, expanded) => {
      // Update workspace state and persist
      // ...
    }
  );

  // Create vertical split for code column (upper: codeView, lower: workspaceTree)
  const codeSplit = new SplitPanel({ orientation: "vertical" });
  codeSplit.addWidget(codeView);
  codeSplit.addWidget(workspaceTree);
  codeSplit.setRelativeSizes([60, 40]);  // Upper 60%, lower 40% (adjustable)

  // Create main horizontal split (preview: 75%, code: 25%)
  const main = new SplitPanel({ orientation: "horizontal" });
  main.id = "main";
  main.addWidget(preview);
  main.addWidget(codeSplit);  // Code column with vertical split
  main.setRelativeSizes([75, 25]);  // Enforce 25% for code column

  Widget.attach(main, document.body);
}
```

---

## TypeScript Types (contracts/types.ts)

**File**: `tools/slintpad/src/types.ts` (extend existing types file).

```typescript
/**
 * Workspace state persisted to localStorage.
 */
export interface WorkspaceState {
  version: number;
  workspaceId: string;
  name: string;
  rootNodes: WorkspaceNode[];
  selectedFileId?: string;
  expandedNodeIds: string[];
  lastModified: number;
}

/**
 * Node in workspace tree (folder or file).
 */
export interface WorkspaceNode {
  id: string;
  type: 'folder' | 'file';
  name: string;
  children?: WorkspaceNode[];
  filePath?: string;
  contentType?: ContentType;
}

/**
 * Content type discriminator for CodeViewWidget.
 */
export type ContentType = 'slint' | 'text' | 'image';
```

---

## Storage Contract (localStorage)

**Key**: `slintpad:workspace:active`  
**Value**: JSON-serialized `WorkspaceState`

### Example

```javascript
// Save
localStorage.setItem('slintpad:workspace:active', JSON.stringify(workspaceState));

// Load
const json = localStorage.getItem('slintpad:workspace:active');
const workspaceState = json ? JSON.parse(json) : null;
```

---

## Validation Contract

`WorkspaceManager.validateWorkspace()` enforces the following rules:

1. `version` must be `1`.
2. `workspaceId` must be non-empty string.
3. `rootNodes` must be an array (can be empty).
4. All `WorkspaceNode.id` values must be unique.
5. Folder nodes must have `children` array.
6. File nodes must have `filePath` and `contentType`.
7. `selectedFileId`, if set, must reference an existing file node.
8. `expandedNodeIds` must reference existing folder nodes (invalid IDs are filtered, not rejected).

**Returns**: Array of error messages (empty array if valid).

---

## Notes

- All contracts are TypeScript interfaces (compile-time only; no runtime validation beyond what `WorkspaceManager` provides).
- Error handling: Use `try/catch` for localStorage access (quota exceeded, etc.).
- Future: Consider adding JSON schema validation library (e.g., `zod`, `ajv`) for robust runtime validation.

---

## Wrapper Communication Contract

**Purpose**: Notify parent window (if SlintPad is embedded in iframe) when workspace state changes.

### Event Payload Interfaces

```typescript
/**
 * WorkspaceChangeEvent: Emitted when workspace is loaded, cleared, or file selection changes.
 */
interface WorkspaceChangeEvent {
  type: 'slintpad:workspace-changed';
  workspacePath: string | null;       // null if no workspace loaded
  selectedFilePath: string | null;    // null if no file selected
}

/**
 * FileChangeEvent: Emitted when file content is modified (optional for MVP).
 */
interface FileChangeEvent {
  type: 'slintpad:file-changed';
  filePath: string;
}
```

### Module: ParentNotifier

**Responsibility**: Send postMessage events to parent window (iframe wrapper).

```typescript
/**
 * Notify parent window of workspace change.
 * Does nothing if not running in iframe.
 */
export function notifyParentWorkspaceChange(
  workspacePath: string | null,
  selectedFilePath: string | null
): void;

/**
 * Notify parent window of file content change.
 * Does nothing if not running in iframe.
 */
export function notifyParentFileChange(filePath: string): void;
```

### Implementation

```typescript
// tools/slintpad/src/parent_notifier.ts

export function notifyParentWorkspaceChange(
  workspacePath: string | null,
  selectedFilePath: string | null
): void {
  if (window.parent !== window) {  // Check if in iframe
    const event: WorkspaceChangeEvent = {
      type: 'slintpad:workspace-changed',
      workspacePath,
      selectedFilePath
    };
    window.parent.postMessage(event, '*');  // Use specific origin in production
  }
}

export function notifyParentFileChange(filePath: string): void {
  if (window.parent !== window) {
    const event: FileChangeEvent = {
      type: 'slintpad:file-changed',
      filePath
    };
    window.parent.postMessage(event, '*');
  }
}
```

### Wrapper (Parent Window) Integration

```typescript
// Parent window listens to messages from SlintPad iframe

window.addEventListener('message', (event) => {
  // Optional: Validate origin in production
  // if (event.origin !== 'https://slintpad.example.com') return;

  if (event.data.type === 'slintpad:workspace-changed') {
    console.log('Workspace path:', event.data.workspacePath);
    console.log('Selected file:', event.data.selectedFilePath);
    // Update window title, save session state, etc.
  } else if (event.data.type === 'slintpad:file-changed') {
    console.log('File modified:', event.data.filePath);
    // Trigger autosave, dirty state indicator, etc.
  }
});
```

### When to Call

- **`notifyParentWorkspaceChange()`**:
  - After `WorkspaceManager.loadWorkspace()` completes
  - After `WorkspaceManager.clearWorkspace()`
  - When user selects a file in `WorkspaceTreeWidget`

- **`notifyParentFileChange()`** (optional for MVP):
  - When file content is modified in Monaco editor (debounced)

### Security Notes

- Replace `'*'` with specific allowed origins in production (e.g., `'https://app.example.com'`)
- Parent window should validate `event.origin` before processing messages
- Event type prefixed with `slintpad:` to avoid conflicts with other iframe messages

---

## Workspace Switching via Callback Pattern

**Purpose**: Extend existing `SlintPadCallbackFunction` enum to support workspace switching, reusing the demo loading pattern.

### Extension to SlintPadCallbackFunction (Rust)

```rust
// tools/lsp/preview/connector/wasm.rs

#[wasm_bindgen]
pub enum SlintPadCallbackFunction {
    OpenDemoUrl,
    ShowAbout,
    CopyPermalink,
    OpenWorkspace,  // NEW: Triggers workspace open/switch
}
```

### Callback Handler Update (TypeScript)

```typescript
// tools/slintpad/src/index.ts

const preview = new PreviewWidget(
    lsp,
    (url: string) => editor.map_url(url),
    url_style ?? "",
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
    },
);
```

### EditorWidget.open_workspace() Method

```typescript
// tools/slintpad/src/editor_widget.ts

/**
 * Open workspace from filesystem path.
 * Follows same pattern as set_demo(): clears editors, loads workspace, updates UI.
 */
public async open_workspace(workspacePath: string): Promise<void> {
    // Clear current editors
    this.clear_editors();
    
    // Load workspace via server API
    const response = await fetch(`/api/workspace/open?path=${encodeURIComponent(workspacePath)}`);
    if (!response.ok) {
        console.error('Failed to open workspace:', workspacePath);
        return;
    }
    
    const { manifest, fileTree } = await response.json();
    
    // Populate workspace tree widget
    this.#workspace_tree.loadTree(fileTree);
    
    // Load selected file if exists
    if (manifest.selectedFilePath) {
        const fileResponse = await fetch(`/api/workspace/file?path=${encodeURIComponent(manifest.selectedFilePath)}`);
        const content = await fileResponse.text();
        this.open_file_with_content(
            monaco.Uri.file(manifest.selectedFilePath),
            content
        );
    }
    
    // Notify parent window
    notifyParentWorkspaceChange(manifest.rootPath, manifest.selectedFilePath);
}
```

### Rationale

- **Reuses existing infrastructure**: `SlintPadCallbackFunction` enum and callback pattern already used for `OpenDemoUrl`.
- **Consistency**: Workspace switching works like demo switching (menu → callback → editor method).
- **Simplicity**: No new callback mechanism needed.
- **Constitution compliance**: Satisfies "Reuse existing components" principle.
