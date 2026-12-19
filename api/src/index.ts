import 'dotenv/config';
import fs from 'node:fs';
import { serve } from '@hono/node-server';
import { loadConfig } from './config.js';
import { createApp } from './app.js';
import { createSqliteFoodLookup } from './db/food-db.js';

const config = loadConfig();

let lookupFood;
if (fs.existsSync(config.foodDbPath)) {
  const db = createSqliteFoodLookup(config.foodDbPath);
  lookupFood = db.lookupFood;
  process.on('SIGTERM', () => db.close());
  process.on('SIGINT', () => db.close());
  console.log(`Loaded read-only SQLite FTS5 food DB from ${config.foodDbPath}`);
} else {
  console.warn(`Food DB not found at ${config.foodDbPath}; falling back to AI_ESTIMATE.`);
}

const app = createApp({ config, lookupFood });

serve(
  {
    fetch: app.fetch,
    port: config.port,
    hostname: '0.0.0.0',
  },
  (info) => {
    console.log(
      `NutriM&M API listening on http://${info.address}:${info.port} (vertexAi=${config.useVertexAi}, appCheck=${config.enforceAppCheck})`
    );
  }
);
