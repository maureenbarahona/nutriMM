import 'dotenv/config';
import { serve } from '@hono/node-server';
import { loadConfig } from './config.js';
import { createApp } from './app.js';

const config = loadConfig();
const app = createApp({ config });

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
