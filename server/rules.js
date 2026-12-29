// What the board takes: names, and runs that the game could have made.
const count = (v, most) => Number.isInteger(v) && v >= 0 && v <= most;

export const plainName = (name) => name.toLowerCase().replace(/[ ._-]/g, '');
export function nameFault(name) {
  if (typeof name !== 'string' || !/^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u.test(name) || name !== name.normalize('NFKC') || / $| {2}/.test(name)) return 'letters';
  const long = [...name].length;
  return long < 2 || long > 14 ? 'length' : '';
}

// Simulated thumbs reach about 240 points and 1.8 moves a second, and a world takes
// far longer than 6 seconds. A person is given a lot more room than that.
export function runFault(run) {
  const m = run?.marks;
  if (!m || !count(run.score, 1e8) || run.score < 1 || !count(m.time, 36000) || !count(m.depth, 999) || !count(m.combo, 99999) || !count(m.fast, 1500) || !count(m.hot, 4) || typeof m.land !== 'string' || !/^[a-z]{1,20}( and [a-z]{1,20})?$/.test(m.land)) return 'unreadable';
  const t = m.time + 1;
  if (run.score > 1500 + 900 * t || m.combo > 5 + 5 * t || m.depth < 1 || m.depth > 2 + t / 6) return 'impossible';
  const { trace } = run;
  if (!Array.isArray(trace) || trace.length < 2 || trace.length > 200) return 'unreadable';
  let last = 0;
  for (const p of trace) {
    if (!Array.isArray(p) || p.length !== 4 || !p.every((v) => Number.isFinite(v)) || p[0] < last || Math.abs(p[1]) > 1e6 || !count(p[2], 4) || !count(p[3], 999)) return 'unreadable';
    [last] = p;
  }
  return Math.abs(last - m.time) > 2 ? 'impossible' : '';
}
