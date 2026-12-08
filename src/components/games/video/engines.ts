import { seededRandom } from "@/lib/game-replay";
/*
 * Eighteen FULL canvas games. Logical field is W×H; input is a pointer x and taps.
 *
 * Every engine is a complete game, not a demo:
 *  - 3 lives (first hit never ends the run — a life is lost, the player gets
 *    a short invulnerability window, and play continues);
 *  - levels / progression (speed, density, gap size and enemy mix all scale
 *    with time or score, and clearing a level pays a small bonus);
 *  - obstacles / enemies, pickups and combos;
 *  - a game-over state reached only when lives run out or the 90-second
 *    session cap (VIDEO_TICKS) is hit.
 *
 * Reward safety is unchanged: engines are seeded fixed-step simulations
 * (init(seed) + step(dt = 1/60)) shared by canvas play and server replay.
 * All randomness comes from the seeded generator stored on the state, so a
 * replay from (seed, inputs) recomputes exactly the same score. Client
 * scores alone never authorise a reward. Pause is handled in VideoGame.tsx
 * by not advancing ticks — paused time is never recorded as input.
 */
export const W = 360, H = 540;
export const C = { red: '#e10600', cream: '#f3ecdc', ink: '#0b0b0b', gold: '#f5b700', blue: '#1636d9', track: '#b00500', muted: '#777777', line: '#333333', pale: '#cccccc' };
export type Input = { px: number | null; taps: { x: number; y: number }[]; swipe: -1 | 0 | 1 };
export type S = Record<string, any> & { score: number; over: boolean; t: number; lives: number; level: number; invuln: number; combo: number; eaten?: number; streak?: number; flash?: number; flashT?: number };
export type Engine = { init: (seed: number) => S; step: (s: S, dt: number, i: Input) => void; draw: (g: CanvasRenderingContext2D, s: S) => void; hint: string };
const hit = (ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number) => ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
const bg = (g: CanvasRenderingContext2D, c = C.ink) => { g.fillStyle = c; g.fillRect(0, 0, W, H); };
const steed = (g: CanvasRenderingContext2D, x: number, y: number, r = 14, c = C.gold) => {
  // Chess-knight horse head facing right.
  g.save(); g.translate(x,y);
  g.fillStyle=C.ink; g.globalAlpha=.2; g.beginPath(); g.ellipse(0,r*.85,r*1.05,r*.26,0,0,7);g.fill();g.globalAlpha=1;
  g.fillStyle=c;g.beginPath();
  g.moveTo(-r*.75,r*.8);g.quadraticCurveTo(-r*.95,-r*.2,-r*.25,-r*.95);g.lineTo(-r*.05,-r*1.3);g.lineTo(r*.2,-r*.95);
  g.quadraticCurveTo(r*.85,-r*.7,r*1.1,r*.0);g.lineTo(r*.95,r*.3);g.quadraticCurveTo(r*.45,r*.15,r*.2,r*.1);
  g.quadraticCurveTo(r*.35,r*.5,r*.6,r*.8);g.closePath();g.fill();
  g.fillStyle=C.cream;g.globalAlpha=.55;g.beginPath();g.moveTo(-r*.7,r*.6);g.quadraticCurveTo(-r*.85,-r*.2,-r*.3,-r*.85);g.quadraticCurveTo(-r*.5,-r*.1,-r*.35,r*.6);g.fill();g.globalAlpha=1;
  g.fillStyle=C.ink;g.beginPath();g.arc(r*.35,-r*.45,r*.1,0,7);g.fill();g.beginPath();g.arc(r*.92,r*.08,r*.06,0,7);g.fill();
  g.restore();
};
const box = (g: CanvasRenderingContext2D, c: string, x: number, y: number, w: number, h: number) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const follow = (cur: number, px: number | null, sp: number, dt: number) => px == null ? cur : cur + Math.max(-sp * dt, Math.min(sp * dt, px * W - cur));
/** In-canvas HUD: lives on the left, level on the right, combo in the middle. */
const hud = (g: CanvasRenderingContext2D, s: S) => {
  g.save();
  g.fillStyle = 'rgba(11,11,11,0.88)'; g.fillRect(0, 0, W, 30);
  g.font = '700 13px sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
  g.fillStyle = C.red; g.fillText('♥'.repeat(Math.max(0, s.lives ?? 3)), 10, 16);
  if ((s.combo ?? 0) > 1) { g.fillStyle = C.gold; g.textAlign = 'center'; g.fillText('COMBO x' + s.combo, W / 2, 16); }
  g.fillStyle = C.cream; g.textAlign = 'right'; g.fillText('LVL ' + (s.level ?? 1), W - 10, 16);
  g.restore();
};
/**
 * Lose one life. While invulnerable, further hits are ignored. The reset
 * callback only runs when a life is left — on the last life the game ends.
 */
const damage = (s: S, reset?: () => void) => {
  if (s.invuln > 0 || s.over) return;
  s.lives = (s.lives ?? 3) - 1; s.combo = 0; s.invuln = 1.8;
  if (s.lives <= 0) { s.over = true; return; }
  reset?.();
};
/** Time-based level-up: crossing a level boundary pays a small bonus once. */
const levelUp = (s: S, level: number) => { if (level > (s.level ?? 1)) { s.level = level; s.score += 10; } };
const tickInvuln = (s: S, dt: number) => { if (s.invuln > 0) s.invuln -= dt; };
const base = (seed: number) => ({ random: seededRandom(seed), score: 0, over: false, t: 0, lives: 3, level: 1, invuln: 0, combo: 0 });

const lanesGame = (car: boolean): Engine => ({
  hint: 'Swipe or tap left / right to switch lanes',
  init: (seed) => ({ ...base(seed), lane: 1, obs: [], spawn: 0, coins: [] }),
  step(s, dt, i) {
    tickInvuln(s, dt);
    for (const t of i.taps) s['lane'] = Math.max(0, Math.min(2, s['lane'] + (t.x < W / 2 ? -1 : 1)));
    if (i.swipe) s['lane'] = Math.max(0, Math.min(2, s['lane'] + i.swipe));
    const level = 1 + Math.floor(s.t / 15); levelUp(s, level);
    const v = 260 + s.t * 6 + (level - 1) * 25; s['spawn'] -= dt;
    if (s['spawn'] <= 0) { s['spawn'] = Math.max(0.45, 1.1 - s.t / 60 - (level - 1) * 0.05); s['obs'].push({ l: Math.floor(s['random']() * 3), y: -60 }); if (s['random']() < 0.6) s['coins'].push({ l: Math.floor(s['random']() * 3), y: -140 }); }
    for (const o of s['obs']) o.y += v * dt; for (const c of s['coins']) c.y += v * dt;
    const px = s['lane'];
    if (s['obs'].some((o: any) => o.l === px && o.y > H - 130 && o.y < H - 60)) damage(s, () => { s['obs'] = s['obs'].filter((o: any) => !(o.l === px && o.y > H - 140)); });
    s['coins'] = s['coins'].filter((c: any) => { if (c.l === px && c.y > H - 130 && c.y < H - 60) { s.combo += 1; s.score += 10 + (s.combo >= 5 ? 5 : 0); return false; } return c.y < H; });
    s['obs'] = s['obs'].filter((o: any) => o.y < H); s.score += dt * 6;
  },
  draw(g, s) {
    bg(g, C.ink);
    box(g,C.blue,0,0,W,100);box(g,C.track,0,100,18,H);box(g,C.track,W-18,100,18,H);
    for(let k=0;k<9;k++){const x=k*45;box(g,k%2?C.ink:C.line,x,20+k%3*15,35,85);for(let j=0;j<3;j++)box(g,C.gold,x+8,28+j*18+k%3*15,4,6);}
    box(g,C.ink,18,100,W-36,H);
    for (let l = 1; l < 3; l++) { g.fillStyle=C.muted;for(let y=(s.t*300)%60+80;y<H;y+=60)g.fillRect(l*120-2,y,4,car?30:2); }
    if(!car)for(let l=0;l<3;l++){box(g,C.line,l*120+30,100,3,H);box(g,C.line,l*120+87,100,3,H);}
    for (const coin of s['coins']) { g.fillStyle=C.gold;g.beginPath();g.arc(coin.l*120+60,coin.y,10,0,7);g.fill();g.strokeStyle=C.cream;g.lineWidth=2;g.beginPath();g.arc(coin.l*120+60,coin.y,6,0,7);g.stroke(); }
    for (const o of s['obs']) {
      const ox=o.l*120+22;box(g,C.red,ox,o.y,76,64);box(g,C.cream,ox+6,o.y+7,64,28);box(g,C.blue,ox+10,o.y+10,26,21);box(g,C.blue,ox+40,o.y+10,26,21);box(g,C.gold,ox+7,o.y+46,10,7);box(g,C.gold,ox+59,o.y+46,10,7);box(g,C.line,ox+14,o.y+61,48,5);
    }
    const x=s['lane']*120+60;
    if (s.invuln > 0 && Math.floor(s.t * 8) % 2 === 0) { /* blink while invulnerable */ }
    else if(car){box(g,C.cream,x-22,H-120,44,64);box(g,C.blue,x-16,H-109,32,17);box(g,C.red,x-18,H-62,8,4);box(g,C.red,x+10,H-62,8,4);}else steed(g,x,H-95,24);
    hud(g, s);
  },
});

const flappy: Engine = {
  hint: 'Tap to flap',
  init: (seed) => ({ ...base(seed), y: H / 2, v: 0, pipes: [], spawn: 0 }),
  step(s, dt, i) {
    tickInvuln(s, dt);
    const level = 1 + Math.floor(s.score / 5); s.level = level;
    if (i.taps.length) s['v'] = -330; s['v'] += 900 * dt; s['y'] += s['v'] * dt; s['spawn'] -= dt;
    const speed = 150 + (level - 1) * 15;
    if (s['spawn'] <= 0) { s['spawn'] = Math.max(1.1, 1.6 - (level - 1) * 0.08); s['pipes'].push({ x: W, gap: 120 + s['random']() * (H - 300), passed: false }); }
    for (const p of s['pipes']) { p.x -= speed * dt; if (!p.passed && p.x < 80) { p.passed = true; s.score++; } if (p.x < 100 && p.x > 30 && (s['y'] < p.gap || s['y'] > p.gap + 150)) damage(s, () => { s['y'] = H / 2; s['v'] = 0; s['pipes'] = []; }); }
    s['pipes'] = s['pipes'].filter((p: any) => p.x > -60);
    if (s['y'] > H || s['y'] < 0) damage(s, () => { s['y'] = H / 2; s['v'] = 0; s['pipes'] = []; });
  },
  draw(g, s) { bg(g, C.blue); for (const p of s['pipes']) { box(g, C.cream, p.x, 0, 56, p.gap); box(g, C.cream, p.x, p.gap + 150, 56, H); } if (!(s.invuln > 0 && Math.floor(s.t * 8) % 2 === 0)) steed(g, 80, s['y'], 15); hud(g, s); },
};

const snake: Engine = {
  hint: 'Tap left / right side to turn',
  init: (seed) => ({ ...base(seed), body: [[9, 13]], dir: 0, acc: 0, food: [5, 5], bonus: null as number[] | null, eaten: 0 }),
  step(s, dt, i) {
    tickInvuln(s, dt);
    const level = 1 + Math.floor(s.score / 5); s.level = level;
    for (const t of i.taps) s['dir'] = (s['dir'] + (t.x < W / 2 ? 3 : 1)) % 4;
    s['acc'] += dt; if (s['acc'] < Math.max(0.08, 0.14 - (level - 1) * 0.012)) return; s['acc'] = 0;
    const [x, y] = s['body'][0]; const d = [[0, -1], [1, 0], [0, 1], [-1, 0]][s['dir']]; if (!d) return; const n = [x + (d[0] ?? 0), y + (d[1] ?? 0)];
    const reset = () => { s['body'] = [[9, 13]]; s['dir'] = 0; s['food'] = [5, 5]; s['bonus'] = null; };
    if ((n[0] ?? -1) < 0 || (n[1] ?? -1) < 0 || (n[0] ?? -1) >= 18 || (n[1] ?? -1) >= 27 || s['body'].some((b: number[]) => b[0] === n[0] && b[1] === n[1])) { damage(s, reset); return; }
    s['body'].unshift(n);
    const isBonus = s['bonus'] && n[0] === s['bonus'][0] && n[1] === s['bonus'][1];
    if (n[0] === s['food'][0] && n[1] === s['food'][1] || isBonus) {
      s.score += isBonus ? 3 : 1; const eaten = (s.eaten ?? 0) + 1; s.eaten = eaten;
      if (eaten % 5 === 0) s['bonus'] = [Math.floor(s['random']() * 18), Math.floor(s['random']() * 27)];
      else s['bonus'] = null;
      s['food'] = [Math.floor(s['random']() * 18), Math.floor(s['random']() * 27)];
    } else s['body'].pop();
  },
  draw(g, s) { bg(g); box(g, C.gold, s['food'][0] * 20 + 3, s['food'][1] * 20 + 3, 14, 14); if (s['bonus']) { g.fillStyle = C.red; g.beginPath(); g.arc(s['bonus'][0] * 20 + 10, s['bonus'][1] * 20 + 10, 9, 0, 7); g.fill(); } s['body'].forEach((b: number[], k: number) => box(g, k ? C.red : C.cream, (b[0] ?? 0) * 20 + 1, (b[1] ?? 0) * 20 + 1, 18, 18)); hud(g, s); },
};

const breakout: Engine = {
  hint: 'Drag to move the paddle',
  init: (seed) => ({ ...base(seed), px: W / 2, bx: W / 2, by: H - 80, vx: 160, vy: -260, pw: 88, cleared: 0, powerups: [], bricks: Array.from({ length: 40 }, (_, k) => ({ x: (k % 8) * 44 + 4, y: Math.floor(k / 8) * 22 + 60, on: true })) }),
  step(s, dt, i) {
    tickInvuln(s, dt);
    s['px'] = follow(s['px'], i.px, 900, dt); s['bx'] += s['vx'] * dt; s['by'] += s['vy'] * dt;
    if (s['bx'] < 6 || s['bx'] > W - 6) s['vx'] *= -1; if (s['by'] < 6) s['vy'] = Math.abs(s['vy']);
    if (s['vy'] > 0 && s['by'] > H - 46 && s['by'] < H - 30 && Math.abs(s['bx'] - s['px']) < s['pw'] / 2 + 6) { s['vy'] = -Math.abs(s['vy']) * 1.02; s['vx'] = (s['bx'] - s['px']) * 6; }
    for (const b of s['bricks']) if (b.on && hit(s['bx'] - 6, s['by'] - 6, 12, 12, b.x, b.y, 40, 18)) { b.on = false; s['vy'] *= -1; s.score += 5; s['cleared'] += 1; if (s['random']() < 0.15) s['powerups'].push({ x: b.x + 20, y: b.y }); break; }
    for (const p of s['powerups']) p.y += 160 * dt;
    s['powerups'] = s['powerups'].filter((p: any) => { if (p.y > H - 46 && Math.abs(p.x - s['px']) < s['pw'] / 2 + 8) { s['pw'] = Math.min(140, s['pw'] + 24); return false; } return p.y < H; });
    if (s['bricks'].every((b: any) => !b.on)) {
      const level = s.level + 1; s.level = level; s.score += 25; s.lives = Math.min(3, s.lives + 1);
      s['bricks'].forEach((b: any) => (b.on = true)); s['vx'] *= 1.15; s['vy'] *= 1.15;
    }
    if (s['by'] > H) damage(s, () => { s['bx'] = W / 2; s['by'] = H - 80; s['vx'] = 160; s['vy'] = -260; });
  },
  draw(g, s) { bg(g); for (const b of s['bricks']) if (b.on) box(g, b.y < 100 ? C.red : C.cream, b.x, b.y, 40, 18); for (const p of s['powerups']) { g.fillStyle = C.gold; g.beginPath(); g.arc(p.x, p.y, 8, 0, 7); g.fill(); } box(g, C.gold, s['px'] - s['pw'] / 2, H - 40, s['pw'], 10); g.fillStyle = C.cream; g.beginPath(); g.arc(s['bx'], s['by'], 7, 0, 7); g.fill(); hud(g, s); },
};

const stack: Engine = {
  hint: 'Tap to drop the block',
  init: (seed) => ({ ...base(seed), blocks: [{ x: 80, w: 200 }], cur: { x: 0, w: 200, d: 1 } }),
  step(s, dt, i) {
    tickInvuln(s, dt);
    const level = 1 + Math.floor(s.score / 10); s.level = level;
    const c = s['cur']; c.x += c.d * (160 + s.score * 12 + (level - 1) * 20) * dt; if (c.x < 0 || c.x + c.w > W) c.d *= -1;
    if (i.taps.length) { const top = s['blocks'][s['blocks'].length - 1], l = Math.max(c.x, top.x), r = Math.min(c.x + c.w, top.x + top.w);
      if (r <= l) { damage(s, () => { const t2 = s['blocks'][s['blocks'].length - 1]; s['cur'] = { x: t2.x, w: t2.w, d: 1 }; }); return; }
      const perfect = (r - l) >= top.w * 0.9; s['blocks'].push({ x: l, w: r - l }); s.score += perfect ? 2 : 1; s.combo = perfect ? s.combo + 1 : 0; s['cur'] = { x: 0, w: r - l, d: 1 }; }
  },
  draw(g, s) { bg(g, C.red); const off = Math.max(0, s['blocks'].length - 14) * 30; s['blocks'].forEach((b: any, k: number) => box(g, k % 2 ? C.cream : C.ink, b.x, H - 40 - k * 30 + off, b.w, 28)); box(g, C.gold, s['cur'].x, H - 40 - s['blocks'].length * 30 + off, s['cur'].w, 28); hud(g, s); },
};

const shooter: Engine = {
  hint: 'Drag to move · auto fire',
  init: (seed) => ({ ...base(seed), x: W / 2, shots: [], foes: [], cd: 0, spawn: 0 }),
  step(s, dt, i) {
    tickInvuln(s, dt);
    const level = 1 + Math.floor(s.t / 20); levelUp(s, level);
    s['x'] = follow(s['x'], i.px, 700, dt); s['cd'] -= dt; s['spawn'] -= dt;
    if (s['cd'] <= 0) { s['cd'] = Math.max(0.14, 0.22 - (level - 1) * 0.02); s['shots'].push({ x: s['x'], y: H - 70 }); }
    if (s['spawn'] <= 0) { s['spawn'] = Math.max(0.3, 0.9 - s.t / 80 - (level - 1) * 0.05); const r = s['random'](); const kind = r < 0.6 ? 'normal' : r < 0.85 ? 'fast' : 'armoured'; s['foes'].push({ x: 20 + s['random']() * (W - 40), y: -20, v: (kind === 'fast' ? 160 : 90) + s['random']() * 80 + s.t * 2, kind, hp: kind === 'armoured' ? 2 : 1 }); }
    for (const b of s['shots']) b.y -= 520 * dt; for (const f of s['foes']) f.y += f.v * dt;
    for (const f of s['foes']) for (const b of s['shots']) if (!f.dead && !b.dead && Math.abs(f.x - b.x) < 18 && Math.abs(f.y - b.y) < 18) { b.dead = true; f.hp -= 1; if (f.hp <= 0) { f.dead = true; s.score += f.kind === 'normal' ? 5 : 10; } }
    if (s['foes'].some((f: any) => !f.dead && (f.y > H - 40 || (Math.abs(f.x - s['x']) < 24 && f.y > H - 90)))) damage(s, () => { s['foes'] = s['foes'].filter((f: any) => f.y < H - 120); });
    s['shots'] = s['shots'].filter((b: any) => !b.dead && b.y > 0); s['foes'] = s['foes'].filter((f: any) => !f.dead);
  },
  draw(g, s) { bg(g); for (const b of s['shots']) box(g, C.gold, b.x - 2, b.y, 4, 12); for (const f of s['foes']) { const col = f.kind === 'armoured' ? C.blue : f.kind === 'fast' ? C.gold : C.red; const size = f.kind === 'armoured' ? 34 : f.kind === 'fast' ? 20 : 28; box(g, col, f.x - size / 2, f.y - size / 2, size, size); if (f.kind === 'armoured' && f.hp === 1) box(g, C.cream, f.x - 12, f.y - size / 2 - 6, 24, 3); } if (!(s.invuln > 0 && Math.floor(s.t * 8) % 2 === 0)) { g.fillStyle = C.cream; g.beginPath(); g.moveTo(s['x'], H - 90); g.lineTo(s['x'] - 20, H - 50); g.lineTo(s['x'] + 20, H - 50); g.fill(); } hud(g, s); },
};

const dodge = (space: boolean): Engine => ({
  hint: 'Drag to dodge',
  init: (seed) => ({ ...base(seed), x: W / 2, drops: [], gems: [], spawn: 0, gemSpawn: 0 }),
  step(s, dt, i) {
    tickInvuln(s, dt);
    const level = 1 + Math.floor(s.t / 15); levelUp(s, level);
    s['x'] = follow(s['x'], i.px, 650, dt); s['spawn'] -= dt; s['gemSpawn'] -= dt;
    if (s['spawn'] <= 0) { s['spawn'] = Math.max(0.12, 0.5 - s.t / 90 - (level - 1) * 0.02); s['drops'].push({ x: s['random']() * W, y: -20, r: space ? 10 + s['random']() * 18 : 8, v: 200 + s['random']() * 120 + s.t * 4 }); }
    if (s['gemSpawn'] <= 0) { s['gemSpawn'] = 7; s['gems'].push({ x: 20 + s['random']() * (W - 40), y: -20, v: 180 }); }
    for (const d of s['drops']) d.y += d.v * dt; for (const gm of s['gems']) gm.y += gm.v * dt;
    if (s['drops'].some((d: any) => Math.hypot(d.x - s['x'], d.y - (H - 70)) < d.r + 14)) damage(s, () => { s['drops'] = s['drops'].filter((d: any) => Math.hypot(d.x - s['x'], d.y - (H - 70)) > 70); });
    s['gems'] = s['gems'].filter((gm: any) => { if (Math.hypot(gm.x - s['x'], gm.y - (H - 70)) < 26) { s.combo += 1; s.score += 5; return false; } return gm.y < H + 30; });
    s['drops'] = s['drops'].filter((d: any) => d.y < H + 30); s.score += dt * 8;
  },
  draw(g, s) { bg(g, space ? C.ink : C.cream); for (const d of s['drops']) { g.fillStyle = space ? C.muted : C.red; g.beginPath(); g.arc(d.x, d.y, d.r, 0, 7); g.fill(); } for (const gm of s['gems']) { g.fillStyle = C.gold; g.beginPath(); g.arc(gm.x, gm.y, 10, 0, 7); g.fill(); } if (!(s.invuln > 0 && Math.floor(s.t * 8) % 2 === 0)) steed(g, s['x'], H - 70, 14); hud(g, s); },
});

const catcher: Engine = {
  hint: 'Drag the basket · avoid red bombs',
  init: (seed) => ({ ...base(seed), x: W / 2, items: [], spawn: 0 }),
  step(s, dt, i) {
    tickInvuln(s, dt);
    const level = 1 + Math.floor(s.score / 50); s.level = level;
    s['x'] = follow(s['x'], i.px, 800, dt); s['spawn'] -= dt;
    if (s['spawn'] <= 0) { s['spawn'] = Math.max(0.3, 0.8 - s.t / 100 - (level - 1) * 0.05); const r = s['random'](); s['items'].push({ x: 20 + s['random']() * (W - 40), y: -10, bad: r >= 0.1 && r < 0.25 + (level - 1) * 0.02, gold: r < 0.1, v: 180 + s.t * 3 + (level - 1) * 20 }); }
    for (const it of s['items']) it.y += it.v * dt;
    s['items'] = s['items'].filter((it: any) => {
      if (it.y > H - 70 && it.y < H - 40 && Math.abs(it.x - s['x']) < 44) { if (it.bad) damage(s); else { s.combo += 1; s.score += it.gold ? 15 : 5; } return false; }
      if (it.y > H) { if (!it.bad) damage(s); return false; } return true; });
  },
  draw(g, s) { bg(g, C.red); for (const it of s['items']) { g.fillStyle = it.bad ? C.ink : it.gold ? C.gold : C.cream; g.beginPath(); g.arc(it.x, it.y, 11, 0, 7); g.fill(); if (it.gold) { g.strokeStyle = C.cream; g.lineWidth = 2; g.beginPath(); g.arc(it.x, it.y, 6, 0, 7); g.stroke(); } } box(g, C.cream, s['x'] - 44, H - 50, 88, 16); hud(g, s); },
};

const whack: Engine = {
  hint: 'Tap the horses before they hide',
  init: (seed) => ({ ...base(seed), up: -1, timer: 0, golden: false }),
  step(s, dt, i) {
    tickInvuln(s, dt);
    const level = 1 + Math.floor(s.score / 50); s.level = level;
    s['timer'] -= dt;
    for (const t of i.taps) { const k = Math.floor((t.y - 90) / 140) * 3 + Math.floor(t.x / 120); if (k === s['up']) { s.score += s['golden'] ? 15 : 5; s.combo += 1; s['up'] = -1; s['golden'] = false; s['timer'] = 0.15; } }
    if (s['timer'] <= 0) { if (s['up'] >= 0) damage(s); if (!s.over) { s['golden'] = s['random']() < 0.15; s['up'] = s['random']() < 0.9 ? Math.floor(s['random']() * 9) : -1; s['timer'] = Math.max(0.45, 1.1 - s.t / 60 - (level - 1) * 0.06); } }
  },
  draw(g, s) { bg(g, C.cream); for (let k = 0; k < 9; k++) { const x = (k % 3) * 120 + 60, y = Math.floor(k / 3) * 140 + 160; g.fillStyle = C.ink; g.beginPath(); g.ellipse(x, y + 30, 46, 16, 0, 0, 7); g.fill(); if (k === s['up']) { steed(g, x, y, 30); if (s['golden']) { g.strokeStyle = C.gold; g.lineWidth = 3; g.beginPath(); g.arc(x, y, 40, 0, 7); g.stroke(); } } } hud(g, s); },
};

const tiles: Engine = {
  hint: 'Tap the black tiles, never the white',
  init: (seed) => ({ ...base(seed), rows: Array.from({ length: 5 }, (_, k) => ({ y: -k * 135, c: Math.floor(seededRandom(seed + k * 7)() * 4), done: false, gold: false })) }),
  step(s, dt, i) {
    tickInvuln(s, dt);
    const level = 1 + Math.floor(s.score / 20); s.level = level;
    const v = 180 + s.t * 5 + (level - 1) * 20;
    for (const r of s['rows']) r.y += v * dt;
    for (const t of i.taps) { const r = s['rows'].find((r: any) => t.y > r.y && t.y < r.y + 135); if (!r) continue; if (Math.floor(t.x / 90) === r.c && !r.done) { r.done = true; s.score += r.gold ? 2 : 1; s.combo += 1; } else if (!r.done) { r.done = true; damage(s); } }
    for (const r of s['rows']) if (r.y > H) { if (!r.done) damage(s); r.y -= 5 * 135; r.c = Math.floor(s['random']() * 4); r.done = false; r.gold = s['random']() < 0.1; }
  },
  draw(g, s) { bg(g, C.cream); for (const r of s['rows']) box(g, r.done ? C.pale : r.gold ? C.gold : C.ink, r.c * 90 + 1, r.y + 1, 88, 133); hud(g, s); },
};

const jumper: Engine = {
  hint: 'Drag left / right · bounce up',
  init: (seed) => ({ ...base(seed), x: W / 2, y: H - 100, v: -500, plats: Array.from({ length: 8 }, (_, k) => ({ x: seededRandom(seed + k * 13)() * (W - 70), y: H - 40 - k * 70, mx: 0, brk: false })) }),
  step(s, dt, i) {
    tickInvuln(s, dt);
    const level = 1 + Math.floor(s.score / 100); s.level = level;
    s['x'] = follow(s['x'], i.px, 600, dt); s['v'] += 900 * dt; s['y'] += s['v'] * dt;
    for (const p of s['plats']) { if (p.mx) { p.x += p.mx * dt; if (p.x < 0 || p.x > W - 70) p.mx *= -1; } }
    if (s['v'] > 0) for (const p of s['plats']) if (s['x'] > p.x - 10 && s['x'] < p.x + 80 && s['y'] > p.y - 14 && s['y'] < p.y + 4) { s['v'] = -520; if (p.brk) p.dead = true; }
    s['plats'] = s['plats'].filter((p: any) => !p.dead);
    if (s['y'] < H / 2) { const d = H / 2 - s['y']; s['y'] = H / 2; s.score += d / 10; for (const p of s['plats']) { p.y += d; if (p.y > H) { p.y -= 8 * 70; p.x = s['random']() * (W - 70); p.mx = level >= 2 && s['random']() < 0.4 ? (s['random']() < 0.5 ? -50 : 50) : 0; p.brk = level >= 3 && s['random']() < 0.25; } } }
    if (s['y'] > H) damage(s, () => { s['y'] = H - 100; s['v'] = -500; s['x'] = W / 2; s['plats'] = Array.from({ length: 8 }, (_, k) => ({ x: s['random']() * (W - 70), y: H - 40 - k * 70, mx: 0, brk: false })); });
  },
  draw(g, s) { bg(g, C.blue); for (const p of s['plats']) box(g, p.brk ? C.red : p.mx ? C.gold : C.cream, p.x, p.y, 70, 10); if (!(s.invuln > 0 && Math.floor(s.t * 8) % 2 === 0)) steed(g, s['x'], s['y'] - 14, 14); hud(g, s); },
};

const pong: Engine = {
  hint: 'Drag to keep the ball alive',
  init: (seed) => ({ ...base(seed), px: W / 2, bx: W / 2, by: 100, vx: 150, vy: 220, streak: 0 }),
  step(s, dt, i) {
    tickInvuln(s, dt);
    const level = 1 + Math.floor(s.score / 5); s.level = level;
    const pw = Math.max(60, 100 - (level - 1) * 8), speed = 1 + (level - 1) * 0.12;
    s['px'] = follow(s['px'], i.px, 900, dt); s['bx'] += s['vx'] * dt; s['by'] += s['vy'] * dt;
    if (s['bx'] < 8 || s['bx'] > W - 8) s['vx'] *= -1; if (s['by'] < 8) s['vy'] = Math.abs(s['vy']);
    if (s['vy'] > 0 && s['by'] > H - 50 && s['by'] < H - 34 && Math.abs(s['bx'] - s['px']) < pw / 2 + 6) { s['vy'] = -Math.abs(s['vy']) * 1.05 * speed; s['vx'] += (s['bx'] - s['px']) * 3; s.score++; const streak = (s.streak ?? 0) + 1; s.streak = streak; if (streak % 5 === 0) s.score += 2; }
    if (s['by'] > H) damage(s, () => { s['bx'] = W / 2; s['by'] = 100; s['vx'] = 150; s['vy'] = 220; s.streak = 0; });
  },
  draw(g, s) { bg(g, C.red); const pw = Math.max(60, 100 - ((s.level ?? 1) - 1) * 8); box(g, C.cream, s['px'] - pw / 2, H - 44, pw, 12); g.fillStyle = C.ink; g.beginPath(); g.arc(s['bx'], s['by'], 9, 0, 7); g.fill(); hud(g, s); },
};

const timing: Engine = {
  hint: 'Tap when the marker is inside the gold zone',
  init: (seed) => ({ ...base(seed), a: 0, zone: 2, sp: 2.2, flash: 0, flashT: 0 }),
  step(s, dt, i) {
    tickInvuln(s, dt);
    const level = 1 + Math.floor(s.score / 5); s.level = level;
    const tol = Math.max(0.18, 0.32 - (level - 1) * 0.03);
    s['a'] = (s['a'] + s['sp'] * dt) % (Math.PI * 2);
    const flashT = s.flashT ?? 0;
    if (flashT > 0) { const nextFlashT = flashT - dt; s.flashT = nextFlashT; if (nextFlashT <= 0) s.flash = 0; }
    if (i.taps.length) { const d = Math.abs(((s['a'] - s['zone'] + Math.PI * 3) % (Math.PI * 2)) - Math.PI); if (d < tol) { const perfect = d < 0.12; s.score += perfect ? 2 : 1; s.combo = perfect ? s.combo + 1 : 0; s['flash'] = perfect ? 1 : 2; s['flashT'] = 0.6; s['zone'] = s['random']() * Math.PI * 2; s['sp'] = Math.min(6, s['sp'] * 1.07); } else { s['flash'] = -1; s['flashT'] = 0.6; damage(s); } }
  },
  draw(g, s) { bg(g); const cx = W / 2, cy = H / 2; const level = s.level ?? 1; const tol = Math.max(0.18, 0.32 - (level - 1) * 0.03); g.lineWidth = 18; g.strokeStyle = C.line; g.beginPath(); g.arc(cx, cy, 120, 0, 7); g.stroke(); g.strokeStyle = C.gold; g.beginPath(); g.arc(cx, cy, 120, s['zone'] - tol, s['zone'] + tol); g.stroke(); g.fillStyle = C.red; g.beginPath(); g.arc(cx + Math.cos(s['a']) * 120, cy + Math.sin(s['a']) * 120, 14, 0, 7); g.fill(); g.fillStyle = C.cream; g.font = '400 64px Anton'; g.textAlign = 'center'; g.fillText(String(s.score), cx, cy + 22); g.textAlign = 'left'; if (s['flash'] !== 0) { g.font = '700 16px sans-serif'; g.textAlign = 'center'; g.fillStyle = s['flash'] === 1 ? C.gold : s['flash'] === 2 ? C.cream : C.red; g.fillText(s['flash'] === 1 ? 'PERFECT' : s['flash'] === 2 ? 'HIT' : 'MISS', cx, cy + 90); g.textAlign = 'left'; } hud(g, s); },
};

const planePosition = (time: number) => ({
  x: Math.min(W - 62, 54 + time * 13),
  y: Math.max(142, H - 174 - time * 13 + Math.sin(time * 2.2) * 7),
});
const resetPlaneRound = (s: S) => {
  s['round'] += 1;
  s['roundT'] = 0;
  s['multiplier'] = 1;
  s['crashAt'] = 1.25 + Math.pow(s['random'](), 1.45) * 5.75;
  s['phase'] = 'flying';
  s['phaseT'] = 0;
  s['lastPayout'] = 0;
  s['explosion'] = [];
  s.level = 1 + Math.floor((s['round'] - 1) / 3);
};
const drawJet = (g: CanvasRenderingContext2D, x: number, y: number, angle = 0, alpha = 1) => {
  g.save(); g.translate(x, y); g.rotate(angle); g.globalAlpha = alpha;
  g.fillStyle = C.gold; g.beginPath(); g.moveTo(-35, 1); g.lineTo(-48, 3); g.lineTo(-48, 10); g.lineTo(-20, 8); g.closePath(); g.fill();
  g.fillStyle = C.red; g.beginPath(); g.moveTo(-42, 5); g.lineTo(-57, 7); g.lineTo(-42, 10); g.closePath(); g.fill();
  g.fillStyle = C.cream; g.beginPath(); g.moveTo(37, 0); g.quadraticCurveTo(25, -10, 4, -9); g.lineTo(-23, -8); g.lineTo(-34, -2); g.lineTo(-31, 7); g.lineTo(12, 9); g.quadraticCurveTo(29, 7, 37, 0); g.fill();
  g.beginPath(); g.moveTo(3, -5); g.lineTo(-15, -28); g.lineTo(-5, -29); g.lineTo(19, -6); g.closePath(); g.fill();
  g.beginPath(); g.moveTo(0, 5); g.lineTo(-18, 25); g.lineTo(-7, 25); g.lineTo(19, 6); g.closePath(); g.fill();
  g.fillStyle = C.blue; g.beginPath(); g.ellipse(19, -4, 8, 4, -0.1, 0, 7); g.fill();
  g.fillStyle = C.red; g.fillRect(-30, -7, 8, 13);
  g.restore();
};
const plane: Engine = {
  hint: 'Tap CASH OUT before the plane explodes',
  init: (seed) => {
    const state = { ...base(seed), round: 0, roundT: 0, multiplier: 1, crashAt: 2, phase: 'flying', phaseT: 0, lastPayout: 0, explosion: [] };
    resetPlaneRound(state); return state;
  },
  step(s, dt, i) {
    if (s['phase'] === 'explosion') {
      s['phaseT'] -= dt;
      for (const p of s['explosion']) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 170 * dt; p.vx *= Math.exp(-1.2 * dt); }
      if (s['phaseT'] <= 0) { if (s.lives <= 0) s.over = true; else resetPlaneRound(s); }
      return;
    }
    if (s['phase'] === 'cashout') {
      s['phaseT'] -= dt;
      if (s['phaseT'] <= 0) resetPlaneRound(s);
      return;
    }
    s['roundT'] += dt;
    s['multiplier'] = Math.exp(s['roundT'] * 0.17);
    if (i.taps.length) {
      const payout = Math.floor((s['multiplier'] - 1) * 25);
      s.score += payout; s['lastPayout'] = payout; s['phase'] = 'cashout'; s['phaseT'] = 1.05;
      s.combo = payout >= 10 ? s.combo + 1 : 0;
      return;
    }
    if (s['multiplier'] >= s['crashAt']) {
      const pos = planePosition(s['roundT']);
      s.lives -= 1; s.combo = 0; s['phase'] = 'explosion'; s['phaseT'] = 1.15; s['crashPos'] = pos;
      s['explosion'] = Array.from({ length: 34 }, (_, k) => {
        const angle = s['random']() * Math.PI * 2, speed = 55 + s['random']() * 190;
        return { x: pos.x, y: pos.y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 35, r: 3 + s['random']() * 8, hot: k % 3 !== 0 };
      });
    }
  },
  draw(g, s) {
    bg(g, C.ink);
    const sky = g.createLinearGradient(0, 30, 0, H); sky.addColorStop(0, C.blue); sky.addColorStop(1, C.ink); g.fillStyle = sky; g.globalAlpha = 0.72; g.fillRect(0, 30, W, H - 30); g.globalAlpha = 1;
    g.fillStyle = C.cream; g.globalAlpha = 0.12;
    for (let k = 0; k < 7; k++) { const x = (k * 79 - s.t * 12) % (W + 100); g.beginPath(); g.ellipse(x, 120 + (k % 3) * 100, 48, 13, 0, 0, 7); g.fill(); }
    g.globalAlpha = 1;
    g.fillStyle = C.line; g.beginPath(); g.moveTo(0, H); g.lineTo(0, H - 88); g.lineTo(58, H - 142); g.lineTo(110, H - 80); g.lineTo(176, H - 154); g.lineTo(244, H - 72); g.lineTo(310, H - 127); g.lineTo(W, H - 72); g.lineTo(W, H); g.fill();
    const pos = planePosition(s['roundT']);
    if (s['phase'] !== 'explosion') {
      g.strokeStyle = C.gold; g.lineWidth = 3; g.globalAlpha = 0.5; g.beginPath();
      for (let k = 0; k <= 28; k++) { const p = planePosition(s['roundT'] * k / 28); if (k === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y); }
      g.stroke(); g.globalAlpha = 1;
    }
    g.textAlign = 'center'; g.fillStyle = C.cream; g.font = '800 54px Poppins, sans-serif';
    g.fillText(`${s['multiplier'].toFixed(2)}×`, W / 2, 103);
    g.fillStyle = C.pale; g.font = '600 11px Poppins, sans-serif'; g.fillText(`FLIGHT ${s['round']}  ·  POINTS ONLY`, W / 2, 126);
    if (s['phase'] === 'flying') drawJet(g, pos.x, pos.y, -0.13 + Math.sin(s['roundT'] * 2) * 0.025);
    if (s['phase'] === 'cashout') {
      const progress = 1 - s['phaseT'] / 1.05;
      drawJet(g, pos.x + progress * 150, pos.y - progress * 95, -0.35, Math.max(0, 1 - progress));
      g.fillStyle = C.gold; g.font = '800 24px Poppins, sans-serif'; g.fillText(`BANKED +${s['lastPayout']}`, W / 2, 190);
      g.fillStyle = C.cream; g.font = '600 12px Poppins, sans-serif'; g.fillText('Next flight incoming', W / 2, 214);
    }
    if (s['phase'] === 'explosion') {
      const crash = s['crashPos'], progress = 1 - s['phaseT'] / 1.15;
      g.fillStyle = C.red; g.globalAlpha = Math.max(0, 0.35 - progress * 0.35); g.fillRect(0, 30, W, H - 30);
      g.globalAlpha = Math.max(0, 1 - progress); g.strokeStyle = C.gold; g.lineWidth = 9; g.beginPath(); g.arc(crash.x, crash.y, 18 + progress * 100, 0, 7); g.stroke();
      for (const p of s['explosion']) { g.globalAlpha = Math.max(0, 1 - progress * 0.8); g.fillStyle = p.hot ? C.gold : C.red; g.beginPath(); g.arc(p.x, p.y, p.r * (1 - progress * 0.45), 0, 7); g.fill(); }
      g.globalAlpha = 1; g.fillStyle = C.cream; g.font = '900 42px Poppins, sans-serif'; g.fillText('BOOM!', W / 2, 198);
      g.fillStyle = C.red; g.font = '700 13px Poppins, sans-serif'; g.fillText(s.lives > 0 ? 'ONE LIFE LOST' : 'FINAL FLIGHT DOWN', W / 2, 224);
    }
    g.globalAlpha = s['phase'] === 'flying' ? 1 : 0.45; g.fillStyle = C.gold; g.beginPath(); g.roundRect(35, H - 88, W - 70, 52, 18); g.fill();
    g.fillStyle = C.ink; g.font = '800 15px Poppins, sans-serif'; g.fillText('TAP TO CASH OUT', W / 2, H - 65);
    g.font = '600 10px Poppins, sans-serif'; g.fillText(`BANK ${Math.floor((s['multiplier'] - 1) * 25)} PTS · NO WAGER`, W / 2, H - 47); g.globalAlpha = 1;
    hud(g, s);
  },
};

const drawApple = (g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, rotten = false) => {
  g.save(); g.translate(x, y); g.fillStyle = color;
  g.beginPath(); g.arc(-r * 0.38, 1, r * 0.7, 0, 7); g.arc(r * 0.38, 1, r * 0.7, 0, 7); g.fill();
  g.fillRect(-r * 0.72, -1, r * 1.44, r * 0.75);
  g.strokeStyle = C.ink; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, -r * 0.5); g.lineTo(r * 0.12, -r * 1.15); g.stroke();
  g.fillStyle = rotten ? C.muted : C.gold; g.beginPath(); g.ellipse(r * 0.55, -r * 0.85, r * 0.45, r * 0.2, -0.45, 0, 7); g.fill();
  if (rotten) { g.fillStyle = C.ink; g.beginPath(); g.arc(-r * 0.25, 0, 2, 0, 7); g.arc(r * 0.3, r * 0.25, 2.5, 0, 7); g.fill(); }
  g.restore();
};

const apple: Engine = {
  hint: 'Drag the basket · catch good apples',
  init: (seed) => ({ ...base(seed), x: W / 2, items: [], spawn: 0.2 }),
  step(s, dt, i) {
    tickInvuln(s, dt);
    const level = 1 + Math.floor(s.score / 45); s.level = level;
    s['x'] = follow(s['x'], i.px, 680, dt); s['spawn'] -= dt;
    if (s['spawn'] <= 0) {
      s['spawn'] = Math.max(0.28, 0.72 - (level - 1) * 0.045);
      const r = s['random']();
      const kind = r < 0.11 ? 'gold' : r < Math.min(0.42, 0.25 + level * 0.025) ? 'rotten' : 'red';
      s['items'].push({ x: 22 + s['random']() * (W - 44), y: -16, kind, v: 165 + s.t * 2.5 + level * 14, spin: s['random']() * 2 - 1 });
    }
    for (const item of s['items']) item.y += item.v * dt;
    s['items'] = s['items'].filter((item: any) => {
      if (item.y > H - 76 && item.y < H - 39 && Math.abs(item.x - s['x']) < 43) {
        if (item.kind === 'rotten') damage(s);
        else { const points = item.kind === 'gold' ? 15 : 5; s.score += points + (s.combo >= 5 ? 2 : 0); s.combo += 1; }
        return false;
      }
      if (item.y > H + 10) { if (item.kind !== 'rotten') damage(s); return false; }
      return true;
    });
  },
  draw(g, s) {
    bg(g, C.ink);
    g.fillStyle = C.cream; g.globalAlpha = 0.12;
    for (let y = 55; y < H; y += 70) g.fillRect(0, y, W, 1);
    g.globalAlpha = 1;
    for (const item of s['items']) drawApple(g, item.x, item.y, item.kind === 'gold' ? 14 : 12, item.kind === 'gold' ? C.gold : item.kind === 'rotten' ? C.muted : C.red, item.kind === 'rotten');
    g.fillStyle = C.ink; g.beginPath(); g.roundRect(s['x'] - 45, H - 52, 90, 28, 7); g.fill();
    g.strokeStyle = C.cream; g.lineWidth = 4; g.beginPath(); g.moveTo(s['x'] - 43, H - 48); g.lineTo(s['x'] - 35, H - 24); g.lineTo(s['x'] + 35, H - 24); g.lineTo(s['x'] + 43, H - 48); g.stroke();
    hud(g, s);
  },
};

const plinko: Engine = {
  hint: 'Tap a lane to drop · centre pays ×8',
  init: (seed) => {
    const state = base(seed), pegs: { x: number; y: number }[] = [];
    for (let row = 0; row < 7; row++) {
      const count = row % 2 === 0 ? 6 : 5, gap = 56, start = row % 2 === 0 ? 40 : 68;
      for (let col = 0; col < count; col++) pegs.push({ x: start + col * gap + (state.random() - 0.5) * 3, y: 116 + row * 48 });
    }
    return { ...state, balls: [], pegs, drops: 0, cooldown: 0 };
  },
  step(s, dt, i) {
    tickInvuln(s, dt); s['cooldown'] -= dt;
    const level = 1 + Math.floor(s['drops'] / 5); levelUp(s, level);
    for (const tap of i.taps) {
      if (s['cooldown'] > 0 || s['balls'].length >= 3 || s.over) continue;
      s['balls'].push({ x: Math.max(14, Math.min(W - 14, tap.x)), y: 48, vx: 0, vy: 30 });
      s['drops'] += 1; s['cooldown'] = 0.34;
    }
    for (const ball of s['balls']) {
      ball.vy += (590 + (level - 1) * 35) * dt; ball.x += ball.vx * dt; ball.y += ball.vy * dt;
      if (ball.x < 10) { ball.x = 10; ball.vx = Math.abs(ball.vx) * 0.72; }
      if (ball.x > W - 10) { ball.x = W - 10; ball.vx = -Math.abs(ball.vx) * 0.72; }
      for (const peg of s['pegs']) {
        const dx = ball.x - peg.x, dy = ball.y - peg.y, distance = Math.hypot(dx, dy);
        if (distance >= 13 || distance === 0) continue;
        const nx = dx / distance, ny = dy / distance, dot = ball.vx * nx + ball.vy * ny;
        ball.x = peg.x + nx * 13; ball.y = peg.y + ny * 13;
        if (dot < 0) { ball.vx -= 1.72 * dot * nx; ball.vy -= 1.72 * dot * ny; }
        ball.vx += (s['random']() - 0.5) * 24;
      }
    }
    const values = [0, 2, 8, 2, 0];
    s['balls'] = s['balls'].filter((ball: any) => {
      if (ball.y < H - 32) return true;
      const slot = Math.max(0, Math.min(4, Math.floor(ball.x / (W / 5)))), award = values[slot] ?? 0;
      if (award === 0) damage(s);
      else { s.score += award; s.combo += 1; }
      return false;
    });
  },
  draw(g, s) {
    bg(g, C.ink);
    g.fillStyle = C.cream; g.font = '700 12px sans-serif'; g.textAlign = 'center'; g.fillText('TAP TO DROP', W / 2, 55);
    for (const peg of s['pegs']) { g.fillStyle = C.pale; g.beginPath(); g.arc(peg.x, peg.y, 5, 0, 7); g.fill(); g.fillStyle = C.blue; g.beginPath(); g.arc(peg.x - 1, peg.y - 1, 2, 0, 7); g.fill(); }
    const values = [0, 2, 8, 2, 0];
    for (let slot = 0; slot < 5; slot++) {
      const x = slot * (W / 5); g.fillStyle = slot === 2 ? C.gold : slot === 1 || slot === 3 ? C.blue : C.red; g.globalAlpha = 0.8; g.fillRect(x + 2, H - 31, W / 5 - 4, 31); g.globalAlpha = 1;
      g.fillStyle = slot === 2 ? C.ink : C.cream; g.font = '700 15px sans-serif'; g.textAlign = 'center'; g.fillText(values[slot] === 0 ? '×0' : `×${values[slot]}`, x + W / 10, H - 10);
      if (slot > 0) { g.fillStyle = C.cream; g.fillRect(x - 1, H - 50, 2, 50); }
    }
    for (const ball of s['balls']) { g.fillStyle = C.gold; g.beginPath(); g.arc(ball.x, ball.y, 8, 0, 7); g.fill(); g.strokeStyle = C.cream; g.lineWidth = 2; g.beginPath(); g.arc(ball.x, ball.y, 5, 0, 7); g.stroke(); }
    hud(g, s);
  },
};

export const ENGINES: Record<string, Engine> = {
  runner: lanesGame(false), flappy, snake, breakout, stack, shooter, rain: dodge(false), catch: catcher, whack, tiles, jumper, pong, asteroid: dodge(true), timing, lanes: lanesGame(true), plane, apple, plinko,
};
