import http from 'node:http';
import { attachRequestLogger } from './modules/logger.js';
import { handleRequest } from './modules/router.js';

const PORT = Number(process.env.PORT) || 3000;

const server = http.createServer(async (req, res) => {
  attachRequestLogger(req, res);

  try {
    await handleRequest(req, res);
  } catch (error) {
    console.error('Unhandled server error:', error);

    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Internal Server Error' }));
    } else if (!res.writableEnded) {
      res.end();
    }
  }
});

server.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
