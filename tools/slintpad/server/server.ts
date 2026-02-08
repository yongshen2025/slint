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

// Root: redirect to health for browser convenience
app.get('/', (_req, res) => {
    res.redirect('/health');
});

if (require.main === module) {
    const server = app.listen(PORT, () => {
        console.log(`SlintPad server listening on port ${PORT}`);
    });

    // Handle listen errors gracefully (e.g., EADDRINUSE)
    server.on('error', (err: NodeJS.ErrnoException) => {
        if (err && err.code === 'EADDRINUSE') {
            console.error(
                `Port ${PORT} is already in use. Another SlintPad server may be running.\n` +
                `To debug: run 'lsof -iTCP:${PORT} -sTCP:LISTEN -P -n' to find the PID, then 'kill <pid>' if appropriate.`
            );
            process.exit(1);
        } else {
            console.error('Server error:', err);
            process.exit(1);
        }
    });
}

export { app };
