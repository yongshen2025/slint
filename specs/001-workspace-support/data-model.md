# Data Model: Workspace support for SlintPad

**Feature**: 001-workspace-support  
**Date**: 2026-02-08  
**Phase**: 1 (Design & Contracts)

## Purpose

This document defines the data entities and their relationships for the workspace feature. All entities are TypeScript interfaces (no database schema; persistence is browser-local via localStorage).

---

## Entities

### 1. WorkspaceState

Represents the complete state of a workspace, persisted to localStorage.

**Fields**:

| Field | Type | Description | Validation |
|-------|------|-------------|------------|
| `version` | `number` | Schema version for future migrations | Must be `1` for MVP |
| `workspaceId` | `string` | Unique workspace identifier | Non-empty string (UUID or timestamp-based) |
| `name` | `string` | User-visible workspace name | Non-empty string, max 100 chars |
| `rootNodes` | `WorkspaceNode[]` | Top-level folders/files in workspace tree | Array, min 0 items (empty workspace allowed) |
| `selectedFileId` | `string \| undefined` | ID of currently selected file | Must match a file node ID if set |
| `expandedNodeIds` | `string[]` | IDs of expanded folder nodes | Array of node IDs (for tree UI state) |
| `lastModified` | `number` | Timestamp (milliseconds since epoch) | Positive integer |

**Relationships**:
- `WorkspaceState` has many `WorkspaceNode` (via `rootNodes`).
- `selectedFileId` references a `WorkspaceNode` of type `'file'`.

**State Transitions**:
- **Create**: User creates a new workspace or imports files → `workspaceId` generated, `rootNodes` populated.
- **Modify**: User adds/removes files, expands folders, selects files → `rootNodes`, `expandedNodeIds`, `selectedFileId` updated, `lastModified` set to current time.
- **Restore**: User reopens SlintPad → workspace loaded from localStorage, tree and selected file restored.

**Storage Key**: `slintpad:workspace:active` (single active workspace for MVP).

---

### 2. WorkspaceNode

Represents a single node (folder or file) in the workspace tree.

**Fields**:

| Field | Type | Description | Validation |
|-------|------|-------------|------------|
| `id` | `string` | Unique node identifier | Non-empty string (UUID or path-based) |
| `type` | `'folder' \| 'file'` | Node type | Must be `'folder'` or `'file'` |
| `name` | `string` | Display name (file or folder name) | Non-empty string, max 255 chars |
| `children` | `WorkspaceNode[] \| undefined` | Child nodes (folders only) | Required for `type: 'folder'`, undefined for files |
| `filePath` | `string \| undefined` | Monaco URI for file content (files only) | Required for `type: 'file'`, format `slintpad:///path/to/file.slint` |
| `contentType` | `'slint' \| 'text' \| 'image' \| undefined` | Content type for display (files only) | Required for `type: 'file'` |

**Relationships**:
- Folder nodes have many child `WorkspaceNode` (via `children`).
- File nodes have no children.
- File nodes reference content via `filePath` (Monaco virtual FS URI).

**Tree Structure**:
- **Root nodes**: Top-level items in `WorkspaceState.rootNodes`.
- **Nested nodes**: Child nodes in folder's `children` array.
- **Max depth**: No hard limit, but UI should handle deep nesting gracefully (recursive rendering).

**Example**:
```json
{
  "id": "folder-1",
  "type": "folder",
  "name": "ui",
  "children": [
    {
      "id": "file-1",
      "type": "file",
      "name": "main.slint",
      "filePath": "slintpad:///ui/main.slint",
      "contentType": "slint"
    },
    {
      "id": "file-2",
      "type": "file",
      "name": "README.md",
      "filePath": "slintpad:///ui/README.md",
      "contentType": "text"
    }
  ]
}
```

---

### 3. ContentType (Enum/Union Type)

Discriminator for content display in `CodeViewWidget`.

**Values**:

| Value | Description | Display Method |
|-------|-------------|----------------|
| `'slint'` | Slint UI file (`.slint` extension) | Monaco editor with Slint syntax highlighting |
| `'text'` | Plaintext file (e.g., `.md`, `.txt`, `.json`) | Read-only Monaco editor or `<pre>` element |
| `'image'` | Image file (e.g., `.png`, `.jpg`, `.svg`) | `<img>` element |

**Extension Mapping** (suggested for auto-detection):

| Extension | ContentType |
|-----------|-------------|
| `.slint` | `'slint'` |
| `.md`, `.txt`, `.json`, `.toml`, `.rs`, `.cpp`, `.js`, `.ts` | `'text'` |
| `.png`, `.jpg`, `.jpeg`, `.svg`, `.gif` | `'image'` |

---

### 4. UIState (Ephemeral)

Not persisted; managed in-memory by widgets. Tracks transient UI state.

**Fields**:

| Field | Type | Description |
|-------|------|-------------|
| `selectedNodeId` | `string \| undefined` | Currently selected tree node ID |
| `hoveredNodeId` | `string \| undefined` | Currently hovered tree node ID (for visual feedback) |
| `columnSizes` | `[number, number]` | SplitPanel sizes (preview %, code %) |

**Note**: Only `selectedNodeId` is relevant for workspace restoration (via `WorkspaceState.selectedFileId`). Other fields are transient and reset on reload.

---

## Entity Relationships Diagram

```
WorkspaceState
├── workspaceId: string
├── name: string
├── rootNodes: WorkspaceNode[]  ───┐
├── selectedFileId?: string        │
├── expandedNodeIds: string[]      │
└── lastModified: number           │
                                   │
                                   ▼
                             WorkspaceNode
                             ├── id: string
                             ├── type: 'folder' | 'file'
                             ├── name: string
                             ├── children?: WorkspaceNode[]  (recursive)
                             ├── filePath?: string  (for files)
                             └── contentType?: ContentType
```

---

## Validation Rules

### WorkspaceState
1. `version` must be `1` (reject unknown versions).
2. `workspaceId` must be non-empty.
3. `rootNodes` can be empty (allow empty workspaces).
4. `selectedFileId`, if set, must reference an existing file node (validate on restore).
5. `expandedNodeIds` must reference existing folder nodes (validate on restore; ignore invalid IDs).

### WorkspaceNode
1. `id` must be unique within the workspace (no duplicates).
2. `type` must be `'folder'` or `'file'`.
3. Folder nodes must have `children` array (can be empty).
4. File nodes must have `filePath` and `contentType`.
5. `name` must not contain `/` or `\` (reserved for path separators).

### ContentType
1. Must be one of `'slint'`, `'text'`, `'image'`.
2. Auto-detected from file extension if not explicitly set.

---

## Example WorkspaceState (JSON)

```json
{
  "version": 1,
  "workspaceId": "ws-2026-02-08-12345",
  "name": "My Slint Project",
  "rootNodes": [
    {
      "id": "node-1",
      "type": "folder",
      "name": "ui",
      "children": [
        {
          "id": "node-2",
          "type": "file",
          "name": "main.slint",
          "filePath": "slintpad:///ui/main.slint",
          "contentType": "slint"
        },
        {
          "id": "node-3",
          "type": "file",
          "name": "components.slint",
          "filePath": "slintpad:///ui/components.slint",
          "contentType": "slint"
        }
      ]
    },
    {
      "id": "node-4",
      "type": "file",
      "name": "README.md",
      "filePath": "slintpad:///README.md",
      "contentType": "text"
    },
    {
      "id": "node-5",
      "type": "folder",
      "name": "assets",
      "children": [
        {
          "id": "node-6",
          "type": "file",
          "name": "logo.png",
          "filePath": "slintpad:///assets/logo.png",
          "contentType": "image"
        }
      ]
    }
  ],
  "selectedFileId": "node-2",
  "expandedNodeIds": ["node-1", "node-5"],
  "lastModified": 1707393600000
}
```

---

## Notes

- All entities are TypeScript interfaces (no runtime classes in MVP; can refactor later if needed).
- Persistence is via `JSON.stringify()` / `JSON.parse()` (native, no serialization library).
- Validation is performed by `WorkspaceManager` on load/save.
- Future enhancements: Add `fileSize`, `lastModifiedTime` per file, `workspaceSettings` (e.g., theme, linter config).
