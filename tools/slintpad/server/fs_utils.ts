// Copyright © SixtyFPS GmbH <info@slint.dev>
// SPDX-License-Identifier: GPL-3.0-only OR LicenseRef-Slint-Royalty-free-2.0 OR LicenseRef-Slint-Software-3.0

/**
 * Filesystem utilities for server operations
 */

import fs from 'fs/promises';
import path from 'path';
import type { WorkspaceNode, WorkspaceManifest } from '../src/types';

/**
 * Scan directory and build file tree
 */
export async function buildFileTree(rootPath: string, relativePath: string = ''): Promise<WorkspaceNode[]> {
    const fullPath = path.join(rootPath, relativePath);
    const nodes: WorkspaceNode[] = [];

    try {
        const entries = await fs.readdir(fullPath, { withFileTypes: true });

        for (const entry of entries) {
            // Skip hidden files and .slintpad-workspace.json
            if (entry.name.startsWith('.')) continue;

            const entryRelativePath = path.join(relativePath, entry.name);
            const id = `node-${entryRelativePath.replace(/[/\\]/g, '-')}`;

            if (entry.isDirectory()) {
                const children = await buildFileTree(rootPath, entryRelativePath);
                // Only include folder nodes if they contain supported children
                if (children.length > 0) {
                    nodes.push({
                        id,
                        type: 'folder',
                        name: entry.name,
                        children,
                    });
                }
            } else if (entry.isFile()) {
                const ext = path.extname(entry.name).toLowerCase();
                // Only include .slint and common image formats
                const imageExts = new Set(['.png', '.jpg', '.jpeg', '.svg', '.gif', '.webp', '.bmp']);
                if (ext === '.slint') {
                    nodes.push({
                        id,
                        type: 'file',
                        name: entry.name,
                        filePath: entryRelativePath,
                        contentType: 'slint',
                    });
                } else if (imageExts.has(ext)) {
                    nodes.push({
                        id,
                        type: 'file',
                        name: entry.name,
                        filePath: entryRelativePath,
                        contentType: 'image',
                    });
                } else {
                    // Skip other file types
                }
            }
        }
    } catch (error) {
        console.error(`Error scanning directory ${fullPath}:`, error);
    }

    return nodes;
}

/**
 * Read workspace manifest file
 */
export async function readManifest(workspacePath: string): Promise<WorkspaceManifest | null> {
    const manifestPath = path.join(workspacePath, '.slintpad-workspace.json');

    try {
        const content = await fs.readFile(manifestPath, 'utf-8');
        const manifest = JSON.parse(content) as WorkspaceManifest;
        return manifest;
    } catch (error) {
        // Manifest file doesn't exist or is invalid
        return null;
    }
}

/**
 * Write workspace manifest file
 */
export async function writeManifest(workspacePath: string, manifest: WorkspaceManifest): Promise<void> {
    const manifestPath = path.join(workspacePath, '.slintpad-workspace.json');
    const content = JSON.stringify(manifest, null, 2);
    await fs.writeFile(manifestPath, content, 'utf-8');
}
