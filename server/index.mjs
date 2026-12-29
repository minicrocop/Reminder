import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createApp } from './app.mjs';

const root = dirname(fileURLToPath(import.meta.url));
const envFile = join(root, '..', '.env.local');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const port = Number(process.env.PORT ?? 8787);
const dbPath = process.env.REMINDERS_DB ?? join(root, 'data', 'reminders.db');

const app = createApp({ dbPath });
app.server.listen(port, '0.0.0.0', () => {
  console.log(`Reminders API listening on http://localhost:${port}`);
});
