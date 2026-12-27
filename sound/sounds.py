# The sounds of the game, from recorded strings, piano, drums and impacts.
# D major throughout. Every hit is a punch, every combo link a chime, the loss the opposite of both.
import functools
from dsp import *
CELLO = f'{VSCO2}/Strings/Cello Section/spic'
PIANO = [f'{VSCO1}/Keys/Upright Piano/Player_dyn2_rr1_{n:03d}.wav' for n in range(0, 21, 2)] + [f'{VSCO2}/Keys/Upright Piano/Player_dyn2_rr1_{n:03d}.wav' for n in range(22, 45, 2)]
DRUM = f'{VSCO2}/VSCO 1 Percussion/drums/bass/bdrum_fff_1.wav'
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
nz = lambda n, seed: np.random.default_rng(seed).standard_normal(n)

# --- tools
@functools.lru_cache(None)
def walls(secs, hi):  # the echo of a big space: low tones ring longer than high ones, left and right differ
    n = int(secs * 1.2 * SR); t = np.arange(n) / SR; out = []
    for ch in (0, 1):
        g = nz(n, 50 + ch); y = lp(g, 700, 1) * np.exp(-6.9 * t / secs) * 1.3 + hp(lp(g, hi, 1), 700, 1) * np.exp(-6.9 * t / (secs * .55))
        y[:int(.012 * SR)] = 0; y[int(.012 * SR):] *= np.minimum(1, np.arange(n - int(.012 * SR)) / (.01 * SR))
        for k in range(7): y[int((.013 + .009 * k + .0037 * ((k * (3 + ch)) % 5)) * SR)] += 22 * .8 ** k * (1 if (k + ch) % 2 else -1)
        out.append(hp(y, 160, 1) / np.sqrt((y ** 2).sum()))
    return out
def hall(x, secs=1.4, wet=.35, hi=7000):  # in: one or two channels, out: two
    x = np.atleast_2d(x); x = x if len(x) == 2 else np.repeat(x, 2, 0); out = []
    for c, ir in zip(x, walls(secs, hi)):
        m = len(c) + len(ir); w = np.fft.irfft(np.fft.rfft(c, m) * np.fft.rfft(ir, m), m) * wet; w[:len(c)] += c; out.append(w)
    return np.stack(out)
def both(*parts):  # like mix, for sounds with one or two channels
    parts = [(np.repeat(np.atleast_2d(s), 2, 0)[:2] if np.ndim(s) == 1 else s, g, t) for s, g, t in parts]
    out = np.zeros((2, max(s.shape[1] + int(t * SR) for s, _, t in parts)))
    for s, g, t in parts: i = int(t * SR); out[:, i:i + s.shape[1]] += g * s
    return out
unit = lambda x: x / np.abs(x).max()
def body(hi, lo, secs, drop, d=2.5):  # the push in the stomach; its overtones carry it on a small speaker
    t = T(secs); ph = 2 * np.pi * np.cumsum(lo + (hi - lo) * np.exp(-t / drop) + 2 * hi * np.exp(-t / .003)) / SR
    return attack(np.tanh(d * np.sin(ph + .3 * np.sin(2 * ph)) * np.exp(-4.5 * t / secs)), .0008)
def snap(ms, lo, hi, seed=1): t = T(ms / 200); return unit(hp(lp(nz(len(t), seed), hi, 2), lo, 2) * np.exp(-t * 1000 / ms))
@functools.lru_cache(None)
def cello(m, hard):  # nearest short bow stroke, brought to pitch
    names = {n + str(o): 12 * (o + 2) + i for o in range(0, 6) for i, n in enumerate('C C# D D# E F F# G G# A A# B'.split())}
    import os
    have = {}
    for f in os.listdir(CELLO):
        _, n, v, r = f[:-4].split('_')
        if v == f'v{hard}' and r == 'RR1' and n in names: have[names[n]] = f
    p = min(have, key=lambda q: abs(q - m)); return unit(rate(load(f'{CELLO}/{have[p]}'), 2 ** ((m - p) / 12)))
piano_table = lambda: {21 + 2 * int(p[-7:-4]): p for p in PIANO}  # recorded every four half tones, from the lowest key
@functools.lru_cache(None)
def piano(m, secs=2.0):
    q = min(piano_table(), key=lambda q: abs(q - m)); return unit(cut(rate(load(piano_table()[q]), 2 ** ((m - q) / 12)), secs, .5))

BAR = ((1, 1, 1), (2.756, .45, .4), (5.404, .22, .16), (8.93, .08, .07))  # how a struck metal bar rings
def pulse(m, hard):
    x = cello(m, 2 if hard else 1); x = attack(cut(x[max(0, np.argmax(np.abs(x) > .55) - 200):], .34, .5), .003); t = T(.34)[:len(x)]; x = hp(x, 90) * np.exp(-t / .1)
    x = mix((x, 1, 0), (cut(piano(m, .4), .3), .8, 0), (snap(3, 1500, 7000), .25, 0)); x = x * np.exp(-np.arange(len(x)) / SR / .11)  # the bow needs a harder start than it has
    x = np.tanh((2.4 if hard else 1.2) * unit(x)); return hall(x + 1.4 * hp(x, 700, 1), .5, .16)  # a phone plays almost none of the low notes, so the middle carries them
def chime(m):  # a struck bar over a real piano string
    f = hz(m); y = tone(f, 1.7, BAR, a=.0008) + .5 * tone(2 * f, 1.7, ((1, 1, .7), (2, .3, .4)), a=.0008)
    return hall(both((unit(y), 1, 0), (piano(m, 1.3), .55, 0), (snap(3, 2500, 9000), .3, 0)), 1.7, .32, 8000)
def chord(notes, secs, bright=1): return both(*[(piano(m, secs * 1.4), 1, i * .005) for i, m in enumerate(notes)], *[(cut(cello(m, 2), .5, .6), .7, 0) for m in notes[:3]])

CHORDS = dict(skip=[50, 57, 62, 66], swing=[47, 54, 59, 62], throw=[43, 50, 59, 62, 69])
def front(x, much):  # the first moment stands out, and enough middle to come through a phone
    x = x + 1.6 * np.stack([hp(c, 650, 1) for c in x]); t = np.arange(x.shape[1]) / SR
    return x * (1 + much * np.exp(-t / .014))
def hit(name, v=0):  # punch: crack, push, and a chord opening behind it
    lo = {'skip': 73.4, 'swing': 61.7, 'throw': 49}[name]; big = name == 'throw'
    crack = W('impacts/' + {'skip': 'impact-medium-hard', 'swing': 'impact-medium-firm', 'throw': 'impact-heavy-hard'}[name]); crack = cut(rate(crack, [1, 1.08][v] * .9), .3)
    push = body(170, lo, .42 if big else .24, .03, 2.2)
    push = both((push, 1, 0), (cut(load(DRUM), .5), .7, 0)).mean(0)
    c = chord(CHORDS[name], 1.5 if big else .75, 1.2 if big else .8); c = c / np.abs(c).max()
    parts = [(crack, .85, 0), (snap(9, 900, 7500, 3 + v), .25, 0), (push, .9, 0), (hall(c, 2.0 if big else 1.2, .5), .42 if big else .3, .004)]
    if big: parts.append((cut(W('cinematic-hits/cinematic-slam-big'), .7), .6, 0))
    return front(both(*parts), 1.3)
def level():  # a new level: the punch, then the chimes tumble upwards
    run = [74, 78, 81, 86, 90, 93, 98]; parts = [(cut(W('impacts/impact-deep-hard'), .5), .8, 0), (body(260, 73.4, .5, .025, 3), .9, 0), (hall(chord([50, 57, 62, 66, 69], 1.6, 1.4), 2, .5), .16, 0)]
    for i, m in enumerate(run): c = chime(m); parts.append((c / np.abs(c).max(), .3 + .05 * i, .028 * i))
    return front(both(*parts, (cut(W('shimmers/shimmer-short-bright'), 1.2), .14, .1)), 1.2)
def stage(n):  # speed breaks through to the next stage
    notes = [[50, 57, 62], [50, 57, 62, 66, 69], [50, 57, 62, 66, 69, 74, 78], [43, 50, 57, 62, 66, 69, 74, 78, 81, 86]][n]; secs = .9 + .35 * n
    rise = sweep(.45 + .1 * n, 500, 6500 + 1500 * n, .5, lambda u: u ** .4 * (1 - u) ** 1.4, 4)
    c = both(*[(chord([m], secs, 1.6), 1, .022 * i) for i, m in enumerate(notes)]); c = c / np.abs(c).max()
    return front(both((cut(W('impacts/impact-heavy-hard'), .4), .8, 0), (body(280, 73.4 if n < 2 else 55, .4 + .15 * n, .03, 3), .9, 0), (rise, .3, .01), (hall(c, 1.8, .5), .5, 0), *([(cut(W('cinematic-hits/cinematic-slam-massive'), 1), .7, 0)] + [(unit(chime(m)), .3, .1 + .045 * i) for i, m in enumerate((86, 90, 93, 98))] if n == 3 else [])), 1.2)
def sink(notes, secs, down, top, end, seed=2):  # everything slides down and goes dark; no start to it, just a leaving
    t = T(secs); u = t / secs; bend = 2 ** (-down * u ** 1.3 / 12); out = []; low = top * (end / top) ** (u ** .6)
    for ch in (0, 1):
        y = np.zeros(len(t))
        for i, m in enumerate(notes):
            for d in (-.006, .003, .007):
                ph = 2 * np.pi * np.cumsum(hz(m) * bend * (1 + d * (1 if ch else -1))) / SR
                for k in range(1, 9): y += np.sin(k * ph + 2.4 * k * k + 1.7 * i + 900 * d) / k / (1 + (k * hz(m) * bend / low) ** 3)
        out.append(y * np.minimum(1, t / .06) * (1 - u))
    x = np.stack(out); return hall(x / np.abs(x).max(), 1.6, .3, 900)
def loss(): return sink([50, 57, 62, 65], 1.7, 14, 1100, 110)
def miss(): t = T(.35); return hall(attack(np.sin(2 * np.pi * np.cumsum(70 + 130 * np.exp(-t / .06)) / SR) * np.exp(-t / .09), .012) + .25 * lp(nz(len(t), 5), 420) * np.exp(-t / .06) * np.minimum(1, t / .012), .6, .2, 600)
def crash(): return both((miss(), 1, 0), (sink([38, 50, 57, 60], 2.6, 19, 900, 80), .8, .03), (lp(cut(load(DRUM), 1.2), 500), .8, 0))
def charged():  # full: a breath in, then a wide chord that stays open
    rise = sweep(.3, 400, 5000, .45, lambda u: u ** 2 * (1 - u) ** .3 * 2, 8); c = chord([50, 57, 62, 69], 1.3, 1.4); c = c / np.abs(c).max()
    return both((rise, .45, 0), (hall(c, 2, .6), .6, .16), (body(150, 73.4, .3, .03), .5, .17), *[(unit(chime(m)), .3, .17 + .05 * i) for i, m in enumerate((81, 86, 93))])
def tearing():  # the rope: fibres going one after another, faster and faster, then the crack. No tail, so the silence after it is real
    parts = [(cut(rate(W('impacts/impact-light-hard'), 1.3 + .1 * i), .05), .3 + .05 * i, .04 * (1 - .62 ** i)) for i in range(8)]
    string = unit(cello(50, 2)); string = cut(rate(string[max(0, np.argmax(np.abs(string) > .5) - 100):], 1.6), .09, .7)
    return front(both(*parts, (snap(8, 1200, 9000, 9), .8, .04), (string, .7, .04), (cut(W('impacts/impact-medium-hard'), .07), .9, .04)), .4)
def smash():  # through the ground: everything at once, then pieces raining past as you fall
    g = np.random.default_rng(12); parts = [(cut(W('cinematic-hits/cinematic-slam-massive'), 1.2), .55, 0), (cut(W('impacts/impact-heavy-hard'), .4), 1.3, 0), (cut(rate(W('impacts/impact-deep-hard'), .8), .6), .8, .004), (body(260, 49, .6, .05, 3), .6, 0), (snap(45, 600, 8000, 6), 1.3, 0)]
    for i in range(46):  # pieces: many and heavy at first, then few and light, each lower than it was
        u = g.random() ** 1.7; k = ('impact-light-hard', 'impact-light-firm', 'impact-medium-firm')[i % 3]; side = g.uniform(.15, .85)
        x = cut(rate(W(f'impacts/{k}'), g.uniform(.8, 2.6) * (1.2 - .5 * u)), .16); parts.append((np.stack([x * np.sqrt(1 - side), x * np.sqrt(side)]), 2.4 * (1 - u) ** 1.1 * g.uniform(.4, 1), .02 + .85 * u))
    c = chord([38, 45, 50, 57, 62, 66], 1.8, 1.4); parts.append((hall(c / np.abs(c).max(), 2.4, .6), .9, .006))
    return front(both(*parts, (sweep(1.2, 2600, 250, .6, lambda u: u ** .5 * (1 - u) ** 1.6, 14), .6, .05)), 1.2)
def deeper():  # over the edge: the floor goes, softly
    c = chord([43, 50, 57], 1, 1); return both((body(110, 49, .5, .05, 2), .8, .02), (sweep(.6, 1800, 350, .5, None, 15), .35, 0), (hall(c / np.abs(c).max(), 1.6, .6), .35, .03))
def hurl():  # a wound-up throw lets go: the string kicks, and air rips after it
    x = unit(cello(57, 2)); x = cut(x[max(0, np.argmax(np.abs(x) > .5) - 100):], .3, .6)
    return front(both((x, .8, 0), (cut(piano(50, .6), .4), .5, 0), (body(200, 73.4, .2, .025, 2.5), .7, 0), (cut(W('whooshes/whoosh-fast-hard'), .45), .6, 0)), .9)
def zap(n):  # charged ground lets go into the ball: a crackle running up into a struck string, each of the five higher, wider and heavier
    g = np.random.default_rng(60 + n); u = n / 4; parts = []
    for i in range(6 + 7 * n):  # sparks, dense at the start and thinning out
        side = g.uniform(.15, .85); x = snap(g.uniform(.6, 2.2), 1400, 9500, 70 + i); parts.append((np.stack([x * np.sqrt(1 - side), x * np.sqrt(side)]), (.45 + .75 * u) * g.uniform(.4, 1), (.06 + .3 * u) * g.random() ** 1.8))
    top = [62, 66, 69, 74, 78][n]; string = unit(cello(top, 2)); string = cut(string[max(0, np.argmax(np.abs(string) > .5) - 100):], .22 + .1 * u, .6)
    # the push is the same as in the skip that plays with it, so that the two add up
    string = np.tanh((2 + 3 * u) * string)  # torn wider open with every step
    c = chord([[50, 62], [50, 62, 66], [50, 57, 66, 69], [50, 57, 66, 69, 74], [43, 50, 62, 69, 74, 78]][n], .5 + .5 * u, 1.3)
    parts += [(string, .5 + .2 * u, 0), (unit(piano(top, .5)), .4, 0), (body(170, 73.4, .24 + .18 * u, .03, 2.2), .8 + .9 * u, 0), (hall(c / np.abs(c).max(), 1 + u, .5), .2 + .25 * u, .003)]
    if n > 1: parts.append((cut(W('impacts/impact-heavy-hard'), .3), .25 * (n - 1), 0))
    return front(both(*parts), .7 + .5 * u)
def skim(n):  # gliding over a mirror: nothing is struck, a rubbed glass slides up to its note as the air opens, from one ear to the other
    u = n / 4; secs = 1.15 + .15 * u; t = T(secs); top = [74, 78, 81, 83, 86][n]; out = []
    bend = -(4 + u) * np.exp(-t / .075)  # it comes up from below and settles
    swell = np.minimum(1, t / .11) ** 1.6 * np.exp(-np.maximum(0, t - .13) / (.26 + .1 * u)); side = .5 + .4 * np.tanh((t - .2) / .12)
    air = sweep(.6, 900, 5200 + 2800 * u, .4, lambda v: v ** 1.2 * (1 - v) ** 1.8 * 5, 80 + n); air = np.pad(air, (0, max(0, len(t) - len(air))))[:len(t)]
    for ch in (0, 1):
        y = np.zeros(len(t))
        for m, g in [(top, 1), (top - 12, .45)] + [(top + 7, .3)] * (n > 1) + [(top + 12, .28)] * (n > 2):
            ph = 2 * np.pi * np.cumsum(hz(m) * 2 ** ((bend + .1 * np.sin(2 * np.pi * 5.5 * t + ch) * np.minimum(1, t / .4)) / 12) * (1 + (.0012 if ch else -.0012))) / SR
            y += g * (np.sin(ph) + .22 * np.sin(2 * ph + .7) + .13 * np.sin(3 * ph) + (.05 + .06 * u) * np.sin(4.2 * ph))
        out.append((unit(y) * swell + (.3 + .15 * u) * air) * np.sqrt(side if ch else 1 - side))
    return hall(np.stack(out), 1.6 + .6 * u, .4, 9000)
def hook(): return hall(both((pulse(74, 1), .5, 0), (snap(4, 2500, 9000), .4, 0)), .5, .15)
def passing(n):  # something goes by: a sharp swell, high coming and low going, from right to left
    secs = .3; t = T(secs) - .11; v = [16, 24, 34][n]; d = np.sqrt(1 + (v * t) ** 2); near = d ** -2.2; drop = 1 - .42 * v * t / d; x = nz(len(t) + 4096, 20 + n)
    g = np.interp(np.cumsum(drop), np.arange(len(x)), x); g = unit(hp(lp(g, 5000, 1), 700, 1)); side = .5 - .42 * v * t / d
    return np.stack([g * near * np.sqrt(1 - side), g * near * np.sqrt(side)])
def air():  # wind in the ears
    n = int(6 * SR); return np.stack([lp(hp(nz(n, 30 + c), 220, 1), 1100, 1) * (1 + .35 * np.interp(np.arange(n), np.linspace(0, n, 40), nz(40, 33 + c).clip(-1.5, 1.5))) for c in (0, 1)])
def tear():  # the air ripping, for high speed
    n = int(4 * SR); out = []
    for c in (0, 1): g = np.maximum(0, np.interp(np.arange(n), np.linspace(0, n, 160), nz(160, 43 + c))); out.append(np.tanh(1.5 * hp(lp(nz(n, 40 + c), 4500, 2), 1300, 2) * (.4 + g)))
    return np.stack(out)
