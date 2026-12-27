// make.py: every device gets exactly the game files, and nothing it needs is missing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('../', import.meta.url).pathname;
const python = (code, ...args) => execFileSync('python3', ['-c', code, ...args], { encoding: 'utf8' });

test('make.py packs the same game for every device, and signs updates with the same key', () => {
  const dir = mkdtempSync(join(tmpdir(), 'swing-make-'));
  try {
    for (const part of ['make.py', 'index.html', 'game', 'wrap']) cpSync(join(root, part), join(dir, part), { recursive: true });
    const make = (what) => execFileSync('python3', [join(dir, 'make.py'), what], { encoding: 'utf8', env: { ...process.env, XDG_DATA_HOME: join(dir, 'data') } });
    assert.match(make('all'), /Made the key/);
    const same = `
import pathlib, sys, zipfile
root = pathlib.Path(sys.argv[1])
files = {p.relative_to(root).as_posix(): p.read_bytes() for p in [root / 'index.html', *(root / 'game').rglob('*')] if p.is_file()}
web = root / 'dist' / 'web'
assert {p.relative_to(web).as_posix(): p.read_bytes() for p in web.rglob('*') if p.is_file()} == files
for name, folder in (('swing.apk', 'assets/'), ('Swing.exe', ''), ('swing', '')):
    pack = zipfile.ZipFile(root / 'dist' / name)
    assert pack.testzip() is None
    got = {n: pack.read(n) for n in pack.namelist()}
    assert {n[len(folder):]: b for n, b in got.items() if n.startswith(folder)} == files, name
`;
    python(same, dir);
    const certificate = () => python(`
import sys
b = open(sys.argv[1], 'rb').read()
i = b.index(b'\\x1a\\x87\\x09\\x71')
print(b[i + 76:i + 800].hex())`, join(dir, 'dist', 'swing.apk'));
    const first = certificate();
    assert.doesNotMatch(make('android'), /Made the key/);
    assert.equal(certificate(), first);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
