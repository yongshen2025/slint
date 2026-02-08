// Copyright © SixtyFPS GmbH <info@slint.dev>
// SPDX-License-Identifier: GPL-3.0-only OR LicenseRef-Slint-Royalty-free-2.0 OR LicenseRef-Slint-Software-3.0

/**
 * WorkspaceTreeWidget: Lumino widget for displaying workspace file tree
 * See specs/001-workspace-support/contracts/api.md
 */

import { Widget } from '@lumino/widgets';
import type { WorkspaceNode } from './types';

/**
 * WorkspaceTreeWidget: Displays workspace file tree with expand/collapse
 * Phase 4 (T024) implementation
 */
export class WorkspaceTreeWidget extends Widget {
    private _nodes: WorkspaceNode[] = [];
    private _expandedPaths: Set<string> = new Set();
    private _onFileSelected?: (filePath: string, node: WorkspaceNode) => void;
    private _onFolderToggled?: (folderPath: string, expanded: boolean) => void;
    private _treeContainer: HTMLDivElement | null = null;

    constructor() {
        super();
        this.addClass('workspace-tree-widget');
        this.title.label = 'Workspace';

        // Create tree container
        this._treeContainer = document.createElement('div');
        this._treeContainer.className = 'workspace-tree-container';
        this._treeContainer.style.width = '100%';
        this._treeContainer.style.height = '100%';
        this._treeContainer.style.overflow = 'auto';
        this._treeContainer.style.padding = '0.5rem';
        this._treeContainer.style.background = 'var(--vscode-editor-background, #1e1e1e)';
        this._treeContainer.style.color = 'var(--vscode-foreground, #ccc)';
        this._treeContainer.style.fontFamily = 'var(--vscode-font-family, monospace)';
        this._treeContainer.style.fontSize = '13px';
        this.node.appendChild(this._treeContainer);
    }

    /**
     * Load tree structure
     * Phase 4 (T024)
     */
    loadTree(nodes: WorkspaceNode[]): void {
        console.debug('[WorkspaceTreeWidget] loadTree()', nodes && nodes.length ? `${nodes.length} nodes` : '0 nodes');
        this._nodes = nodes;
        this.update();
    }

    /**
     * Set file selection callback
     */
    onFileSelected(callback: (filePath: string, node: WorkspaceNode) => void): void {
        this._onFileSelected = callback;
    }

    /**
     * Set folder toggle callback
     */
    onFolderToggled(callback: (folderPath: string, expanded: boolean) => void): void {
        this._onFolderToggled = callback;
    }

    /**
     * Render tree (Phase 4 T024)
     */
    protected onUpdateRequest(): void {
        if (!this._treeContainer) return;

        console.debug('[WorkspaceTreeWidget] onUpdateRequest()', this._nodes.length, 'nodes');

        if (this._nodes.length === 0) {
            this._treeContainer.innerHTML = `
                <div style="padding: 1rem; opacity: 0.5; text-align: center;">
                    No workspace loaded<br/>
                    <small>Open a workspace from File menu</small>
                </div>
            `;
            return;
        }

        // Render tree
        const treeHtml = this.renderNodes(this._nodes, 0);
        this._treeContainer.innerHTML = treeHtml;

        // Attach event listeners
        this.attachEventListeners();
    }

    /**
     * Recursively render tree nodes
     */
    private renderNodes(nodes: WorkspaceNode[], level: number): string {
        let html = '';

        for (const node of nodes) {
            const indent = level * 16;
            const hasChildren = node.type === 'folder' && node.children && node.children.length > 0;
            const isExpanded = this._expandedPaths.has(node.filePath || node.id);

            if (node.type === 'folder') {
                const icon = isExpanded ? '▼' : '▶';
                html += `
                    <div class="tree-node tree-folder" data-id="${node.id}" data-path="${node.filePath || ''}" style="padding-left: ${indent}px; cursor: pointer; padding: 4px; user-select: none; display: flex; align-items: center; gap: 6px;">
                        <span class="folder-icon" style="width: 16px; text-align: center;">${icon}</span>
                        <span>📁 ${node.name}</span>
                    </div>
                `;

                if (isExpanded && node.children) {
                    // Wrap children in a padded container so their indentation is relative to the parent folder
                    const childWrapperPadding = (level + 1) * 16;
                    html += `<div class="tree-children" style="padding-left: ${childWrapperPadding}px">${this.renderNodes(node.children, 0)}</div>`;
                }
            } else {
                // Only show slint and image files (server filters, but double-check here)
                if (node.contentType !== 'slint' && node.contentType !== 'image') continue;
                const fileIcon = node.contentType === 'slint' ? '📄' : '🖼️';
                // Use a consistent left padding for file nodes
                html += `
                    <div class="tree-node tree-file" data-id="${node.id}" data-path="${node.filePath}" style="padding-left: ${indent + 12}px; cursor: pointer; padding: 4px; user-select: none; display: flex; align-items: center; gap: 6px;">
                        <span style="width: 16px; text-align: center;">${fileIcon}</span>
                        <span>${node.name}</span>
                    </div>
                `;
            }
        }

        return html;
    }

    /**
     * Attach click event listeners to tree nodes
     */
    private attachEventListeners(): void {
        if (!this._treeContainer) return;

        // Folder click: toggle expand/collapse
        const folders = this._treeContainer.querySelectorAll('.tree-folder');
        folders.forEach(folder => {
            folder.addEventListener('click', (e) => {
                e.stopPropagation();
                const path = (folder as HTMLElement).dataset.path || '';
                const id = (folder as HTMLElement).dataset.id || '';
                const key = path || id;

                const isExpanded = this._expandedPaths.has(key);
                if (isExpanded) {
                    this._expandedPaths.delete(key);
                } else {
                    this._expandedPaths.add(key);
                }

                if (this._onFolderToggled) {
                    this._onFolderToggled(key, !isExpanded);
                }

                this.update();
            });
        });

        // File click: notify callback
        const files = this._treeContainer.querySelectorAll('.tree-file');
        files.forEach(file => {
            file.addEventListener('click', (e) => {
                e.stopPropagation();
                const path = (file as HTMLElement).dataset.path || '';
                const id = (file as HTMLElement).dataset.id || '';

                if (path && this._onFileSelected) {
                    // Find node
                    const node = this.findNode(this._nodes, id);
                    if (node) {
                        this._onFileSelected(path, node);
                    }
                }

                // Highlight selected file
                this._treeContainer?.querySelectorAll('.tree-file').forEach(f => {
                    f.classList.remove('selected');
                });
                file.classList.add('selected');
            });
        });
    }

    /**
     * Find node by ID
     */
    private findNode(nodes: WorkspaceNode[], id: string): WorkspaceNode | null {
        for (const node of nodes) {
            if (node.id === id) {
                return node;
            }
            if (node.children) {
                const found = this.findNode(node.children, id);
                if (found) return found;
            }
        }
        return null;
    }

    /**
     * Get current expanded paths
     */
    getExpandedPaths(): string[] {
        return Array.from(this._expandedPaths);
    }

    /**
     * Set expanded paths (for restoring state)
     */
    setExpandedPaths(paths: string[]): void {
        this._expandedPaths = new Set(paths);
        this.update();
    }
}
