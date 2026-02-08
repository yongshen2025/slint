
# SlintPad

This directory contains the frontend code for SlintPad, the online code editor
which is hosted on https://slint.dev/editor (last stable) and
https://slint.dev/snapshots/master/editor (nightly).

You need to install the following components:
* **[Node.js](https://nodejs.org/download/release/)** (v20. or newer)
* **[pnpm](https://www.pnpm.io/)**

To try it out locally type this in this directory:

```sh
## only need to run this once
pnpm install
pnpm build:wasm_interpreter  # Build the wasm interpreter used in `preview.html`
pnpm build:wasm_lsp          # Build the wasm LSP used by the text editor

## Run this to refresh slintpad (dev mode!)
pnpm start                   # Run in development mode

## Run this to refresh slintpad (build mode!)
pnpm build                   # Build the web UI code
pnpm preview              # Start a server serving the slintpad UI
```

## Documentation

The `index.html` page contains a code editor and every key press reload the preview.
The `preview.html` page contains only the preview and the code must be given via query parameter.

-   `?load_url=` query argument make it possible to load the .slint code directly from an URL.
    If the slint code contains relative path for imports or images, they are loaded relative to
    that slint file. That way it is possible to load code from github (via raw.githubusercontent)
    or gists.

    Example: this loads the printerdemo.slint file from the github URL

    -   https://slint.dev/editor?load_url=https://raw.githubusercontent.com/slint-ui/slint/master/demos/printerdemo/ui/printerdemo.slint
    -   https://slint.dev/editor/preview.html?load_url=https://raw.githubusercontent.com/slint-ui/slint/master/demos/printerdemo/ui/printerdemo.slint

-   `?snippet=` query argument, followed by the URL-encoded slint code, will simply load this code.

    Example: a simple code with "Hello Slint"

    -   https://slint.dev/editor/?snippet=_+%3A%3D+Text+%7B+text%3A+%22Hello+Slint%22%3B+%7D
    -   https://slint.dev/editor/preview.html?snippet=_+%3A%3D+Text+%7B+text%3A+%22Hello+Slint%22%3B+%7D

-   `?style=` query argument, followed by the name of the style to use.

    Example: The "Hello Slint" using different styles

    -   https://slint.dev/editor/?snippet=_+%3A%3D+Text+%7B+text%3A+%22Hello+Slint%22%3B+%7D?style=fluent-dark
    -   https://slint.dev/editor/preview.html?snippet=_+%3A%3D+Text+%7B+text%3A+%22Hello+Slint%22%3B+%7D?style=material

-   `?gz=` Like `?snippet=` but compressed with gzip and base64 encoded.

-   `?lib=lib_name=<url>` query argument, followed by the name of the library and the URL to load it from.

    Example: The to use the `@material` library:

     -   https://slint.dev/editor/?lib=material=https://raw.githubusercontent.com/slint-ui/material-components/refs/heads/master/material.slint

## Workspace Feature (Phase 1-5 Implementation)

SlintPad now supports workspace management for local development. The workspace feature allows you to:
- Open a local folder as a workspace
- Browse files in a tree view
- Restore your last workspace on startup
- Persist UI state (expanded folders, selected files)

### Running the Local Server

The workspace feature requires a local server to access filesystem:

```sh
# Start the server (development mode)
pnpm dev:server

# The server runs on http://localhost:3001 by default
# Configure via PORT environment variable if needed
```

### Using Workspaces

1. **Start the server**: Run `pnpm dev:server` in one terminal
2. **Start SlintPad**: Run `pnpm start` in another terminal
3. **Open a workspace**: Currently done programmatically via API (UI integration in Phase 6)

The workspace manifest (`.slintpad-workspace.json`) is automatically created in your workspace root directory.

**Demo Workspaces**: When you open a demo via `?load_demo=demos/xyz/ui/main.slint`, SlintPad will automatically show a demo workspace rooted at the demo's directory and populate the workspace tree below the code view. This demo workspace is ephemeral and will not replace your last saved workspace unless you explicitly save it (e.g., via a "Use as workspace" action to be implemented in Phase 6).

### Workspace Manifest Format

```json
{
  "version": 1,
  "workspaceId": "ws-1234567890-abc123",
  "name": "My Project",
  "rootPath": "/absolute/path/to/workspace",
  "selectedFilePath": "ui/main.slint",
  "expandedFolderPaths": ["ui", "ui/components"],
  "lastModified": 1234567890000
}
```

### Implementation Status

**Completed (Phases 1-5)**:
- ✅ Server API endpoints (GET/POST workspace files, manifest operations)
- ✅ Client WorkspaceManager (API wrapper with validation)
- ✅ WorkspaceTreeWidget (file tree with expand/collapse)
- ✅ CodeViewWidget (file content display)
- ✅ Workspace restoration on startup
- ✅ 25% code column layout with vertical split
- ✅ File selection and manifest persistence
- ✅ Expanded folder state persistence

**Pending (Phase 6+)**:
- Menu items for "Open Workspace"
- Wrapper communication API (postMessage for iframe parent)
- Integration tests (Playwright)
- Screenshot regression tests

### Architecture

- **Server**: Express HTTP server in `server/` directory
- **Client**: TypeScript modules in `src/` directory
  - `workspace_manager.ts`: API client and validation
  - `workspace_tree_widget.ts`: Lumino tree widget
  - `code_view_widget.ts`: Generic content display
  - `editor_widget.ts`: Extended with workspace support
  - `types.ts`: TypeScript interfaces for workspace data

- **Storage**: Workspace manifest stored as `.slintpad-workspace.json` in workspace root
- **Layout**: Main window split 75% preview / 25% code column, code column split 60% editor / 40% (code view + tree)

### Development

Type checking:
```sh
pnpm type-check
```

Linting:
```sh
pnpm lint
pnpm lint:fix
```

Testing (when implemented):
```sh
pnpm test          # Run Playwright tests
pnpm test:ui       # Run tests in UI mode
```

### Fast development startup

`pnpm start` now starts the Vite dev server only (fast) and does not re-run the full wasm build every time. Use:

```sh
pnpm start         # Fast: start Vite (use this for quick UI dev)
pnpm start:full    # Full: clean + build wasm LSP + start Vite (use when wasm code changed)
pnpm run watch:wasm  # Watch and rebuild the wasm LSP when Rust sources change (requires chokidar-cli)
```

This avoids the ~40s wasm-pack/wasm-bindgen step on every `pnpm start` while keeping the full workflow available when needed.
