#!/usr/bin/env python3
"""Packs the game for a device: python3 make.py [web|android|windows|linux|all]
Without a choice it asks. The result is in the folder dist. Needs only Python 3.8
or newer: the shells the game goes into are ready-made, in wrap/shells."""
import pathlib, shutil, sys, zipfile

ROOT = pathlib.Path(__file__).resolve().parent
DIST = ROOT / 'dist'
sys.path.insert(0, str(ROOT / 'wrap'))
sys.dont_write_bytecode = True
import apk

CHOICES = {
    'web': 'files for any browser or website, iPhone and iPad too',
    'android': 'an app for phones and tablets',
    'windows': 'a game in its own window',
    'linux': 'a game in its own window',
}
FILES = [ROOT / 'index.html', *sorted(p for p in (ROOT / 'game').rglob('*') if p.is_file())]


def fill(shell, name, folder=''):
    """The same game files for every device, added to the end of a shell."""
    out = DIST / name
    shutil.copyfile(ROOT / 'wrap' / 'shells' / shell, out)
    with zipfile.ZipFile(out, 'a', zipfile.ZIP_DEFLATED) as pack:
        for file in FILES:
            pack.write(file, folder + file.relative_to(ROOT).as_posix())
    return out


def web():
    out = DIST / 'web'
    shutil.rmtree(out, ignore_errors=True)
    for file in FILES:
        to = out / file.relative_to(ROOT)
        to.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(file, to)
    python = f'& "{sys.executable}"' if sys.platform == 'win32' else 'python3'
    print(f'''Web files: {out}
  Start the server:   {python} -m http.server 8000 --directory "{out}"
  Play here:          http://localhost:8000
  Phone, same Wi-Fi:  http://<this computer's IP address>:8000
  On a website:       upload what is in that folder''')


def android():
    out = fill('android', 'swing.apk', 'assets/')
    apk.sign(out)
    print(f'Android app: {out}\n  Copy it to the phone or tablet, open it there and allow the install.')


def windows():
    print(f'Windows game: {fill("windows", "Swing.exe")}\n  Double-click it. F11 is full screen.')


def linux():
    out = fill('linux', 'swing')
    out.chmod(0o755)
    print(f'Linux game: {out}\n  Double-click it or run it in a terminal. F11 is full screen.')


def ask():
    for i, (name, what) in enumerate(CHOICES.items(), 1):
        print(f'{i}  {name:8} {what}')
    answer = input('Number or name: ').strip().lower()
    return dict(zip('1234', CHOICES)).get(answer, answer)


if __name__ == '__main__':
    choice = sys.argv[1].lower() if len(sys.argv) > 1 else ask()
    if choice not in (*CHOICES, 'all'):
        sys.exit(f'Choose one of: {", ".join(CHOICES)}, all')
    DIST.mkdir(exist_ok=True)
    for name in CHOICES if choice == 'all' else [choice]:
        globals()[name]()
