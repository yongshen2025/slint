// Copyright © SixtyFPS GmbH <info@slint.dev>
// SPDX-License-Identifier: GPL-3.0-only OR LicenseRef-Slint-Royalty-free-2.0 OR LicenseRef-Slint-Software-3.0

/**
 * WorkspaceManager: Client-side wrapper for server API calls
 * See specs/001-workspace-support/contracts/api.md
 */

import type {
    WorkspaceManifest,
    WorkspaceNode,
    OpenWorkspaceResponse,
    LastWorkspaceResponse,
} from './types';

const API_BASE = typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE || 'http://localhost:3001';

export class WorkspaceManager {
    /**
     * Load workspace from server API
     * Calls GET /api/workspace/open?path=<workspacePath>
     */
    static async loadWorkspace(workspacePath: string): Promise<OpenWorkspaceResponse | null> {
        try {
            const response = await fetch(`${API_BASE}/api/workspace/open?path=${encodeURIComponent(workspacePath)}`);

            if (!response.ok) {
                console.error(`Failed to load workspace: ${response.status} ${response.statusText}`);
                return null;
            }

            const data = await response.json() as OpenWorkspaceResponse;

            // Validate manifest
            const errors = this.validateWorkspace(data.manifest);
            if (errors.length > 0) {
                console.error('Invalid workspace manifest:', errors);
                return null;
            }

            return data;
        } catch (error) {
            console.error('Error loading workspace:', error);
            return null;
        }
    }

    /**
     * Save workspace manifest to server
     * Calls PUT /api/workspace/manifest
     */
    static async saveWorkspace(manifest: WorkspaceManifest): Promise<void> {
        try {
            const response = await fetch(`${API_BASE}/api/workspace/manifest`, {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(manifest),
            });

            if (!response.ok) {
                console.error(`Failed to save workspace: ${response.status} ${response.statusText}`);
            }
        } catch (error) {
            console.error('Error saving workspace:', error);
        }
    }

    /**
     * Clear active workspace
     */
    static async clearWorkspace(): Promise<void> {
        // For MVP, no server-side tracking needed beyond lastWorkspacePath
        // Client just stops using current workspace
        console.log('Workspace cleared on client side');
    }

    /**
     * Open workspace (alias for loadWorkspace for consistency with EditorWidget pattern)
     */
    static async openWorkspace(workspacePath: string): Promise<OpenWorkspaceResponse | null> {
        return this.loadWorkspace(workspacePath);
    }

    /**
     * Open a demo workspace by location relative to the repository root
     * Calls GET /api/workspace/open-demo?location=<location>
     */
    static async openDemoWorkspace(location: string): Promise<OpenWorkspaceResponse | null> {
        try {
            const response = await fetch(`${API_BASE}/api/workspace/open-demo?location=${encodeURIComponent(location)}`);

            if (!response.ok) {
                console.error(`Failed to open demo workspace: ${response.status} ${response.statusText}`);
                return null;
            }

            const data = await response.json() as OpenWorkspaceResponse;

            // Validate manifest
            const errors = this.validateWorkspace(data.manifest);
            if (errors.length > 0) {
                console.error('Invalid demo workspace manifest:', errors);
                return null;
            }

            return data;
        } catch (error) {
            console.error('Error opening demo workspace:', error);
            return null;
        }
    }

    /**
     * Validate workspace manifest
     * Returns array of validation errors (empty if valid)
     */
    static validateWorkspace(manifest: WorkspaceManifest): string[] {
        const errors: string[] = [];

        if (manifest.version !== 1) {
            errors.push('Invalid version: must be 1');
        }
        if (!manifest.workspaceId || manifest.workspaceId.trim() === '') {
            errors.push('workspaceId is required');
        }
        if (!manifest.name || manifest.name.trim() === '') {
            errors.push('name is required');
        }
        if (!manifest.rootPath || manifest.rootPath.trim() === '') {
            errors.push('rootPath is required');
        }
        if (!Array.isArray(manifest.expandedFolderPaths)) {
            errors.push('expandedFolderPaths must be an array');
        }
        if (typeof manifest.lastModified !== 'number') {
            errors.push('lastModified must be a number');
        }

        return errors;
    }

    /**
     * Generate unique workspace ID (timestamp-based)
     */
    static generateWorkspaceId(): string {
        return `ws-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    }

    /**
     * Generate unique node ID
     */
    static generateNodeId(): string {
        return `node-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
    }

    /**
     * Get last opened workspace path
     * Calls GET /api/workspace/last
     */
    static async getLastWorkspace(): Promise<string | null> {
        try {
            const response = await fetch(`${API_BASE}/api/workspace/last`);

            if (response.status === 204) {
                // No workspace opened yet
                return null;
            }

            if (!response.ok) {
                console.error(`Failed to get last workspace: ${response.status}`);
                return null;
            }

            const data = await response.json() as LastWorkspaceResponse;
            return data.path;
        } catch (error) {
            console.error('Error getting last workspace:', error);
            return null;
        }
    }

    /**
     * Load file content from server
     * Calls GET /api/workspace/file?path=<relativePath>
     */
    static async loadFile(relativePath: string, rootOverride?: string): Promise<string | null> {
        try {
            let url = `${API_BASE}/api/workspace/file?path=${encodeURIComponent(relativePath)}`;
            if (rootOverride) {
                url += `&root=${encodeURIComponent(rootOverride)}`;
            }

            const response = await fetch(url);

            if (!response.ok) {
                console.error(`Failed to load file: ${response.status}`);
                return null;
            }

            return await response.text();
        } catch (error) {
            console.error('Error loading file:', error);
            return null;
        }
    }

    /**
     * Save file content to server
     * Calls POST /api/workspace/file?path=<relativePath>
     */
    static async saveFile(relativePath: string, content: string): Promise<boolean> {
        try {
            const response = await fetch(`${API_BASE}/api/workspace/file?path=${encodeURIComponent(relativePath)}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'text/plain',
                },
                body: content,
            });

            return response.ok;
        } catch (error) {
            console.error('Error saving file:', error);
            return false;
        }
    }

    /**
     * List filesystem content for folder picking
     * Calls GET /api/fs/list?path=<path>
     */
    static async listFileSystem(path?: string): Promise<{
        currentPath: string;
        parentPath: string;
        items: { name: string; type: 'folder' | 'file' }[];
    } | null> {
        try {
            const url = path 
                ? `${API_BASE}/api/fs/list?path=${encodeURIComponent(path)}`
                : `${API_BASE}/api/fs/list`;
            const response = await fetch(url);

            if (!response.ok) {
                console.error(`Failed to list filesystem: ${response.status} ${response.statusText}`);
                return null;
            }

            return await response.json();
        } catch (error) {
            console.error('Error listing filesystem:', error);
            return null;
        }
    }

    /**
     * Check files for external modifications via mtime comparison.
     * Calls POST /api/workspace/watch
     * @param files Map of relativePath → last known mtimeMs
     * @param rootOverride Optional workspace root override (for demo workspaces)
     * @returns Map of changed relativePaths → { mtimeMs, content }
     */
    static async checkFileChanges(
        files: Record<string, number>,
        rootOverride?: string,
    ): Promise<Record<string, { mtimeMs: number; content: string }> | null> {
        try {
            let url = `${API_BASE}/api/workspace/watch`;
            if (rootOverride) {
                url += `?root=${encodeURIComponent(rootOverride)}`;
            }

            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ files }),
            });

            if (!response.ok) {
                return null;
            }

            const data = await response.json();
            return data.changed ?? null;
        } catch {
            return null;
        }
    }
}
