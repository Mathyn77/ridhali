const http = require('http');
const { parse } = require('url');
const next = require('next');

const dev = process.env.NODE_ENV !== 'production';
const port = parseInt(process.env.PORT || '3000', 10);

const app = next({ dev, dir: __dirname });
const handle = app.getRequestHandler();

app
  .prepare()
  .then(() => {
    http
      .createServer((req, res) => {
        const parsedUrl = parse(req.url || '/', true);
        handle(req, res, parsedUrl);
      })
      .listen(port, () => {
        console.log(`> Ridhali Next.js server ready on port ${port} (${dev ? 'dev' : 'production'})`);
      });
  })
  .catch((err) => {
    console.error('Failed to start Ridhali Next.js server:', err);
    process.exit(1);
  });
