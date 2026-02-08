# Feature Specification: Workspace support for SlintPad

**Feature Branch**: `001-workspace-support`  
**Created**: 2026-02-08  
**Status**: Draft  
**Input**: User description: "Add workspace concept to SlintPad: On startup demos should NOT be auto-loaded. Instead, if a workspace was active when SlintPad was closed, restore that workspace on startup; if no workspace exists, do nothing and display nothing. Change UI so the Slint code column is 25% width by default and split vertically: the upper area shows the currently selected single `.slint` file, the lower area shows the workspace tree (folders and files) with expand/collapse. Clicking a `.slint` file in the tree loads it into the upper code view. Demos only load when the user clicks their menu entries. Persistence of the "active workspace" is required across sessions. Focus on fast development, simple design, and maximum reuse of existing components."

## User Scenarios & Testing *(mandatory)*

**Constitution Compliance (mandatory)**

- The spec MUST state which Constitution principles this feature satisfies (Library-First, Reuse, Simplicity, Test-First, Fast Iteration, Stability) and how each is addressed.
- The spec MUST identify existing modules/components to be reused or justify new ones, and include the testing scope (unit/integration/screenshot/contract tests).
- For public API changes include a migration plan and the version-impact (MAJOR/MINOR/PATCH).

<!--
  IMPORTANT: User stories should be PRIORITIZED as user journeys ordered by importance.
  Each user story/journey must be INDEPENDENTLY TESTABLE - meaning if you implement just ONE of them,
  you should still have a viable MVP (Minimum Viable Product) that delivers value.
  
  Assign priorities (P1, P2, P3, etc.) to each story, where P1 is the most critical.
  Think of each story as a standalone slice of functionality that can be:
  - Developed independently
  - Tested independently
  - Deployed independently
  - Demonstrated to users independently
-->

### User Story 1 - Restore previous workspace on startup (Priority: P1)

As a user who worked on a SlintPad workspace, when I re-open SlintPad I expect my previous workspace to be restored so I can continue where I left off — and demos must NOT be auto-loaded on startup.

**Why this priority**: Restoring the last active workspace is the core of the feature: it avoids unexpected demo execution and provides a returning user experience.

**Independent Test**: Create or select a workspace, ensure at least one file is present and optionally one file is selected, close the SlintPad window/tab, re-open SlintPad → verify the workspace tree and the previously selected file are restored; verify the preview area remains inactive until the user explicitly runs a file or clicks a demo menu item.

**Acceptance Scenarios**:

1. **Given** SlintPad was closed with workspace "W" active and file "F" selected, **When** SlintPad is opened, **Then** workspace "W" is restored, file "F" is loaded into the code view, and the preview is *not* automatically executed (preview remains inactive).
2. **Given** no previous workspace was active when SlintPad was closed, **When** SlintPad is opened, **Then** no workspace is shown and the preview and code view remain empty.

---

### User Story 2 - Workspace-aware UI layout (Priority: P1)

As a user, I want the code column to occupy 25% of the window by default, and to have that column split into an upper file editor (showing a single `.slint` file) and a lower workspace tree (folders & files) so I can navigate files easily.

**Why this priority**: The UI layout change is required to surface the workspace tree and provide a single-file focused code view.

**Independent Test**: Open SlintPad, check that the code column width is 25% of the window (allow small tolerance), the upper area shows the selected `.slint` file's content only, and the lower area shows the workspace tree.

**Acceptance Scenarios**:

1. **Given** any SlintPad window, **When** the workspace view is visible, **Then** the code column default width must be 25% of total window width and must be split vertically into (A) top: file view showing one selected `.slint` file, (B) bottom: workspace tree with folders & files displayed.
2. **Given** a `.slint` file is selected in the tree, **When** it is clicked, **Then** its content appears in the top code view and the preview remains inactive until the user triggers execution.

---

### User Story 3 - Workspace tree interactions (Priority: P2)

As a user navigating a workspace, I want to expand/collapse folders and click files to load them into the code view so I can quickly navigate and edit files in the workspace.

**Why this priority**: Tree interactions are the main navigation affordance for a workspace.

**Independent Test**: Use the tree to expand several nested folders, open multiple files and verify each click loads the corresponding `.slint` file into the top code area.

**Acceptance Scenarios**:

1. **Given** a workspace with nested folders and files, **When** a folder is clicked, **Then** it toggles expand/collapse and displays child folders/files.
2. **Given** a `.slint` file visible in the tree, **When** the file node is clicked, **Then** the file content is displayed in the upper code view.

---

### User Story 4 - Demo-linked workspace (Priority: P2)

As a user who opens a demo, I want SlintPad to automatically set the demo's workspace to the path containing the demo's default `.slint` file and surface the workspace structure below the code view so I can inspect and navigate the demo's files while editing or running the demo.

**Why this priority**: Showing a demo's workspace improves discoverability and allows users to explore supporting files (assets, subcomponents) without manually setting up the workspace.

**Independent Test**: Open a demo via `?load_demo=demos/xyz/ui/main.slint` and verify that the workspace tree is populated with files from `demos/xyz/` (or the demo's directory) and that the demo's main file is opened in the top code view. The demo workspace should be treated as an ephemeral workspace (not persisted as the last workspace) unless the user explicitly saves or selects "Use as workspace".

**Acceptance Scenarios**:

1. **Given** the user opens a demo with `?load_demo=path/to/demo/ui/main.slint`, **When** the demo loads, **Then** the workspace tree is populated with files rooted at `path/to/demo/` and the demo's default `.slint` file is opened in the code view.
2. **Given** the demo's workspace is shown, **When** the user clicks files in the tree, **Then** their contents appear in the top code view and the preview can be explicitly run by the user.
3. **Given** the demo workspace is ephemeral, **When** the user closes SlintPad, **Then** the demo workspace is not saved as the last workspace (unless the user explicitly saves it via manifest persist action).

---

### Edge Cases

- Workspace manifest references files that no longer exist: display missing-file placeholder in tree and do not crash; allow user to remove the broken reference.
- Large workspaces (1000+ nodes): tree rendering must remain responsive; lazy-load subtrees if necessary.
- Conflicting file names in different folders: tree must show full path or disambiguate so user can choose correct file.
- Workspace file content fails to parse: show parse error in the file view and do not auto-run the preview.


## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: On startup, SlintPad MUST NOT auto-load demos; it MUST check for a last active workspace and restore it if present.
- **FR-002**: If a last active workspace exists, SlintPad MUST restore the workspace tree and the previously selected file into the code view (but MUST NOT automatically execute or run the preview content).
- **FR-003**: If no previous workspace exists, SlintPad MUST not display any files or run any demos and must show an empty workspace state.
- **FR-004**: The code column MUST default to 25% of the window width and be split vertically into (top) single-file code view and (bottom) workspace tree view.
- **FR-005**: The workspace tree MUST support expand/collapse folders and file nodes; clicking a `.slint` file node MUST load its content into the top code view.
- **FR-006**: Demos MUST only be loaded/executed when explicitly triggered by the user via the demo menu or a Run action.
- **FR-007**: The feature MUST include unit tests for tree and view components, integration tests for startup/restore behavior, and at least one screenshot/regression test to verify layout.
- **FR-008**: The workspace persistence format (`.slintpad-workspace.json` manifest file in workspace root) and server API contract (file read/write/list endpoints) MUST be documented and backward-compatible with future enhancements (migration notes in the plan if changing later).
- **FR-009**: The local server MUST provide APIs for: (a) listing directory contents, (b) reading file content, (c) writing file content, (d) watching file changes (optional for MVP). Communication protocol must be defined (HTTP REST or WebSocket).
- **FR-010**: System MUST notify parent window (if SlintPad is embedded in iframe) when workspace path or active file changes, enabling wrapper applications to track workspace state and update external UI accordingly.

### Key Entities

- **Workspace**: Container representing a set of folders/files and UI state (id, name, root nodes, last selected file id, last modified timestamp).
- **WorkspaceNode**: A node in the workspace tree (type: folder or file; name; children for folder; for files: path and file-id).
- **SlintFile**: Represents a `.slint` file (id, display name, textual content, last modified timestamp).
- **UIState**: Ephemeral state (selected file id, tree expansion state, column sizes).

### Assumptions & Clarifications

- **Architecture**: SlintPad uses web technologies for the UI but workspace file operations (read/write/watch files, directory listing) require filesystem access beyond browser sandbox capabilities. The application includes a local server component (packaged with the app, e.g., via Electron/Tauri or local HTTP server) that handles file I/O. The web UI communicates with this local server via HTTP/WebSocket APIs for workspace operations.
- **Persistence**: Workspace metadata (tree structure, last selected file, expanded folders) is stored as a workspace manifest file (e.g., `.slintpad-workspace.json`) in the workspace root directory on the local filesystem. File content is read directly from the local filesystem via the server API.
- **Implementation Pattern Reuse**: Workspace open/switch MUST reuse the existing demo loading mechanism (specifically the `set_demo()` method pattern and callback-driven architecture using `SlintPadCallbackFunction` enum). This follows the Constitution's principle of "Reuse existing components" and simplifies integration with the current codebase.
- **Wrapper Communication**: When SlintPad is embedded in an iframe (e.g., Electron wrapper, desktop app shell, browser extension), the parent window needs to be notified of workspace changes (workspace path, active file) for state synchronization, window title updates, and external save operations. The implementation MUST use `window.postMessage` API for cross-frame communication.
- **NEEDS CLARIFICATION**: Should the 25% code column be fixed or resizable by the user? Suggested default: default width 25% but allow dragging to resize (resizability increases complexity). Please choose one.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: If a workspace was active when SlintPad was closed, it is restored on next startup in >= 95% of trials and within 1 second of app initialization in normal network/CPU conditions.
- **SC-002**: When a `.slint` file in the workspace tree is clicked, its content appears in the top code view within 200 ms in normal conditions.
- **SC-003**: By default the code column renders at 25% of the window width (±2% tolerance) on first load.
- **SC-004**: Demos are not automatically executed on startup; demos only run when explicitly triggered by the user (verified by automated tests).
- **SC-005**: Unit and integration tests for the workspace restore and navigation cover the new code paths and are included in CI; screenshot/regression tests verify the new layout and pass in CI.
- **SC-006**: No regressions in core demo-loading flow (smoke tests for demo menu) — existing demo behavior continues to work when user clicks to open a demo.

**Acceptance**: The feature is considered ready when all SC items are met, tests are added and pass in CI, and a maintainer approves the plan/spec compliance with the Constitution requirements listed in this document.
