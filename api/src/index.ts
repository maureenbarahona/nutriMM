import 'dotenv/config';
import fs from 'node:fs';
import { serve } from '@hono/node-server';
import { loadConfig } from './config.js';
import { createApp } from './app.js';
import { createSqliteFoodLookup } from './db/food-db.js';
import { writeStructuredLog } from './middleware/logger.js';

const config = loadConfig();

let lookupFood;
if (fs.existsSync(config.foodDbPath)) {
  const db = createSqliteFoodLookup(config.foodDbPath);
  lookupFood = db.lookupFood;
  process.on('SIGTERM', () => db.close());
  process.on('SIGINT', () => db.close());
  writeStructuredLog({
    severity: 'INFO',
    message: 'Loaded read-only SQLite FTS5 food DB',
    foodDbPath: config.foodDbPath,
  });
} else {
  writeStructuredLog({
    severity: 'WARNING',
    message: 'Food DB not found; falling back to AI_ESTIMATE',
    foodDbPath: config.foodDbPath,
  });
}

const app = createApp({ config, lookupFood });

serve(
  {
    fetch: app.fetch,
    port: config.port,
    hostname: '0.0.0.0',
  },
  (info) => {
    writeStructuredLog({
      severity: 'INFO',
      message: 'NutriM&M API listening',
      address: info.address,
      port: info.port,
      vertexAi: config.useVertexAi,
      appCheck: config.enforceAppCheck,
      model: config.modelName,
      region: config.gcpLocation,
    });
  }
);
