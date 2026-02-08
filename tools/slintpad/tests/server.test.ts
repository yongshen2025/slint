// Copyright © SixtyFPS GmbH <info@slint.dev>
// SPDX-License-Identifier: GPL-3.0-only OR LicenseRef-Slint-Royalty-free-2.0 OR LicenseRef-Slint-Software-3.0

/**
 * Server-side tests for workspace API endpoints
 * Tests to be implemented in Phase 2 (T015)
 */

import { describe, it, expect, beforeAll, afterAll, jest } from '@jest/globals';
import { app } from '../server/server';
import request from 'supertest';

describe('Workspace Server API', () => {
    beforeAll(async () => {
        // TODO: Start test server
    });

    afterAll(async () => {
        // TODO: Stop test server
    });

    describe('Health and demo workspace', () => {
        it('health endpoint should return ok', async () => {
            const res = await request(app).get('/health');
            expect(res.status).toBe(200);
            expect(res.body).toHaveProperty('status', 'ok');
        });

        it('open-demo workspace returns manifest and fileTree or 404 if demos not present', async () => {
            const res = await request(app).get('/api/workspace/open-demo').query({ location: 'demos/printerdemo/ui/printerdemo.slint' });
            expect([200, 404]).toContain(res.status);
            if (res.status === 200) {
                expect(res.body).toHaveProperty('manifest');
                expect(res.body).toHaveProperty('fileTree');
            }
        });
    });

    // Placeholder: additional tests for file/list/manifest endpoints will be added in T015

});
