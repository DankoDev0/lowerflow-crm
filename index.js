import { createServer } from './src/server.js';
import { loadEnv } from './src/env.js';

loadEnv();

const port = Number(process.env.PORT || 3000);
const server = createServer();

server.listen(port, () => {
  console.log(`LowerFlow CRM is running at http://localhost:${port}`);
});
