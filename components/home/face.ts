/** The face, as numbers, so it can slide from one mood to the next. */
export type Face = { lid: number; low: number; brow: number; tilt: number; mouth: number; open: number; smirk: number; squint: number };
export const moods = {
  smug: { lid: .5, low: 0, brow: 0, tilt: .5, mouth: .35, open: 0, smirk: 1, squint: 0 },
  bored: { lid: .68, low: 0, brow: -.1, tilt: 0, mouth: 0, open: 0, smirk: .2, squint: 0 },
  alarmed: { lid: .06, low: 0, brow: .8, tilt: -.5, mouth: -.2, open: .8, smirk: 0, squint: 0 },
  hurt: { lid: .2, low: .3, brow: .3, tilt: -1, mouth: -.8, open: .25, smirk: 0, squint: .8 },
  sorry: { lid: .25, low: .1, brow: .5, tilt: -1, mouth: -.6, open: 0, smirk: 0, squint: 0 },
  furious: { lid: .36, low: .2, brow: -.6, tilt: 1.3, mouth: -.35, open: .1, smirk: 0, squint: .2 },
  done: { lid: .9, low: 0, brow: 0, tilt: -.2, mouth: -.1, open: 0, smirk: 0, squint: 0 },
} satisfies Record<string, Face>;
export type Mood = keyof typeof moods;
export const FACE_W = 512, FACE_H = 300;

export function drawFace(c: CanvasRenderingContext2D, f: Face, lookX: number, lookY: number, blink: number) {
  c.clearRect(0, 0, FACE_W, FACE_H); c.lineCap = c.lineJoin = "round"; c.strokeStyle = c.fillStyle = "#17191b";
  for (const side of [-1, 1]) {
    const x = 256 + side * 82, y = 128, r = 56; const lid = Math.max(f.lid, blink);
    c.save(); c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = "#fff"; c.fill(); c.clip(); c.fillStyle = "#17191b"; c.beginPath(); c.arc(x + lookX * 26, y + 4 + lookY * 22, 21, 0, 7); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.arc(x + lookX * 26 + 7, y - 4 + lookY * 22, 6, 0, 7); c.fill();
    c.fillStyle = "#fff"; const slope = f.tilt * 14 * side * -1, top = y - r + lid * r * 2; c.beginPath(); c.moveTo(x - r - 5, y - r - 9); c.lineTo(x + r + 5, y - r - 9); c.lineTo(x + r + 5, top - slope); c.lineTo(x - r - 5, top + slope); c.fill(); c.lineWidth = 9; c.beginPath(); c.moveTo(x - r, top + slope); c.lineTo(x + r, top - slope); c.stroke();
    const low = y + r - f.low * r; c.fillStyle = "#fff"; c.fillRect(x - r, low, r * 2, r); if (f.low > .05) { c.beginPath(); c.moveTo(x - r, low + 4); c.lineTo(x + r, low + 4); c.stroke(); } c.restore();
    c.lineWidth = 9; c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke();
    const by = 48 - f.brow * 24 + (side > 0 && f.smirk > .5 ? -14 : 0), bs = f.tilt * 15 * side; c.lineWidth = 13; c.beginPath(); c.moveTo(x - 46, by - bs); c.lineTo(x + 46, by + bs); c.stroke();
    if (f.squint > .3) { c.lineWidth = 7; c.beginPath(); c.moveTo(x + side * 68, y - 14); c.lineTo(x + side * 84, y - 22); c.moveTo(x + side * 70, y + 4); c.lineTo(x + side * 88, y + 5); c.stroke(); }
  }
  c.strokeStyle = "#17191b"; c.lineWidth = 11; const my = 238; c.beginPath();
  if (f.open > .15) { c.ellipse(256, my + 8, 34, 12 + f.open * 30, 0, 0, 7); c.fillStyle = "#17191b"; c.fill(); }
  else { c.moveTo(196, my + f.mouth * -8 + 8); c.bezierCurveTo(226, my + f.mouth * 34 + 8, 286, my + f.mouth * 34 + 8, 322, my - f.mouth * 14 - f.smirk * 20 + 8); c.stroke(); if (f.smirk > .5) { c.lineWidth = 7; c.beginPath(); c.arc(328, my - 14, 13, -1.1, 1.1); c.stroke(); } }
}
