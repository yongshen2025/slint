// Copyright © SixtyFPS GmbH <info@slint.dev>
// SPDX-License-Identifier: GPL-3.0-only OR LicenseRef-Slint-Royalty-free-2.0 OR LicenseRef-Slint-Software-3.0

/**
 * CodeViewWidget: Generic content display widget (Monaco editor, text, or images)
 * See specs/001-workspace-support/contracts/api.md
 */

import { Widget } from '@lumino/widgets';
import type * as monaco from 'monaco-editor';
import type { ContentType } from './types';

/**
 * CodeViewWidget: Displays Monaco editor content or other content types
 * For MVP Phase 4 (T023), focuses on Monaco editor display
 */
export class CodeViewWidget extends Widget {
    private _contentType: ContentType | null = null;
    private _currentUri: monaco.Uri | null = null;
    private _editorContainer: HTMLDivElement | null = null;

    constructor() {
        super();
        this.addClass('code-view-widget');
        this.title.label = 'Code';

        // Create container for editor
        this._editorContainer = document.createElement('div');
        this._editorContainer.className = 'code-view-container';
        this._editorContainer.style.width = '100%';
        this._editorContainer.style.height = '100%';
        this._editorContainer.style.position = 'relative';
        this.node.appendChild(this._editorContainer);
    }

    /**
     * Set content to display
     * For Phase 4 (T023): displays message about file loaded by EditorWidget
     * Full Monaco integration handled by EditorWidget's existing tab system
     * 
     * @param contentType - Type of content ('slint', 'text', 'image')
     * @param uri - Monaco URI or file path
     */
    setContent(contentType: ContentType, uri: monaco.Uri): void {
        this._contentType = contentType;
        this._currentUri = uri;
        this.update();
    }

    /**
     * Clear content
     */
    clear(): void {
        this._contentType = null;
        this._currentUri = null;
        this.update();
    }

    /**
     * Render content
     * For Phase 4 MVP: displays placeholder showing current file
     * Full editor display happens in EditorWidget's TabPanel
     */
    protected onUpdateRequest(): void {
        if (!this._editorContainer) return;

        if (this._contentType && this._currentUri) {
            this._editorContainer.innerHTML = `
                <div style="padding: 1rem; color: var(--vscode-foreground, #ccc); background: var(--vscode-editor-background, #1e1e1e); height: 100%;">
                    <p>File: ${this._currentUri.path}</p>
                    <p>Type: ${this._contentType}</p>
                    <p style="margin-top: 1rem; opacity: 0.7;">Content displayed in main editor area above.</p>
                </div>
            `;
        } else {
            this._editorContainer.innerHTML = `
                <div style="padding: 1rem; color: var(--vscode-foreground, #ccc); background: var(--vscode-editor-background, #1e1e1e); height: 100%; display: flex; align-items: center; justify-content: center;">
                    <p style="opacity: 0.5;">No file selected</p>
                </div>
            `;
        }
    }

    protected onResize(): void {
        // Handle resize if needed for future Monaco integration
        this.update();
    }
}
