import express from 'express';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const port = process.env.PORT || 8080;

app.get('/wopi-token', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({
    token: process.env.WOPI_TOKEN || 'dummy_wopi_token',
    serverUrl: process.env.WOPI_SERVER_URL || '',
  });
});

app.use(express.static(join(__dirname, 'dist')));

app.get('*', (req, res) => {
  res.sendFile(join(__dirname, 'dist', 'index.html'));
});

app.listen(port, () => {
  console.log(`UI File Browser listening on port ${port}`);
});
