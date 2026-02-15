// Copyright © SixtyFPS GmbH <info@slint.dev>
// SPDX-License-Identifier: GPL-3.0-only OR LicenseRef-Slint-Royalty-free-2.0 OR LicenseRef-Slint-Software-3.0

/**
 * API Route definitions for workspace endpoints
 * 
 * Endpoints:
 * - GET /api/workspace/open?path=<path>
 * - GET /api/workspace/file?path=<path>
 * - POST /api/workspace/file?path=<path>
 * - GET /api/workspace/list?path=<path>
 * - PUT /api/workspace/manifest
 * - GET /api/workspace/last
 */

import type { Express, Request, Response } from 'express';
import fs from 'fs/promises';
import path from 'path';
import { buildFileTree, readManifest, writeManifest } from './fs_utils';
import type { WorkspaceManifest, OpenWorkspaceResponse } from '../src/types';

// State: last opened workspace path (in-memory for MVP)
let lastWorkspacePath: string | null = null;

/**
 * Register all workspace API routes
 */
export function registerWorkspaceRoutes(app: Express): void {
    // T008: GET /api/workspace/open?path=<path>
    app.get('/api/workspace/open', async (req: Request, res: Response) => {
        try {
            const workspacePath = req.query.path as string;

            if (!workspacePath) {
                return res.status(400).json({ error: 'Missing path parameter' });
            }

            // Check if directory exists
            try {
                const stats = await fs.stat(workspacePath);
                if (!stats.isDirectory()) {
                    return res.status(400).json({ error: 'Path is not a directory' });
                }
            } catch (error) {
                return res.status(404).json({ error: 'Workspace path not found' });
            }

            // Read manifest (if exists)
            let manifest = await readManifest(workspacePath);

            // If no manifest, create default
            if (!manifest) {
                manifest = {
                    version: 1,
                    workspaceId: `ws-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
                    name: path.basename(workspacePath),
                    rootPath: workspacePath,
                    expandedFolderPaths: [],
                    lastModified: Date.now(),
                };
            } else {
                // Always override rootPath with the actual path being opened,
                // in case the saved manifest has a stale/different rootPath
                manifest.rootPath = workspacePath;
            }

            // Build file tree
            const fileTree = await buildFileTree(workspacePath);

            // Update last workspace path
            lastWorkspacePath = workspacePath;

            const response: OpenWorkspaceResponse = {
                manifest,
                fileTree,
            };

            res.json(response);
        } catch (error) {
            console.error('Error opening workspace:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    // T009: GET /api/workspace/file?path=<relativePath>&root=<optionalAbsoluteRoot>
    // If `root` is provided, the file is resolved relative to that root (used for demo workspaces)
    app.get('/api/workspace/file', async (req: Request, res: Response) => {
        try {
            const relativePath = req.query.path as string;
            const rootOverride = req.query.root as string | undefined;

            if (!relativePath) {
                return res.status(400).json({ error: 'Missing path parameter' });
            }

            let workspaceRoot: string | null = null;

            if (rootOverride) {
                // Accept absolute root overrides but validate (no traversal)
                if (!path.isAbsolute(rootOverride) || rootOverride.includes('..')) {
                    return res.status(400).json({ error: 'Invalid root parameter' });
                }
                workspaceRoot = rootOverride;
            } else {
                if (!lastWorkspacePath) {
                    return res.status(400).json({ error: 'No workspace opened' });
                }
                workspaceRoot = lastWorkspacePath;
            }

            const fullPath = path.join(workspaceRoot, relativePath);

            // Security: ensure path is within workspaceRoot
            if (!fullPath.startsWith(workspaceRoot)) {
                return res.status(403).json({ error: 'Path outside workspace' });
            }

            const content = await fs.readFile(fullPath, 'utf-8');
            res.type('text/plain').send(content);
        } catch (error: any) {
            if (error.code === 'ENOENT') {
                res.status(404).json({ error: 'File not found' });
            } else {
                console.error('Error reading file:', error);
                res.status(500).json({ error: 'Internal server error' });
            }
        }
    });

    // T010: POST /api/workspace/file?path=<relativePath>
    app.post('/api/workspace/file', async (req: Request, res: Response) => {
        try {
            const relativePath = req.query.path as string;

            if (!relativePath) {
                return res.status(400).json({ error: 'Missing path parameter' });
            }

            if (!lastWorkspacePath) {
                return res.status(400).json({ error: 'No workspace opened' });
            }

            const fullPath = path.join(lastWorkspacePath, relativePath);

            // Security: ensure path is within workspace
            if (!fullPath.startsWith(lastWorkspacePath)) {
                return res.status(403).json({ error: 'Path outside workspace' });
            }

            const content = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);

            // Create parent directory if needed
            await fs.mkdir(path.dirname(fullPath), { recursive: true });

            await fs.writeFile(fullPath, content, 'utf-8');
            res.json({ success: true });
        } catch (error) {
            console.error('Error writing file:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    // T011: GET /api/workspace/list?path=<relativePath>
    app.get('/api/workspace/list', async (req: Request, res: Response) => {
        try {
            const relativePath = (req.query.path as string) || '';

            if (!lastWorkspacePath) {
                return res.status(400).json({ error: 'No workspace opened' });
            }

            const fullPath = path.join(lastWorkspacePath, relativePath);

            // Security: ensure path is within workspace
            if (!fullPath.startsWith(lastWorkspacePath)) {
                return res.status(403).json({ error: 'Path outside workspace' });
            }

            const entries = await fs.readdir(fullPath, { withFileTypes: true });
            const items = entries.map(entry => ({
                name: entry.name,
                type: entry.isDirectory() ? 'folder' : 'file',
            }));

            res.json(items);
        } catch (error: any) {
            if (error.code === 'ENOENT') {
                res.status(404).json({ error: 'Directory not found' });
            } else {
                console.error('Error listing directory:', error);
                res.status(500).json({ error: 'Internal server error' });
            }
        }
    });

    // NEW: GET /api/fs/list?path=<absolutePath>
    // For folder picking before a workspace is opened.
    app.get('/api/fs/list', async (req: Request, res: Response) => {
        try {
            let targetPath = (req.query.path as string) || process.cwd();

            // Ensure we use absolute path
            if (!path.isAbsolute(targetPath)) {
                targetPath = path.resolve(process.cwd(), targetPath);
            }

            // Security: limit browsing to subdirectories of home or dev directory if needed
            // For now, allow browsing since it's a local tool, but block basic traversal attacks
            if (targetPath.includes('..')) {
                return res.status(400).json({ error: 'Invalid path' });
            }

            const entries = await fs.readdir(targetPath, { withFileTypes: true });
            const items = entries.map(entry => ({
                name: entry.name,
                type: entry.isDirectory() ? 'folder' : 'file',
            }));

            res.json({
                currentPath: targetPath,
                parentPath: path.dirname(targetPath),
                items: items.sort((a, b) => {
                    // Folders first, then alphabetical
                    if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
                    return a.name.localeCompare(b.name);
                })
            });
        } catch (error: any) {
            if (error.code === 'ENOENT') {
                res.status(404).json({ error: 'Path not found' });
            } else if (error.code === 'EACCES') {
                res.status(403).json({ error: 'Permission denied' });
            } else {
                console.error('Error listing filesystem:', error);
                res.status(500).json({ error: 'Internal server error' });
            }
        }
    });

    // T012: PUT /api/workspace/manifest
    app.put('/api/workspace/manifest', async (req: Request, res: Response) => {
        try {
            const manifest = req.body as WorkspaceManifest;

            if (!manifest || !manifest.rootPath) {
                return res.status(400).json({ error: 'Invalid manifest' });
            }

            // Update last modified timestamp
            manifest.lastModified = Date.now();

            await writeManifest(manifest.rootPath, manifest);
            res.json({ success: true });
        } catch (error) {
            console.error('Error writing manifest:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    // T013: GET /api/workspace/last
    app.get('/api/workspace/last', (req: Request, res: Response) => {
        if (lastWorkspacePath) {
            res.json({ path: lastWorkspacePath });
        } else {
            res.status(204).end();
        }
    });

    // T043: GET /api/workspace/open-demo?location=<repo-relative-path-to-demo-file>
    // Resolves the demo location relative to repository root and returns a workspace
    // rooted at the demo's directory. This is ephemeral and DOES NOT update lastWorkspacePath.
    app.get('/api/workspace/open-demo', async (req: Request, res: Response) => {
        try {
            const location = req.query.location as string;

            if (!location) {
                return res.status(400).json({ error: 'Missing location parameter' });
            }

            // Security: reject absolute paths or attempts to traverse up
            if (path.isAbsolute(location) || location.includes('..')) {
                return res.status(400).json({ error: 'Invalid location parameter' });
            }

            // Compute repository root (assume two levels up from tools/slintpad dir)
            const repoRoot = path.resolve(process.cwd(), '..', '..');
            const demoFilePath = path.join(repoRoot, location);
            const demoDir = path.dirname(demoFilePath);

            // Verify demo directory exists
            try {
                const stats = await fs.stat(demoDir);
                if (!stats.isDirectory()) {
                    return res.status(400).json({ error: 'Demo path is not a directory' });
                }
            } catch (error) {
                return res.status(404).json({ error: 'Demo directory not found' });
            }

            // Read manifest if exists (optional)
            let manifest = await readManifest(demoDir);

            if (!manifest) {
                manifest = {
                    version: 1,
                    workspaceId: `demo-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
                    name: `Demo: ${path.basename(demoDir)}`,
                    rootPath: demoDir,
                    expandedFolderPaths: [],
                    lastModified: Date.now(),
                } as WorkspaceManifest;
            }

            const fileTree = await buildFileTree(demoDir);

            const response: OpenWorkspaceResponse = {
                manifest,
                fileTree,
            };

            res.json(response);
        } catch (error) {
            console.error('Error opening demo workspace:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    // File watch polling endpoint: POST /api/workspace/watch
    // Accepts { files: { [relativePath]: mtimeMs } } and returns which files changed
    app.post('/api/workspace/watch', async (req: Request, res: Response) => {
        try {
            const rootOverride = req.query.root as string | undefined;
            const workspaceRoot = rootOverride || lastWorkspacePath;

            if (!workspaceRoot) {
                return res.status(400).json({ error: 'No workspace opened' });
            }

            const files: Record<string, number> = req.body?.files;
            if (!files || typeof files !== 'object') {
                return res.status(400).json({ error: 'Missing files object' });
            }

            console.log('[Watch] Checking', Object.keys(files).length, 'files in workspace:', workspaceRoot);

            const changed: Record<string, { mtimeMs: number; content: string }> = {};

            await Promise.all(
                Object.entries(files).map(async ([relativePath, lastMtimeMs]) => {
                    try {
                        const fullPath = path.join(workspaceRoot, relativePath);
                        // Security: ensure path is within workspace
                        if (!fullPath.startsWith(workspaceRoot)) {
                            console.warn('[Watch] Skipping file outside workspace:', relativePath);
                            return;
                        }

                        const stat = await fs.stat(fullPath);
                        if (stat.mtimeMs > lastMtimeMs) {
                            console.log('[Watch] File changed:', relativePath, 'old mtime:', lastMtimeMs, 'new mtime:', stat.mtimeMs);
                            const content = await fs.readFile(fullPath, 'utf-8');
                            changed[relativePath] = { mtimeMs: stat.mtimeMs, content };
                        }
                    } catch (err) {
                        console.warn('[Watch] Error checking file', relativePath, ':', err);
                    }
                }),
            );

            if (Object.keys(changed).length > 0) {
                console.log('[Watch] Returning', Object.keys(changed).length, 'changed files');
            }

            res.json({ changed });
        } catch (error) {
            console.error('Error checking file changes:', error);
            res.status(500).json({ error: 'Internal server error' });
        }
    });

    console.log('Workspace API routes registered');
}

export { lastWorkspacePath };
