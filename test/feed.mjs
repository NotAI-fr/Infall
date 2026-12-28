// A stand-in for GitHub's releases, for test/window.mjs and test/android.sh. It sends every
// address on to another one first, the way GitHub does after the repository was renamed.
//   node test/feed.mjs Swing-9.9.9.apk=dist/old/second.apk ...     serves these until it is stopped
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

export function serve(assets) { // { name: path }. Set broken to list a wrong checksum
  const here = 'http://127.0.0.1:8099';
  const feed = createServer((q, a) => {
    const go = (code, to) => a.writeHead(code, { Location: here + to }).end();
    const [, top, , name] = q.url.split('/');
    if (q.url === '/latest') go(301, '/repositories/1/releases/latest');
    else if (top === 'v9.9.9') go(301, `/renamed/v9.9.9/${q.url.split('/')[2]}`);
    else if (top === 'renamed' && assets[name]) go(302, `/files/x/${name}`);
    else if (top === 'files' && assets[name]) a.end(readFileSync(assets[name]));
    else if (top === 'repositories') a.end(JSON.stringify({ tag_name: 'v9.9.9', assets: Object.entries(assets).map(([one, path]) => {
      const data = readFileSync(path);
      return { name: one, size: data.length, browser_download_url: `${here}/renamed/v9.9.9/${one}`, digest: `sha256:${feed.broken ? '0'.repeat(64) : createHash('sha256').update(data).digest('hex')}` };
    }) }));
    else a.writeHead(404).end();
  }).listen(8099, '127.0.0.1');
  return feed;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) serve(Object.fromEntries(process.argv.slice(2).map((one) => one.split('='))));
