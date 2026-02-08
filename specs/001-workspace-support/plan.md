# Implementation Plan: Workspace support for SlintPad

**Branch**: `001-workspace-support` | **Date**: 2026-02-08 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/001-workspace-support/spec.md`

**Note**: This template is filled in by the `/speckit.plan` command. See `.specify/templates/commands/plan.md` for the execution workflow.

## Summary

Add a workspace concept to SlintPad that changes startup behavior from auto-loading demos to restoring the last active workspace (if any). The UI will be reorganized: the code column defaults to 25% width and is split vertically into (top) a single-file code view extensible for other content types (text, images) and (bottom) a workspace tree supporting expand/collapse and file navigation. Demos only load on explicit user action via the menu. Workspace state is persisted in browser-local storage. The technical approach leverages existing Monaco editor components, Lumino widgets, and Monaco's virtual filesystem (already in use) to minimize new dependencies and maximize reuse.

## Technical Context

**Language/Version**: TypeScript 5.x (catalog version from package.json), targeting ES2020+ for browser execution  
**Primary Dependencies**: Monaco Editor (via @codingame/monaco-vscode-api ~8.0.4), @lumino/widgets 2.7.3 for layout/UI, Vite (catalog) for build, Playwright for testing  
**Storage**: Browser-local persistence (localStorage or IndexedDB) for workspace state; no server-side storage in MVP  
**Testing**: Playwright for integration/smoke tests (existing: `tools/slintpad/tests/smoke-test.spec.ts`), unit tests for new components (to be added), screenshot regression tests for layout verification  
**Target Platform**: Web (browsers supporting ES2020+, WASM, and modern APIs like localStorage/IndexedDB)  
**Project Type**: Web application (single-page app, no backend for workspace feature)  
**Performance Goals**: Workspace restore <1s on normal hardware/network; file-click-to-view <200ms; tree rendering responsive for 1000+ nodes (lazy load if needed)  
**Constraints**: Browser-local persistence only (no server); backward compatibility with existing demo-loading flow; no new heavy dependencies (reuse Monaco virtual FS and Lumino widgets)  
**Scale/Scope**: Single workspace active at a time; support for ~100-1000 files per workspace (reasonable for typical SlintPad projects); multi-file editor already supported via tabs

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

**Compliance Summary**:

- **Library-First & Reuse**: ✅ This feature reuses existing SlintPad components: Monaco Editor (already integrated), Lumino SplitPanel/TabPanel (already in use for layout), RegisteredFileSystemProvider (Monaco virtual FS, already manages files). New modules are minimal: WorkspaceTreeWidget (Lumino Widget subclass for tree view), WorkspaceManager (state persistence logic). All new code is modular and testable.
  
- **Simplicity & Minimal API**: ✅ The workspace API surface is intentionally minimal: save/load workspace state (to/from localStorage), render tree, handle click events. No public API changes to SlintPad's external interface. Internal changes are additive (new widgets) and do not modify core editor or LSP logic. User request to support "other content types" (text/image) in code view is addressed by designing the upper pane as a generic content widget (CodeViewWidget) that can display Monaco editor, plaintext, or images via a simple type discriminator—avoiding over-engineering.

- **Test-First (NON-NEGOTIABLE)**: ✅ Testing strategy: (1) Unit tests for WorkspaceManager (save/restore state, tree structure), (2) Integration tests for startup behavior (demo NOT auto-loaded, workspace restored if present), (3) Playwright tests for UI interactions (tree expand/collapse, file click → code view update), (4) Screenshot test for 25% column width layout. Tests will be written BEFORE implementation and must pass in CI.

- **Fast Iteration & MVP-First**: ✅ The plan is scoped for a fast MVP: (a) Use browser-local persistence (no backend), (b) 25% fixed width (resizability deferred to future iteration if needed), (c) Generic CodeViewWidget supports .slint + text/images via simple content type switch (no complex plugin system). Three user stories are prioritized (P1, P1, P2) and independently deliverable.

- **Stability, Versioning & Breaking Changes**: ✅ **Version Impact: PATCH** (internal feature, no public API changes; existing demo flow unchanged, only startup behavior altered). No migration plan required for users (browser-local storage is new, no existing data to migrate). Backward compatibility: existing URL params (`load_demo`, `load_url`, `snippet`) continue to work; workspace is only checked if no URL params present.

**Existing components reused**:
- `@lumino/widgets` (SplitPanel, TabPanel, Widget, BoxLayout) — already in package.json
- Monaco Editor + `RegisteredFileSystemProvider` (virtual FS) — already managing files in `editor_widget.ts`
- Vite build, Playwright tests — already configured
- LSP integration (`lsp.ts`, `lsp_worker.ts`) — unchanged, no modifications needed

**New modules justified**:
- `WorkspaceTreeWidget` (Lumino Widget subclass): Renders tree structure; no existing tree component in SlintPad, but Lumino provides base Widget class for custom UI.
- `WorkspaceManager`: State management (save/load workspace to localStorage); small module (~100-200 LOC estimated).
- `CodeViewWidget`: Generic content display (Monaco editor, text, image); replaces direct Monaco editor in upper pane to support extensibility per user request; simple type switch, no heavy abstraction.

**No new external dependencies**: All required libraries already in package.json. No new npm packages added.

**Testing scope**: Unit (WorkspaceManager state logic), integration (startup flow), Playwright (UI interactions), screenshot (layout regression). All tests added to CI.

**Deviations**: None. All gates passed.

---

## Post-Design Constitution Check (Phase 1 Complete)

**Re-evaluation after Phase 1 (design artifacts generated)**:

- **Library-First & Reuse**: ✅ PASS — Design confirms reuse of Monaco Editor, Lumino widgets, and RegisteredFileSystemProvider. New modules (`WorkspaceManager`, `WorkspaceTreeWidget`, `CodeViewWidget`) are minimal, well-scoped, and independently testable (see `data-model.md`, `contracts/api.md`).

- **Simplicity & Minimal API**: ✅ PASS — API contracts in `contracts/api.md` show minimal surface area: `WorkspaceManager` has 5 static methods, `WorkspaceTreeWidget` has 6 methods, `CodeViewWidget` has 3 methods. No over-engineering. `ContentType` uses simple type discriminator (no plugin system).

- **Test-First (NON-NEGOTIABLE)**: ✅ PASS — Testing strategy documented in `quickstart.md`: unit tests for `WorkspaceManager`, Playwright tests for UI interactions and startup behavior, screenshot tests for layout. Tests MUST be written before implementation (as per Constitution).

- **Fast Iteration & MVP-First**: ✅ PASS — MVP scope confirmed in design: browser-local persistence (no backend), 25% fixed width (no resizability in MVP), generic CodeViewWidget with simple type switch. Three user stories are independently deliverable (see `spec.md`).

- **Stability, Versioning & Breaking Changes**: ✅ PASS — Version impact remains **PATCH** (internal feature, no public API changes). Workspace schema includes `version` field for future migrations (see `data-model.md`). Backward compatibility preserved: existing URL params (`load_demo`, `load_url`, `snippet`) continue to work unchanged.

**Conclusion**: All Constitution gates remain passed after Phase 1 design. Proceed to Phase 2 (tasks generation via `/speckit.tasks` command).

## Project Structure

### Documentation (this feature)

```text
specs/001-workspace-support/
├── plan.md              # This file (/speckit.plan command output)
├── research.md          # Phase 0 output (/speckit.plan command)
├── data-model.md        # Phase 1 output (/speckit.plan command)
├── quickstart.md        # Phase 1 output (/speckit.plan command)
├── contracts/           # Phase 1 output (/speckit.plan command)
└── tasks.md             # Phase 2 output (/speckit.tasks command - NOT created by /speckit.plan)
```

### Source Code (repository root)

SlintPad is a **web application** (frontend-only, no backend for this feature). Source is located in `tools/slintpad/`.

```text
tools/slintpad/
├── src/
│   ├── index.ts                    # Entry point (modified: startup logic, workspace restore)
│   ├── editor_widget.ts            # Multi-file editor manager (modified: remove auto-demo-load)
│   ├── preview_widget.ts           # Preview pane (unchanged)
│   ├── lsp.ts                      # LSP client (unchanged)
│   ├── workspace_manager.ts        # NEW: Workspace state persistence (save/load to localStorage)
│   ├── workspace_tree_widget.ts    # NEW: Tree widget for workspace navigation (Lumino Widget)
│   ├── code_view_widget.ts         # NEW: Generic content display (Monaco editor, text, image)
│   └── types.ts                    # Type definitions (extended: Workspace, WorkspaceNode, etc.)
├── tests/
│   ├── smoke-test.spec.ts          # Existing Playwright tests (extended: workspace scenarios)
│   ├── workspace-manager.test.ts   # NEW: Unit tests for WorkspaceManager
│   └── workspace-tree.test.ts      # NEW: Integration tests for tree widget
├── styles/
│   ├── index.css                   # Main styles (modified: 25% column width, tree styles)
│   └── workspace-tree.css          # NEW: Tree-specific styles (optional, can inline)
├── package.json                    # Dependencies (unchanged, no new deps)
├── vite.config.mts                 # Build config (unchanged)
└── playwright.config.ts            # Test config (unchanged)
```

**Structure Decision**: SlintPad is a frontend-only web application. The feature adds three new modules in `tools/slintpad/src/` (workspace_manager.ts, workspace_tree_widget.ts, code_view_widget.ts) and extends existing modules (index.ts for startup, editor_widget.ts to remove auto-demo-load). Tests are added in `tools/slintpad/tests/`. No backend or API components required. This structure reuses the existing SlintPad codebase and follows its conventions (TypeScript modules, Lumino widgets, Vite build).

## Complexity Tracking

> **Fill ONLY if Constitution Check has violations that must be justified**

No violations. All Constitution gates passed. No complexity justification needed.
