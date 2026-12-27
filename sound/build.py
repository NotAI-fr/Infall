# Renders every sound of the game into game/sounds.json: { name: [samples, MP3 as text] }.
# Needs numpy, ffmpeg and the recordings (see docs/development.md): SOUNDS=<folder> python3 sound/build.py
import base64, json, pathlib, subprocess, tempfile
from multiprocessing import Pool
from dsp import *
import sounds as s
OUT = pathlib.Path(__file__).resolve().parent.parent / 'game/sounds.json'

def jobs():  # name, what makes it, loudness (above 300 Hz, as a phone plays it). The most needed load first
    for v in (0, 1): yield f'skip{v + 1}', (s.hit, 'skip', v), -18
    for v in (0, 1): yield f'swing{v + 1}', (s.hit, 'swing', v), -19
    yield 'throw', (s.hit, 'throw'), -14.5
    for name, to in dict(hook=-30, miss=-23, crash=-18, air=-26, tear=-26).items(): yield name, (getattr(s, name),), to
    for n in range(3): yield f'pass{n + 1}', (s.passing, n), -24
    yield 'level', (s.level,), -15
    yield 'loss', (s.loss,), -19
    for name, to in dict(charged=-22, tearing=-20, smash=-11, deeper=-20, hurl=-19).items(): yield name, (getattr(s, name),), to
    for n in range(5): yield f'zap{n + 1}', (s.zap, n), (-27, -19, -16.8, -16.8, -13.5)[n]
    for n in range(5): yield f'skim{n + 1}', (s.skim, n), (-19.2, -18.8, -18.4, -18.2, -18.4)[n]
    for n in range(4): yield f'stage{n + 1}', (s.stage, n), -17 + 1.2 * n
    for m in range(62, 107, 4): yield f'chime{m}', (s.chime, m), -21
    for hard, kind in enumerate(('soft', 'hard')):
        for m in range(43, 80, 4): yield f'{kind}{m}', (s.pulse, m, hard), -26

def one(job):
    name, (f, *a), target = job; mono = lambda y: y.mean(0); x = np.atleast_2d(f(*a)); x = x if len(x) == 2 else np.repeat(x, 2, 0)
    if name in ('air', 'tear'):
        x = np.stack([loop(c, len(c) / SR - .5) for c in x])
        for _ in range(4): x = np.clip(x * 10 ** ((target - heard(mono(x), .4)) / 20), -.97, .97)
    else:
        x = np.stack([hp(np.pad(c, (0, 400)), 32) for c in x])
        for _ in range(6): x = x * 10 ** ((target - heard(mono(x))) / 20); a = np.abs(x); x = np.where(a > .6, np.sign(x) * (.6 + .35 * np.tanh((a - .6) / .35)), x)
        big = np.abs(x).max(0); x = x[:, :np.where(big > .003 * big.max())[0][-1] + 1]; k = min(3000, x.shape[1] // 3); x[:, -k:] *= np.linspace(1, 0, k)
    with tempfile.NamedTemporaryFile(suffix='.mp3') as f:  # a real file, so its header can say where the sound starts
        subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '64k' if name[:4] in ('soft', 'hard') else '96k', f.name], input=x.T.astype(np.float32).tobytes(), check=True)
        mp3 = f.read()
    return name, [x.shape[1], base64.b64encode(mp3).decode()]

if __name__ == '__main__':
    with Pool(4) as pool: OUT.write_text(json.dumps(dict(pool.map(one, list(jobs()), chunksize=2)), separators=(',', ':')))
