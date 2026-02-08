// Copyright © SixtyFPS GmbH <info@slint.dev>
// SPDX-License-Identifier: GPL-3.0-only OR LicenseRef-Slint-Royalty-free-2.0 OR LicenseRef-Slint-Software-3.0

// eslint-disable-next-line
type DedicatedWorkerGlobalScope = any; // This type is defined in the `webworker` library, which is not compatible with `dom`

/**
 * Type definitions for workspace feature
 * See specs/001-workspace-support/data-model.md
 */

/**
 * Content types supported by CodeViewWidget
 */
export type ContentType = 'slint' | 'text' | 'image';

/**
 * Workspace manifest stored in .slintpad-workspace.json
 */
export interface WorkspaceManifest {
    /** Schema version for future migrations */
    version: number;
    /** Unique workspace identifier */
    workspaceId: string;
    /** Workspace display name */
    name: string;
    /** Absolute path to workspace root (set by server) */
    rootPath: string;
    /** Relative path of last selected file */
    selectedFilePath?: string;
    /** Relative paths of expanded folders */
    expandedFolderPaths: string[];
    /** Last modified timestamp (milliseconds since epoch) */
    lastModified: number;
}

/**
 * Workspace tree node (file or folder)
 * Tree structure is dynamically built by scanning filesystem, not persisted
 */
export interface WorkspaceNode {
    /** Unique node identifier */
    id: string;
    /** Node type: 'file' or 'folder' */
    type: 'file' | 'folder';
    /** Display name */
    name: string;
    /** Child nodes (only for folders) */
    children?: WorkspaceNode[];
    /** File path relative to workspace root (only for files) */
    filePath?: string;
    /** Content type (only for files) */
    contentType?: ContentType;
}

/**
 * Server API response for /api/workspace/open
 */
export interface OpenWorkspaceResponse {
    manifest: WorkspaceManifest;
    fileTree: WorkspaceNode[];
}

/**
 * Server API response for /api/workspace/last
 */
export interface LastWorkspaceResponse {
    path: string;
}
