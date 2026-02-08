---
description: "Task list for Workspace support in SlintPad"
---

# Tasks: Workspace support for SlintPad (001-workspace-support)

**Input**: Design documents from `/specs/001-workspace-support/`  
**Prerequisites**: `plan.md`, `spec.md`, `research.md`, `data-model.md`, `contracts/api.md`  
**Constitution Compliance**: Plan includes "Constitution Check" ✅

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Initialize repository-level changes and create skeletons for the server & client artifacts. These tasks can run in parallel where noted.

- [X] T001 [P] Create server skeleton in `tools/slintpad/server/` with an Express (or minimal) HTTP server and basic routing (`tools/slintpad/server/server.ts`) (server-side)
- [X] T002 [P] Add `pnpm` dev script for running the local server in `tools/slintpad/package.json` (e.g., `dev:server`) and document usage in `tools/slintpad/README.md`
- [X] T003 [P] Add TypeScript types file `tools/slintpad/src/types.ts` (extend existing types) and include `WorkspaceManifest`, `WorkspaceNode`, `ContentType` interfaces
- [X] T004 [P] Add client-side `tools/slintpad/src/workspace_manager.ts` (client wrapper calling server API per `contracts/api.md`) with stubbed methods (`loadWorkspace`, `saveWorkspace`, `clearWorkspace`, `openWorkspace`)
- [X] T005 [P] Create empty widget skeleton files: `tools/slintpad/src/workspace_tree_widget.ts` and `tools/slintpad/src/code_view_widget.ts` (Lumino Widget subclasses)
- [X] T006 [P] Create server-side tests skeleton `tools/slintpad/tests/server.test.ts` and client-side unit test skeleton `tools/slintpad/tests/workspace-manager.test.ts`
- [X] T007 Initialize `tools/slintpad/src/server_routes.ts` to declare API endpoints (for `GET /api/workspace/open`, `GET /api/workspace/file`, `POST /api/workspace/file`, `GET /api/workspace/list`, `PUT /api/workspace/manifest`, `GET /api/workspace/last`)

**Checkpoint**: Server and client skeletons exist; project scripts updated and tests stubbed.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Implement server API and client persistence logic. This phase MUST complete before user stories begin.

- [X] T008 [P] Implement server endpoint `GET /api/workspace/open?path=` that reads `<path>/.slintpad-workspace.json` (if present), scans filesystem under `<path>` to build a minimal file tree, and returns `{ manifest, fileTree }` (server-side) (file: `tools/slintpad/server/server.ts` and `tools/slintpad/server/fs_utils.ts`)
- [X] T009 [P] Implement server endpoint `GET /api/workspace/file?path=` to read files relative to workspace root and return file content (server-side) (`tools/slintpad/server/server.ts`)
- [X] T010 [P] Implement server endpoint `POST /api/workspace/file?path=` to write file content to disk (server-side) and return success or error
- [X] T011 [P] Implement `GET /api/workspace/list?path=` to list directory contents (server-side)
- [X] T012 [P] Implement `PUT /api/workspace/manifest` to write/update `.slintpad-workspace.json` manifest in workspace root (server-side)
- [X] T013 [P] Implement `GET /api/workspace/last` to return last opened workspace path (server-side) and update server's last-opened tracking when a workspace is opened
- [X] T014 Implement client-side `tools/slintpad/src/workspace_manager.ts` methods to call the server APIs (loadWorkspace, saveWorkspace, openWorkspace, clearWorkspace) and include runtime validation per `contracts/api.md` (client-side)
- [ ] T015 [P] Add server-side unit tests for all the endpoints (`tools/slintpad/tests/server.test.ts`) and run them locally in CI job; ensure proper error handling for missing files / permissions
- [ ] T016 [P] Add unit tests for `WorkspaceManager` (client-side) validating request/response handling and validation logic (`tools/slintpad/tests/workspace-manager.test.ts`)
- [ ] T017 Add a document in `specs/001-workspace-support/` describing the server API contract and example responses (`specs/001-workspace-support/contracts/api.md` already exists, update if needed)

**Checkpoint**: Server API is functional and the client wrapper communicates with it; basic tests pass.

---

## Phase 3: User Story 1 - Restore previous workspace on startup (Priority: P1) 🎯 MVP

**Goal**: Restore last active workspace on startup and ensure demos are NOT auto-loaded unless explicitly requested.

**Independent Test**: Start SlintPad without URL params; server returns `GET /api/workspace/last` with a path → SlintPad loads workspace and the previously selected file appears in the code view; preview is NOT auto-run.

- [X] T018 [US1] Update `tools/slintpad/src/index.ts` / `tools/slintpad/src/editor_widget.ts` to check `GET /api/workspace/last` if no URL params are present and call `workspace_manager.openWorkspace(path)` to restore workspace
- [X] T019 [US1] Implement `workspace_manager.openWorkspace(path)` to call `GET /api/workspace/open` and populate the `WorkspaceTreeWidget` with `fileTree` and load selected file into `CodeViewWidget`
- [ ] T020 [US1] Add integration Playwright tests in `tools/slintpad/tests/smoke-test.spec.ts` for "Restore workspace on startup" scenario (automated: start server, write a test manifest and files, launch UI with no params, assert workspace tree restored and file content loaded)
- [ ] T021 [US1] Add end-to-end test ensuring that `?load_demo=` still takes precedence over workspace restoration (no regression)
- [ ] T022 [US1] Add server-side handling for missing manifest: return 204/empty response; client must show empty workspace UI gracefully

### User Story 4 - Demo-linked workspace (Priority: P2)

**Goal**: When a demo is opened (via `?load_demo=` or demo menu), the demo's workspace should be set to the directory containing the default demo `.slint` file and the workspace structure should be displayed below the code view. The demo workspace is ephemeral and should not override saved last-workspace unless explicitly persisted by the user.

- [ ] T043 [US4] Implement server endpoint `GET /api/workspace/open-demo?location=` that resolves demo `location` to an absolute path inside the repository (validate input), builds a file tree rooted at the demo directory, and returns `{ manifest, fileTree }` **without** updating `lastWorkspace` on the server (server-side)
- [ ] T044 [US4] Add `WorkspaceManager.openDemoWorkspace(location)` client method that calls `/api/workspace/open-demo?location=` and validates the returned manifest (client-side)
- [ ] T045 [US4] Update `EditorWidget.set_demo(location)` to call `open_demo_workspace(location)` after loading the demo content; add `editor.open_demo_workspace(location)` which populates the workspace tree and sets an ephemeral manifest in the editor (client-side)
- [ ] T046 [US4] Add Playwright integration test verifying that `?load_demo=` loads the demo file into the code view and displays the workspace tree rooted at the demo directory (integration test)
- [ ] T047 [US4] Update `specs/001-workspace-support/contracts/api.md` and `tools/slintpad/README.md` to document `/api/workspace/open-demo` and the demo-workspace behavior (docs)

**Checkpoint**: US1 passes integration tests and does not break demo behavior.

---

## Phase 4: User Story 2 - Workspace-aware UI layout (Priority: P1)

**Goal**: Re-layout SlintPad so the code column is 25% width and split vertically into upper code view (single file) and lower workspace tree.

**Independent Test**: Open SlintPad and confirm the code column is ~25% width and split vertically; confirm upper area shows single selected file content.

- [X] T023 [US2] Implement `CodeViewWidget` (`tools/slintpad/src/code_view_widget.ts`) supporting at minimum `setContent('slint', monaco.Uri)` and `clear()` (Monaco integration)
- [X] T024 [US2] Implement `WorkspaceTreeWidget` (`tools/slintpad/src/workspace_tree_widget.ts`) rendering file/folder nodes, with click callbacks for file selection and folder expand/collapse
- [X] T025 [US2] Update `tools/slintpad/src/index.ts` to create a vertical `SplitPanel` for the code column and set `main.setRelativeSizes([75, 25])` and `codeSplit.setRelativeSizes([60, 40])` (upper/lower) as default
- [X] T026 [US2] Add CSS rules in `tools/slintpad/styles/` to style the tree and ensure layout is stable across window sizes (`tools/slintpad/styles/workspace.css`)
- [ ] T027 [US2] Add a Playwright screenshot test that asserts the layout (25% code column) and commit the reference image to `tools/slintpad/tests/screenshots/`

**Checkpoint**: US2 layout confirmed by screenshots and visual tests.

---

## Phase 5: User Story 3 - Workspace tree interactions (Priority: P2)

**Goal**: Implement expand/collapse, file click loading, manifest updates (expanded folders, selected file), and persisted UI state.

**Independent Test**: Expand nested folders, click files to load them into the code view, check that manifest is updated via `PUT /api/workspace/manifest` and server writes `.slintpad-workspace.json` correctly.

- [X] T028 [US3] Implement folder expand/collapse logic and track `expandedFolderPaths` in memory; emit `PUT /api/workspace/manifest` to persist UI state on change
- [X] T029 [US3] Hook file click events in `WorkspaceTreeWidget` to call `CodeViewWidget.setContent()` and set `selectedFilePath` in manifest via `PUT /api/workspace/manifest`
- [X] T030 [US3] Implement placeholder behavior for missing files (show "missing file" marker in tree and do not crash when clicked)
- [ ] T031 [US3] Add integration tests (Playwright) for tree interactions and manifest updates; add server tests to ensure manifest writing behaves correctly

**Checkpoint**: US3 interactions work and manifest persists UI state.

---

## Phase 6: Polish & Cross-Cutting Concerns

**Purpose**: Clean up, docs, CI, wrapper communication, and packaging notes for the local server.

- [ ] T032 [P] Update `tools/slintpad/README.md` with instructions for running the local server and workflow for workspace management
- [ ] T033 [P] Add CI job steps to start the local server before running Playwright tests (update `.github/workflows/ci.yaml` or `tools/slintpad/playwright.config.ts` as needed)
- [X] T034 [P] **NEW**: Extend `SlintPadCallbackFunction` enum in `tools/lsp/preview/connector/wasm.rs` to add `OpenWorkspace` variant for workspace switching (reuses existing callback pattern)
- [X] T035 [P] **NEW**: Add `editor.open_workspace(workspacePath)` method in `tools/slintpad/src/editor_widget.ts` following same pattern as `set_demo()` (clears editors, loads workspace via server API, notifies parent)
- [X] T036 [P] **NEW**: Update callback handler in `tools/slintpad/src/index.ts` to handle `SlintPadCallbackFunction.OpenWorkspace` and call `editor.open_workspace(args)`
- [ ] T037 [P] **NEW**: Implement `notifyParentWorkspaceChange()` and `notifyParentFileChange()` helper functions using `window.postMessage` API (see `research.md` Section 8) in `tools/slintpad/src/parent_notifier.ts`
- [ ] T038 [P] **NEW**: Call `notifyParentWorkspaceChange()` when workspace is loaded/cleared/file selected; call `notifyParentFileChange()` when file content modified (integrate into WorkspaceManager and WorkspaceTreeWidget)
- [ ] T039 [P] **NEW**: Add documentation in `tools/slintpad/README.md` for wrapper applications listening to `window.postMessage` events (`slintpad:workspace-changed`, `slintpad:file-changed`)
- [X] T040 Add "Open Workspace" menu item in SlintPad menu that triggers `SlintPadCallbackFunction.OpenWorkspace` callback with workspace path from folder picker dialog
- [X] T048 Support opening workspace via URL parameter `?workspace=/path/to/dir` or `?=/path/to/dir`
- [ ] T041 Add integration test for workspace switching via menu (Playwright) ensuring workspace changes and parent is notified
- [ ] T042 Document server packaging options (Electron, Tauri, standalone HTTP server) in `specs/001-workspace-support/quickstart.md` and deployment instructions
- [ ] T034 [P] Add comprehensive unit tests and increase coverage for `workspace_manager` and server FS utilities
- [ ] T035 [P] Add a small security note in docs describing that the local server accesses the filesystem and should be packaged/started by trusted UI installation only
- [ ] T036 [P] Add logging and instrumentation for workspace load/save operations (`[WorkspaceManager]`, `[WorkspaceTreeWidget]` log prefixes)

**Checkpoint**: CI passes with new tests and dev docs updated.

---

## Phase 7: Optional Enhancements (Keep optional; place at end)

**Note**: These tasks extend `CodeViewWidget` to support other content types (text, images). If complexity is high or schedule tight, move these to a follow-up feature.

- [ ] T037 [P] [US2] Extend `CodeViewWidget` to support `setContent('text', string)` and render plain text (read-only) in `tools/slintpad/src/code_view_widget.ts`
- [ ] T038 [P] [US2] Add `image` content handling `setContent('image', string|URI)` to display images in `tools/slintpad/src/code_view_widget.ts`
- [ ] T039 [P] [US2] Add Playwright tests to verify text and image display in the code view (screenshot tests)

**Checkpoint**: Optional content type support implemented and tested.

---

## Dependencies & Execution Order

- **Phase 1** (Setup) tasks can run in parallel where marked [P].
- **Phase 2** (Foundational) must complete before user story implementation begins (blocks Phases 3-5).
- **Phase 3-5** (User stories) can be implemented sequentially or in parallel by different developers after Foundational done. Priority order: **US1 (P1)** → **US2 (P1)** → **US3 (P2)**.
- **Polish** depends on all user stories being complete.

### Within Each User Story

- Tests MUST be written first and initially failing (where feasible) before implementation.
- Server endpoints before client integration (server must exist and pass tests before client calls them in integration tests).

---

## Parallel Opportunities (examples) ✅

1. Implement server endpoints (`T008`-`T013`) in parallel (different files: `server.ts`, `fs_utils.ts`) — mark as [P].
2. Implement client widget skeletons (`T005`) and client `WorkspaceManager` (`T004`) in parallel.
3. Add unit tests for server and client (`T015`, `T016`) concurrently.
4. Wrapper communication tasks (`T034`-`T039`) can be done independently and are marked [P].
5. Optional content-type enhancements (moved to Phase 7) can be done independently.

---

## Implementation Strategy

1. MVP first: Implement server APIs + client workspace restore (US1) and layout (US2). Do not implement text/image support until core flows are stable.
2. Incremental delivery: After US1+US2 pass tests, implement US3 (tree interactions) and polishing tasks.
3. Wrapper communication (T034-T039) and workspace switching (T040-T042) added as polish phase tasks; can be implemented in parallel with US3.
4. Optional features (text/images in Phase 7) implemented only after MVP shipped or as follow-up if schedule tight.

---

## Tasks Summary

- **Total tasks**: 49 (updated)
- **Phase 1 (Setup)**: 7 tasks
- **Phase 2 (Foundational)**: 9 tasks
- **Phase 3 (US1)**: 5 tasks
- **Phase 4 (US2)**: 5 tasks
- **Phase 5 (US3)**: 4 tasks
- **Phase 6 (Polish)**: 12 tasks (includes wrapper communication T034-T042, URL params T048)
- **Phase 7 (Optional)**: 3 tasks (text/image support)

**MVP Scope (MVP)**: Complete Phase 1 + Phase 2 + Phase 3 (US1) + Phase 4 (US2) + Phase 6 (T034-T042 for wrapper communication and workspace switching). That delivers the primary user experience: workspace restore, layout change, and iframe parent notification without optional content type support.

---

## Acceptance Criteria (per story)

- **US1**: `GET /api/workspace/last` returns a path → UI opens workspace and selected file is shown; Playwright tests pass.
- **US2**: UI shows 25% code column split vertically; screenshot test passes.
- **US3**: Tree expand/collapse and file click load content; manifest updates on change; tests pass.

---

> If you'd like, I can now create all the skeleton files and open a draft PR with these task definitions and the plan artifacts. Which would you prefer next? 
