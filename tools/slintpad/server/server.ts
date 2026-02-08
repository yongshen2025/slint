// Copyright © SixtyFPS GmbH <info@slint.dev>
// SPDX-License-Identifier: GPL-3.0-only OR LicenseRef-Slint-Royalty-free-2.0 OR LicenseRef-Slint-Software-3.0

/**
 * SlintPad Local Server
 * 
 * Provides filesystem access for workspace operations.
 * Endpoints: /api/workspace/open, /api/workspace/file, /api/workspace/list, /api/workspace/manifest, /api/workspace/last
 */

import express from 'express';
import fs from 'fs/promises';
import path from 'path';
import cors from 'cors';
import { registerWorkspaceRoutes } from './server_routes';

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.text());

// Register workspace API routes
registerWorkspaceRoutes(app);

// Health check
app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: Date.now() });
});

if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`SlintPad server listening on port ${PORT}`);
    });
}

export { app };
