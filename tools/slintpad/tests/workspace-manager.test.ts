// Copyright © SixtyFPS GmbH <info@slint.dev>
// SPDX-License-Identifier: GPL-3.0-only OR LicenseRef-Slint-Royalty-free-2.0 OR LicenseRef-Slint-Software-3.0

/**
 * Client-side unit tests for WorkspaceManager
 * Tests to be implemented in Phase 2 (T016)
 */

import { describe, it, expect } from '@jest/globals';
import { WorkspaceManager } from '../src/workspace_manager';
import type { WorkspaceManifest } from '../src/types';

describe('WorkspaceManager', () => {
    describe('validateWorkspace', () => {
        it('should return no errors for valid manifest', () => {
            const manifest: WorkspaceManifest = {
                version: 1,
                workspaceId: 'ws-test-123',
                name: 'Test Workspace',
                rootPath: '/path/to/workspace',
                selectedFilePath: 'main.slint',
                expandedFolderPaths: ['src', 'ui'],
                lastModified: Date.now(),
            };

            const errors = WorkspaceManager.validateWorkspace(manifest);
            expect(errors).toEqual([]);
        });

        it('should return error for invalid version', () => {
            const manifest = {
                version: 2,
                workspaceId: 'ws-test-123',
                name: 'Test',
                rootPath: '/path',
                expandedFolderPaths: [],
                lastModified: Date.now(),
            } as WorkspaceManifest;

            const errors = WorkspaceManager.validateWorkspace(manifest);
            expect(errors).toContain('Invalid version: must be 1');
        });

        // TODO: Add more validation tests in Phase 2 (T016)
    });

    describe('generateWorkspaceId', () => {
        it('should generate unique IDs', () => {
            const id1 = WorkspaceManager.generateWorkspaceId();
            const id2 = WorkspaceManager.generateWorkspaceId();
            expect(id1).not.toBe(id2);
            expect(id1).toMatch(/^ws-/);
        });
    });

    describe('loadWorkspace', () => {
        it('should return null (not implemented)', async () => {
            // TODO: Implement in Phase 2 (T016)
            const result = await WorkspaceManager.loadWorkspace('/test/path');
            expect(result).toBeNull();
        });
    });
});
