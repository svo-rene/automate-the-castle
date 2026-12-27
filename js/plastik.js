'use strict';
// --- 💡 Plastische Figuren: Licht, Kontur und Schatten für alles, was sich auf dem Feld bewegt ---------------------
// Jede Figur wird einmal je Bewegungsbild gemalt, bekommt überall dasselbe Licht (Mond links oben) und liegt danach
// fertig im Speicher; im Spiel wird sie nur noch kopiert. Das sieht räumlich aus und ist schneller als vorher
// (früher: Weichzeichner-Schatten für jedes Monster in jedem Bild).
// Maße der Malfunktionen: Einheit k = halbe Figurgröße, (0, 0) = Mitte, Füße bei y ≈ 0.84, Blick nach rechts (zur Burg).

const LICHT = { x: -1 };   // Lichtseite beim Malen: −1 = links; beim gespiegelten Malen +1, damit das Licht links bleibt
const mischFarbe = (() => {
  const merk = new Map();
  return (hex, ziel, q) => {   // hex → ziel mischen, q = 0…1
    const key = hex + ziel + q;
    let f = merk.get(key);
    if (!f) {
      const z = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), a = z(hex), b = z(ziel);
      f = `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * q)).join(',')})`;
      merk.set(key, f);
    }
    return f;
  };
})();
const hellFarbe = (f, q = 0.45) => mischFarbe(f, '#fff6d8', q);     // Mond- und Fackellicht: warmes Weiß
const dunkelFarbe = (f, q = 0.5) => mischFarbe(f, '#1a1040', q);    // Schatten: Nachtblau statt Schwarz

// Runder Körper (Ellipse) mit Licht und Schattenseite
function kugel(g, x, y, rx, ry, farbe, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(rx, ry);
  const w = Math.atan2(-0.55, 0.42 * LICHT.x) - rot, lx = Math.cos(w) * 0.55, ly = Math.sin(w) * 0.55;
  const gr = g.createRadialGradient(lx, ly, 0.05, lx * 0.35, ly * 0.35, 1.22);
  gr.addColorStop(0, hellFarbe(farbe, 0.6)); gr.addColorStop(0.32, hellFarbe(farbe, 0.18)); gr.addColorStop(0.62, farbe); gr.addColorStop(1, dunkelFarbe(farbe, 0.55));
  g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 1, 0, Math.PI * 2); g.fill();
  g.restore();
}
// Beliebige Form: Punkte [[x, y], [cx, cy, x, y] …] (vier Zahlen = Bogen), Verlauf von der Licht- zur Schattenseite
function form(g, farbe, pts, staerke = 1) {
  let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
  g.beginPath();
  pts.forEach((p, i) => {
    const x = p[p.length - 2], y = p[p.length - 1];
    if (!i) g.moveTo(x, y); else if (p.length === 4) g.quadraticCurveTo(...p); else g.lineTo(x, y);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  });
  g.closePath();
  const l = LICHT.x < 0, gr = g.createLinearGradient(l ? x0 : x1, y0, l ? x1 : x0, y1);
  gr.addColorStop(0, hellFarbe(farbe, 0.4 * staerke)); gr.addColorStop(0.45, farbe); gr.addColorStop(1, dunkelFarbe(farbe, 0.45 * staerke));
  g.fillStyle = gr; g.fill();
}
// Arm, Bein, Stiel: runder Balken mit heller Lichtkante
function glied(g, farbe, breite, ...pts) {
  const zug = (f, b, dx, dy) => {
    g.strokeStyle = f; g.lineWidth = b; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x + dx, y + dy)); g.stroke();
  };
  zug(dunkelFarbe(farbe, 0.35), breite, 0, 0);
  zug(farbe, breite * 0.72, LICHT.x * breite * 0.1, -breite * 0.06);
  zug(hellFarbe(farbe, 0.4), breite * 0.24, LICHT.x * breite * 0.2, -breite * 0.16);
}
// Auge mit Glanzpunkt; boese = schräge Braue, zu = zusammengekniffen
function blick(g, x, y, r, { boese = false, iris = '#1a1020', braue = '#1a1020' } = {}) {
  FZ.ell(g, x, y, r, r * 1.12, '#ffffff'); FZ.ell(g, x + r * 0.28, y + r * 0.08, r * 0.58, r * 0.7, iris);
  FZ.kreis(g, x + r * 0.08, y - r * 0.28, r * 0.24, '#ffffff');
  if (boese) { g.strokeStyle = braue; g.lineCap = 'round'; g.lineWidth = r * 0.62; g.beginPath(); g.moveTo(x - r * 0.95, y - r * 1.35); g.lineTo(x + r * 1.05, y - r * 0.62); g.stroke(); }
}

// --- Bildspeicher -----------------------------------------------------------------------------------------------
const FIGUR_BILDER = new Map();
let FIGUR_PIXEL = 0;
const FIGUR_PIXEL_MAX = 24e6;   // rund 96 MB; älteste Bilder fliegen zuerst (z. B. nach einer Größenänderung des Fensters)
const neueFlaeche = (b, h = b) => { const c = document.createElement('canvas'); c.width = b; c.height = h; return c; };
function einfarbig(bild, farbe) {   // nur die Umrissform, in einer Farbe
  const c = neueFlaeche(bild.width, bild.height), g = c.getContext('2d');
  g.drawImage(bild, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = farbe; g.fillRect(0, 0, c.width, c.height);
  return c;
}
// Kante auf einer Seite: Umriss minus verschobener Umriss, in mehreren Schritten weich auslaufend
function randLicht(g, bild, farbe, dx, dy, schritte, deck) {
  const sil = einfarbig(bild, farbe), t = neueFlaeche(bild.width, bild.height), tg = t.getContext('2d');
  g.save(); g.globalCompositeOperation = 'source-atop'; g.globalAlpha = deck / schritte;
  for (let i = 1; i <= schritte; i++) {
    tg.globalCompositeOperation = 'copy'; tg.drawImage(sil, 0, 0);
    tg.globalCompositeOperation = 'destination-out'; tg.drawImage(bild, dx * i / schritte, dy * i / schritte);
    g.drawImage(t, 0, 0);
  }
  g.restore();
}
/* Fertiges Bild einer Figur holen oder malen.
   key = was genau (Art, Bewegungsbild …), s = Größe in Pixeln, mal(g) = malt in k-Einheiten,
   kasten = halbe Bildbreite in k, spiegeln = Blick nach links, umriss = Konturstärke */
function figurBild(g, key, s, mal, { kasten = 2.1, spiegeln = false, umriss = 1 } = {}) {
  const m = g.getTransform(), echt = Math.max(4, s * Math.hypot(m.a, m.b));
  const stufe = Math.ceil(Math.log(echt) / Math.log(1.07)), h = Math.min(900, 1.07 ** stufe);   // Größen in 7-%-Stufen
  const voll = `${key}|${stufe}|${spiegeln ? 'L' : 'R'}`;
  let b = FIGUR_BILDER.get(voll);
  if (b) { if (b.alt !== FIGUR_BILDER.zug) { FIGUR_BILDER.delete(voll); FIGUR_BILDER.set(voll, b); b.alt = FIGUR_BILDER.zug; } return b; }
  const k = h / 2, n = Math.ceil(kasten * k * 2) + 4, roh = neueFlaeche(n), rg = roh.getContext('2d');
  rg.translate(n / 2, n / 2); rg.scale(spiegeln ? -k : k, k);
  LICHT.x = spiegeln ? 1 : -1;
  try { mal(rg); } finally { LICHT.x = -1; }
  rg.setTransform(1, 0, 0, 1, 0, 0); rg.globalAlpha = 1; rg.globalCompositeOperation = 'source-over';
  const sch = Math.max(3, Math.min(10, Math.round(h / 14))), form0 = einfarbig(roh, '#000000');
  randLicht(rg, form0, '#0e0838', -h * 0.075, -h * 0.095, sch, 0.62);   // Schattenseite rechts unten
  randLicht(rg, form0, '#fff4cc', h * 0.03, h * 0.036, Math.min(sch, 4), 0.85);   // Lichtkante links oben
  // Kontur: dunkle Form rundherum, darüber die Figur
  const c = neueFlaeche(n), cg = c.getContext('2d'), kontur = einfarbig(form0, '#140c26'), r = umriss * Math.max(1, h * 0.022);
  for (let i = 0; i < 12; i++) { const w = i / 12 * Math.PI * 2; cg.drawImage(kontur, Math.cos(w) * r, Math.sin(w) * r); }
  cg.drawImage(roh, 0, 0);
  b = { bild: c, form: form0, n, h, weiss: null, alt: FIGUR_BILDER.zug };
  FIGUR_BILDER.set(voll, b); FIGUR_PIXEL += n * n * 2;
  for (const [alt, x] of FIGUR_BILDER) { if (FIGUR_PIXEL <= FIGUR_PIXEL_MAX || x === b) break; FIGUR_BILDER.delete(alt); FIGUR_PIXEL -= x.n * x.n * 2; }
  return b;
}
FIGUR_BILDER.zug = 0;
function figurZeichnen(g, b, x, y, s, weiss = 0) {
  const w = b.n * s / b.h;
  g.drawImage(b.bild, x - w / 2, y - w / 2, w, w);
  if (weiss > 0) {   // Treffer: die ganze Figur blitzt hell auf (genau in ihrer Form)
    if (!b.weiss) b.weiss = einfarbig(b.form, '#fffbe8');
    const a = g.globalAlpha; g.globalAlpha = a * Math.min(1, weiss); g.drawImage(b.weiss, x - w / 2, y - w / 2, w, w); g.globalAlpha = a;
  }
}
// Schlagschatten: die Form der Figur, auf den Boden gekippt, weg vom Mond (nach rechts unten). fuss = Fußhöhe unter der Mitte
function figurSchatten(g, b, x, y, s, fuss = 0.42, deck = 0.34, laenge = 1) {
  const w = b.n * s / b.h;
  g.save(); g.globalAlpha *= deck; g.translate(x, y + s * fuss); g.transform(1, 0, -0.5 * laenge, -0.3 * laenge, 0, 0);
  g.drawImage(b.form, -w / 2, -w / 2 - s * fuss, w, w); g.restore();
  FZ.ell(g, x + s * 0.03, y + s * fuss, s * 0.34, s * 0.095, `rgba(6,6,24,${deck})`);
}

// --- 👾 Monster --------------------------------------------------------------------------------------------------
// Jede Malfunktion: (g, p, hieb) mit p = Schrittphase 0…1 (läuft nahtlos im Kreis), hieb = 0…1 Ausholen/Zuschlagen
const TAU = Math.PI * 2;
const beinPaar = (g, farbe, breite, liste, y0, y1, p, weit = 0.2) => {   // liste: [x, Phase]; Füße heben sich beim Vorschwingen
  for (const [x, ph] of liste) { const w = (p + ph) * TAU, heb = Math.max(0, Math.cos(w)) * 0.1; glied(g, farbe, breite, [x, y0], [x + Math.sin(w) * weit * 0.4, (y0 + y1) / 2 - heb * 0.4], [x + Math.sin(w) * weit, y1 - heb]); }
};
const MONSTER_BILD = {
  ratte(g, p, hieb) {
    const b = Math.abs(Math.sin(p * TAU)) * -0.1, f = '#a99bd0', w = Math.sin(p * TAU);
    glied(g, '#f08fa6', 0.1, [-0.55, 0.42 + b], [-0.95, 0.3 + w * 0.08], [-1.2, 0.02 + w * 0.14], [-1.42, 0.12 + w * 0.05]);
    beinPaar(g, '#f0a0b4', 0.14, [[-0.38, 0], [0.12, 0.5]], 0.55, 0.8, p, 0.26);
    kugel(g, -0.2, 0.3 + b, 0.62, 0.44, f, -0.08);
    FZ.ell(g, -0.05, 0.56 + b, 0.38, 0.13, 'rgba(240,226,255,.55)');
    beinPaar(g, '#f0a0b4', 0.14, [[-0.24, 0.5], [0.28, 0]], 0.58, 0.82, p, 0.26);
    kugel(g, 0.22, -0.32 + b, 0.27, 0.29, f, -0.3); kugel(g, 0.2, -0.3 + b, 0.16, 0.19, '#ff9ab4', -0.3);
    kugel(g, 0.5, 0.06 + b, 0.44, 0.37, f, 0.12);
    kugel(g, 0.62, -0.28 + b, 0.24, 0.27, f, 0.1); kugel(g, 0.63, -0.26 + b, 0.14, 0.17, '#ff9ab4', 0.1);
    kugel(g, 0.96, 0.12 + b, 0.1, 0.09, '#ff6f92');
    blick(g, 0.6, 0.0 + b, 0.13, { boese: true });
    g.fillStyle = '#fff'; g.fillRect(0.72, 0.3 + b, 0.08, 0.13 + hieb * 0.06); g.fillRect(0.82, 0.29 + b, 0.08, 0.13 + hieb * 0.06);
  },
  schleim(g, p, hieb, mini = false) {
    const q = Math.sin(p * TAU), hoch = 1 + q * 0.13, br = 1 - q * 0.1, f = mini ? '#a6e84a' : '#4fd65a', y = 0.82 - Math.max(0, q) * 0.1;
    const h = 1.25 * hoch, b = 0.86 * br;
    g.beginPath(); g.moveTo(-b, y - 0.12); g.bezierCurveTo(-b * 1.02, y - h * 0.9, -b * 0.55, y - h, 0, y - h); g.bezierCurveTo(b * 0.55, y - h, b * 1.02, y - h * 0.9, b, y - 0.12);
    g.quadraticCurveTo(b * 0.95, y + 0.05, 0, y + 0.04); g.quadraticCurveTo(-b * 0.95, y + 0.05, -b, y - 0.12); g.closePath();
    const gr = g.createRadialGradient(LICHT.x * b * 0.4, y - h * 0.75, 0.05, 0, y - h * 0.42, b * 1.25);
    gr.addColorStop(0, hellFarbe(f, 0.75)); gr.addColorStop(0.35, hellFarbe(f, 0.15)); gr.addColorStop(0.7, f); gr.addColorStop(1, dunkelFarbe(f, 0.55));
    g.fillStyle = gr; g.fill();
    FZ.ell(g, -LICHT.x * b * 0.3, y - 0.16, b * 0.5, 0.12, 'rgba(255,255,190,.28)');   // Licht scheint durch
    for (const [bx, by, r] of [[-0.35, 0.3, 0.07], [0.42, 0.75, 0.05], [-0.1, 0.62, 0.05], [0.12, 0.22, 0.06]]) { FZ.kreis(g, bx * br, y - by * hoch, r, 'rgba(245,255,220,.4)'); }
    FZ.ell(g, LICHT.x * b * 0.45, y - h * 0.8, 0.2, 0.09, 'rgba(255,255,255,.85)', LICHT.x * 0.6); FZ.kreis(g, LICHT.x * b * 0.7, y - h * 0.56, 0.05, 'rgba(255,255,255,.8)');
    const ay = y - h * 0.55, r = mini ? 0.19 : 0.17;
    blick(g, 0.1, ay, r); blick(g, 0.54 * br, ay, r);
    g.fillStyle = '#17451f'; g.beginPath(); g.ellipse(0.33, ay + 0.29, 0.16, 0.06 + hieb * 0.12, 0, 0, Math.PI); g.fill();
  },
  minischleim(g, p, hieb) { MONSTER_BILD.schleim(g, p, hieb, true); },
  wolf(g, p, hieb, fuchs = false) {
    const F = fuchs ? { fell: '#ff8a2a', hell: '#fff0da', bein: '#6a3218', iris: '#1a1020', ohr: '#6a3218' } : { fell: '#7f9be0', hell: '#e4ecff', bein: '#5a70b4', iris: '#c02a10', ohr: '#48579a' };
    const b = Math.sin(p * TAU) * 0.06, w = p * TAU, neig = Math.cos(w) * 0.07;
    beinPaar(g, dunkelFarbe2(F.bein), 0.19, [[-0.5, 0.1], [0.42, 0.6]], 0.3, 0.8, p, 0.42);
    g.save(); g.translate(0, b); g.rotate(neig);
    // buschiger Schwanz
    kugel(g, -1.0, -0.24 - Math.sin(w) * 0.1, 0.46, 0.2, F.fell, 0.55 + Math.sin(w) * 0.15); kugel(g, -1.3, -0.44 - Math.sin(w) * 0.14, 0.2, 0.14, F.hell, 0.6);
    kugel(g, -0.15, 0.08, 0.78, 0.42, F.fell); FZ.ell(g, 0, 0.36, 0.5, 0.12, F.hell);
    // Nackenfell
    form(g, F.fell, [[-0.35, -0.24], [-0.2, -0.6], [0, -0.42], [0.12, -0.75], [0.3, -0.5], [0.5, -0.1], [0.1, 0.1]]);
    kugel(g, 0.38, 0.12, 0.34, 0.36, F.hell);
    g.restore();
    beinPaar(g, F.bein, 0.2, [[-0.36, 0.35], [0.55, 0.85]], 0.32, 0.84, p, 0.42);
    g.save(); g.translate(0.72, -0.28 + b * 1.4 + neig); g.rotate(-hieb * 0.35);
    form(g, F.ohr, [[-0.3, -0.18], [-0.28, -0.72], [0.02, -0.34]]);
    kugel(g, 0, 0, 0.42, 0.38, F.fell);
    form(g, F.fell, [[-0.05, -0.25], [0.12, -0.74], [0.26, -0.18]]); form(g, '#ff9ab4', [[0.04, -0.3], [0.12, -0.55], [0.18, -0.26]], 0.4);
    if (hieb) form(g, '#8a1a2a', [[0.2, 0.12], [0.62, 0.1], [0.5, 0.12 + 0.3 * hieb], [0.2, 0.24]], 0.3);
    form(g, F.hell, [[0.1, -0.06], [0.4, -0.1, 0.72, 0.02], [0.76, 0.12, 0.62, 0.16], [0.15, 0.26]]);
    kugel(g, 0.7, 0.0, 0.1, 0.08, '#241a30');
    g.fillStyle = '#fff'; for (const zx of [0.36, 0.5]) { g.beginPath(); g.moveTo(zx, 0.15); g.lineTo(zx + 0.04, 0.27); g.lineTo(zx + 0.09, 0.14); g.fill(); }
    blick(g, 0.16, -0.12, 0.13, { boese: true, iris: F.iris, braue: F.ohr });
    g.restore();
  },
  fuchs(g, p, hieb) { MONSTER_BILD.wolf(g, p, hieb, true); },
  felsling(g, p, hieb) {
    const w = p * TAU, b = -Math.abs(Math.sin(w)) * 0.08, kipp = Math.sin(w) * 0.05, f = '#8f93ad';
    for (const [x, ph] of [[-0.35, 0], [0.32, 0.5]]) { const v = Math.sin((p + ph) * TAU), h = Math.max(0, Math.cos((p + ph) * TAU)) * 0.12; form(g, '#6b6e88', [[x - 0.22 + v * 0.1, 0.4], [x + 0.22 + v * 0.1, 0.4], [x + 0.28 + v * 0.16, 0.84 - h], [x - 0.24 + v * 0.16, 0.84 - h]]); }
    g.save(); g.translate(0, b); g.rotate(kipp);
    form(g, dunkelFarbe2(f), [[-0.98, -0.12], [-0.62, -0.28], [-0.52, 0.34], [-0.86, 0.5], [-1.08, 0.24]]);
    form(g, f, [[-0.7, 0.42], [-0.84, -0.18], [-0.46, -0.72], [0.18, -0.88], [0.72, -0.48], [0.86, 0.12], [0.58, 0.52]]);
    // Facetten: jede Fläche fängt das Licht anders
    const fl = (c, pts) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.fill(); };
    fl('rgba(255,250,225,.42)', [[-0.46, -0.72], [0.18, -0.88], [0.05, -0.5], [-0.42, -0.36]]); fl('rgba(255,250,225,.2)', [[-0.84, -0.18], [-0.46, -0.72], [-0.42, -0.36], [-0.5, 0.1]]);
    fl('rgba(20,14,60,.26)', [[0.72, -0.48], [0.86, 0.12], [0.5, 0.1], [0.42, -0.35]]); fl('rgba(20,14,60,.36)', [[0.86, 0.12], [0.58, 0.52], [-0.1, 0.44], [0.5, 0.1]]);
    g.strokeStyle = '#ff9a3a'; g.lineWidth = 0.07; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-0.52, -0.18); g.lineTo(-0.28, 0.02); g.lineTo(-0.4, 0.26); g.lineTo(-0.16, 0.4); g.stroke();
    g.strokeStyle = '#ffe49a'; g.lineWidth = 0.025; g.stroke();
    kugel(g, -0.3, -0.76, 0.3, 0.13, '#6cc04a', -0.3); kugel(g, 0.0, -0.87, 0.2, 0.09, '#8ad85a', -0.05);
    for (const x of [0.12, 0.52]) { FZ.ell(g, x, -0.2, 0.17, 0.13, '#2a1e3a'); FZ.ell(g, x, -0.2, 0.12, 0.09, '#ffb030'); FZ.ell(g, x + 0.03, -0.2, 0.05, 0.06, '#fff6c0'); }
    g.strokeStyle = '#3a3450'; g.lineWidth = 0.13; g.lineCap = 'round'; g.beginPath(); g.moveTo(-0.04, -0.42); g.lineTo(0.24, -0.32); g.moveTo(0.7, -0.4); g.lineTo(0.44, -0.32); g.stroke();
    g.lineWidth = 0.07; g.beginPath(); g.moveTo(0.14, 0.12); g.lineTo(0.3, 0.06); g.lineTo(0.42, 0.14); g.lineTo(0.56, 0.07); g.stroke();
    g.save(); g.translate(0.62, -0.08); g.rotate(-hieb * 1.5); form(g, hellFarbe2(f), [[0, -0.14], [0.36, -0.06], [0.5, 0.3], [0.34, 0.56], [0.08, 0.5], [0.06, 0.2]]); g.restore();
    g.restore();
  },
  fledermaus(g, p) {
    const fl = Math.sin(p * TAU), b = -fl * 0.1, f = '#a26be8';
    for (const s of [-1, 1]) {
      const sy = -0.12 - fl * 0.62, sx = s * 1.28;
      form(g, s < 0 ? '#7a48c0' : '#8a56d0', [[s * 0.1, -0.12 + b], [s * 0.55, sy - 0.42, sx, sy + b], [s * 1.12, sy * 0.4 + 0.24, s * 0.92, sy * 0.5 + 0.26 + b], [s * 0.76, sy * 0.35 + 0.18, s * 0.56, sy * 0.25 + 0.36 + b], [s * 0.42, 0.18, s * 0.18, 0.32 + b]]);
      g.strokeStyle = 'rgba(40,14,80,.5)'; g.lineWidth = 0.05; g.beginPath(); g.moveTo(s * 0.14, -0.1 + b); g.lineTo(s * 0.92, sy * 0.5 + 0.22 + b); g.moveTo(s * 0.14, -0.05 + b); g.lineTo(s * 0.56, sy * 0.25 + 0.32 + b); g.stroke();
    }
    for (const s of [-1, 1]) { form(g, f, [[s * 0.06, -0.3 + b], [s * 0.4, -0.86 + b], [s * 0.42, -0.2 + b]]); form(g, '#ff9ab4', [[s * 0.17, -0.36 + b], [s * 0.35, -0.7 + b], [s * 0.35, -0.3 + b]], 0.3); }
    kugel(g, 0, 0.02 + b, 0.44, 0.48, f); FZ.ell(g, 0.04, 0.26 + b, 0.24, 0.2, 'rgba(240,220,255,.5)');
    blick(g, -0.13, -0.08 + b, 0.15, { boese: true, iris: '#5a1a00' }); blick(g, 0.22, -0.08 + b, 0.15, { iris: '#5a1a00' });
    g.fillStyle = '#fff'; for (const x of [-0.04, 0.12]) { g.beginPath(); g.moveTo(x, 0.16 + b); g.lineTo(x + 0.05, 0.32 + b); g.lineTo(x + 0.1, 0.16 + b); g.fill(); }
  },
  greif(g, p) {
    const fl = Math.sin(p * TAU), b = -fl * 0.08, f = '#e8a840';
    const fluegel = (s, c1, c2) => {
      const ty = -(0.72 + fl * 0.62) * s;
      for (let i = 4; i >= 0; i--) { const q = i / 4; kugel(g, -0.35 - q * 0.62 * s, -0.22 + b + ty * (0.35 + q * 0.5), 0.52, 0.17, i % 2 ? c1 : c2, Math.atan2(ty, -0.9) + (1 - q) * 0.75 * Math.sign(fl + 1.2)); }
    };
    fluegel(0.85, '#b98a50', '#a37440');
    glied(g, f, 0.11, [-0.7, 0.14 + b], [-1.1, 0.24], [-1.3, -0.1 + fl * 0.1]); kugel(g, -1.32, -0.18 + fl * 0.1, 0.15, 0.12, '#8a5420');
    for (const x of [-0.45, 0.3]) glied(g, '#ffc22a', 0.13, [x, 0.32 + b], [x - 0.12, 0.56 + b], [x + 0.04, 0.68 + b]);
    kugel(g, -0.12, 0.08 + b, 0.72, 0.4, f); kugel(g, 0.38, -0.08 + b, 0.38, 0.4, '#f7ecd2');
    fluegel(1, '#f6e4bc', '#e8c888');
    kugel(g, 0.72, -0.4 + b, 0.37, 0.35, '#fffaf0'); form(g, '#fffaf0', [[0.42, -0.5 + b], [0.2, -0.78 + b], [0.62, -0.7 + b]]);
    form(g, '#ffb81a', [[0.94, -0.54 + b], [1.34, -0.5 + b, 1.26, -0.12 + b], [1.12, -0.26 + b, 0.92, -0.24 + b]]);
    blick(g, 0.82, -0.44 + b, 0.12, { boese: true, braue: '#8a5420' });
  },
  ork(g, p, hieb) {
    const w = p * TAU, b = -Math.abs(Math.sin(w)) * 0.07, f = '#6fce46';
    beinPaar(g, '#4d8a34', 0.3, [[-0.24, 0], [0.24, 0.5]], 0.42, 0.74, p, 0.2);
    for (const [x, ph] of [[-0.24, 0], [0.24, 0.5]]) kugel(g, x + Math.sin((p + ph) * TAU) * 0.2 + 0.05, 0.78 - Math.max(0, Math.cos((p + ph) * TAU)) * 0.1, 0.2, 0.1, '#5a3a22');
    g.save(); g.translate(0, b); g.rotate(Math.sin(w) * 0.04 - hieb * 0.12);
    glied(g, dunkelFarbe2(f), 0.26, [-0.5, -0.12], [-0.72, 0.16], [-0.6 + Math.sin(w) * 0.08, 0.4]);
    kugel(g, 0, 0.12, 0.62, 0.54, f);
    form(g, '#b8402e', [[-0.5, 0.34], [0.5, 0.34], [0.42, 0.66], [0.16, 0.58], [0, 0.72], [-0.18, 0.58], [-0.42, 0.66]]);
    form(g, '#7a4a24', [[-0.6, 0.22], [0.6, 0.22], [0.56, 0.4], [-0.56, 0.4]]); kugel(g, 0.06, 0.31, 0.13, 0.12, '#ffcf3a');
    kugel(g, -0.46, -0.24, 0.32, 0.24, '#b9c4dc', -0.3); for (const x of [-0.6, -0.4]) form(g, '#f4f0dc', [[x - 0.06, -0.42], [x, -0.66], [x + 0.08, -0.42]]);
    // Kopf mit Helm und Hauern
    kugel(g, -0.24, -0.5, 0.14, 0.12, f); kugel(g, 0.18, -0.46, 0.44, 0.38, f); kugel(g, 0.34, -0.26, 0.3, 0.2, hellFarbe2(f));
    form(g, '#aab6d0', [[-0.3, -0.5], [-0.32, -1.02, 0.16, -1.04], [0.64, -1.02, 0.64, -0.52], [0.18, -0.64, -0.3, -0.5]]); form(g, '#f4f0dc', [[-0.24, -0.74], [-0.56, -0.8, -0.56, -1.14], [-0.3, -1.0, -0.06, -0.92]]); form(g, '#f4f0dc', [[0.5, -0.82], [0.8, -0.86, 0.8, -1.14], [0.58, -1.04, 0.34, -0.96]]);
    blick(g, 0.2, -0.46, 0.11, { boese: true, iris: '#c01a10' }); blick(g, 0.48, -0.46, 0.1, { iris: '#c01a10' });
    g.fillStyle = '#3a2030'; g.fillRect(0.14, -0.23, 0.42, 0.06); g.fillStyle = '#fffbe8'; for (const x of [0.18, 0.46]) { g.beginPath(); g.moveTo(x, -0.18); g.lineTo(x + 0.05, -0.42); g.lineTo(x + 0.11, -0.18); g.fill(); }
    // Arm mit Axt: holt aus und schlägt zu
    g.save(); g.translate(0.52, -0.08); g.rotate(-0.1 - hieb * 1.0 + Math.sin(w) * 0.12);
    glied(g, '#8a5a2e', 0.12, [0.26, 0.5], [0.42, -0.72]);
    form(g, '#d6e0f4', [[0.4, -0.86], [0.86, -0.96, 0.94, -0.46], [0.66, -0.52, 0.4, -0.36]]); form(g, '#8f9cb8', [[0.4, -0.76], [0.16, -0.68], [0.18, -0.5], [0.4, -0.46]]);
    glied(g, f, 0.27, [-0.04, 0], [0.16, 0.24], [0.34, 0.08]); kugel(g, 0.34, 0.06, 0.15, 0.14, f);
    g.restore(); g.restore();
  },
  geist(g, p, hieb) {
    const w = p * TAU, b = Math.sin(w) * 0.1 - 0.1;
    g.beginPath(); g.moveTo(-0.7, 0.62 + b); g.bezierCurveTo(-0.78, -0.2 + b, -0.66, -0.94 + b, 0.04, -0.94 + b); g.bezierCurveTo(0.74, -0.94 + b, 0.8, -0.2 + b, 0.7, 0.62 + b);
    for (let i = 0; i < 4; i++) { const x0 = 0.7 - i * 0.35, tief = 0.8 + b + Math.sin(w + i * 1.57) * 0.1; g.quadraticCurveTo(x0 - 0.05, tief + 0.08, x0 - 0.175, tief - 0.14); g.quadraticCurveTo(x0 - 0.26, tief - 0.3, x0 - 0.35, (i < 3 ? 0.66 : 0.62) + b); }
    const gr = g.createRadialGradient(LICHT.x * 0.3, -0.6 + b, 0.05, 0, -0.1 + b, 1.15); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.45, '#dcd2ff'); gr.addColorStop(0.8, '#a796f0'); gr.addColorStop(1, '#6c58c8');
    g.fillStyle = gr; g.fill();
    for (const [x, d] of [[-0.62, -1], [0.72, 1]]) kugel(g, x + d * 0.14, 0.02 + b + Math.sin(w + d) * 0.08 - hieb * 0.35, 0.24, 0.14, '#cfc3ff', d * -0.5 - hieb * d * 0.5);
    for (const x of [-0.02, 0.42]) { FZ.ell(g, x, -0.38 + b, 0.15, 0.21, '#2c1a5a'); FZ.ell(g, x + 0.03, -0.34 + b, 0.07, 0.09, '#6fe8ff'); FZ.kreis(g, x - 0.04, -0.46 + b, 0.045, '#fff'); }
    FZ.ell(g, 0.22, 0.02 + b, 0.13, 0.12 + hieb * 0.1, '#3c2872'); FZ.ell(g, -0.2, -0.12 + b, 0.1, 0.06, 'rgba(255,140,200,.5)'); FZ.ell(g, 0.6, -0.12 + b, 0.08, 0.06, 'rgba(255,140,200,.5)');
  },
  troll(g, p, hieb) {
    const w = p * TAU, b = -Math.abs(Math.sin(w)) * 0.06, f = '#4fb0a8', haar = '#a44ad0';
    beinPaar(g, '#367f80', 0.38, [[-0.34, 0], [0.32, 0.5]], 0.44, 0.7, p, 0.18);
    for (const [x, ph] of [[-0.34, 0], [0.32, 0.5]]) kugel(g, x + 0.08 + Math.sin((p + ph) * TAU) * 0.18, 0.78 - Math.max(0, Math.cos((p + ph) * TAU)) * 0.1, 0.27, 0.12, f);
    g.save(); g.translate(0, b); g.rotate(Math.sin(w) * 0.05 - hieb * 0.1);
    // Keule: über der Schulter; beim Hieb schwingt sie nach vorn
    g.save(); g.translate(-0.46, -0.24); g.rotate(-0.85 + hieb * 2.1 + Math.sin(w) * 0.06);
    glied(g, '#8a5628', 0.2, [0, 0.4], [0, -0.62]); kugel(g, 0, -0.86, 0.3, 0.4, '#a86c34'); for (const [x, y] of [[-0.3, -0.86], [0.3, -0.96], [0.0, -1.24]]) kugel(g, x, y, 0.09, 0.09, '#dfe6f4');
    g.restore();
    kugel(g, 0, 0.06, 0.82, 0.68, f); FZ.ell(g, 0.16, 0.2, 0.48, 0.38, 'rgba(214,255,226,.32)');
    for (const [x, y, r] of [[-0.5, 0.0, 0.08], [-0.58, 0.22, 0.05], [0.58, 0.02, 0.06]]) kugel(g, x, y, r, r, '#37898a');
    form(g, '#9a6234', [[-0.76, 0.32], [0.76, 0.32], [0.66, 0.68], [0.36, 0.58], [0.1, 0.76], [-0.2, 0.58], [-0.5, 0.72]]); form(g, '#6a3e1e', [[-0.8, 0.26], [0.8, 0.26], [0.76, 0.42], [-0.76, 0.42]]); kugel(g, 0.04, 0.34, 0.13, 0.12, '#f0ead6');
    glied(g, f, 0.32, [-0.62, -0.2], [-0.82, 0.02 - hieb * 0.3], [-0.52 + hieb * 0.2, -0.12 - hieb * 0.3]);
    form(g, haar, [[-0.02, -0.72], [-0.2, -1.12], [0.12, -0.98], [0.2, -1.32], [0.4, -1.02], [0.62, -1.16], [0.6, -0.76]]);
    form(g, f, [[0.06, -0.6], [-0.36, -0.86], [-0.1, -0.42]]);
    kugel(g, 0.34, -0.56, 0.46, 0.38, f); kugel(g, 0.44, -0.3, 0.4, 0.22, hellFarbe2(f)); kugel(g, 0.66, -0.48, 0.16, 0.13, '#3f9a98');
    g.fillStyle = '#fffbe8'; for (const x of [0.22, 0.6]) { g.beginPath(); g.moveTo(x, -0.26); g.lineTo(x + 0.06, -0.52); g.lineTo(x + 0.14, -0.26); g.fill(); }
    g.strokeStyle = '#1f4a50'; g.lineWidth = 0.05; g.beginPath(); g.moveTo(0.14, -0.24); g.quadraticCurveTo(0.44, -0.12, 0.78, -0.26); g.stroke();
    blick(g, 0.28, -0.64, 0.12, { boese: true, iris: '#5a1a00', braue: '#7a2ea0' }); blick(g, 0.56, -0.65, 0.1, { iris: '#5a1a00' });
    glied(g, f, 0.34, [0.62, -0.1], [0.84 + Math.sin(w) * 0.06, 0.16], [0.72 + Math.sin(w) * 0.12, 0.44]); kugel(g, 0.72 + Math.sin(w) * 0.12, 0.46, 0.2, 0.18, f);
    g.restore();
  },
  drache(g, p, hieb) {
    const w = p * TAU, fl = Math.sin(w), b = -Math.abs(Math.sin(w)) * 0.05, f = '#ee4430', bauch = '#ffd26a', haut = '#ff8a3a';
    const fluegel = (s, c) => {
      const ty = -(1.16 + fl * 0.3) * s, tx = -0.95;
      form(g, c, [[-0.05, -0.24], [-0.3, ty - 0.12, tx, ty], [tx - 0.02, ty * 0.6, tx - 0.24, ty * 0.38], [-0.82, ty * 0.52, -0.76, ty * 0.12], [-0.52, ty * 0.38, -0.36, -0.06], [0.2, -0.1]]);
      for (const [x, y] of [[tx, ty], [tx - 0.24, ty * 0.38], [-0.76, ty * 0.12]]) glied(g, '#9c1f1c', 0.07, [-0.02, -0.24], [x * 0.5, (y - 0.4) * 0.5], [x, y]);
    };
    g.save(); g.translate(0, b);
    fluegel(0.86, '#c0522a');
    form(g, f, [[-0.5, -0.12], [-1.1, 0.02, -1.36, -0.36 + fl * 0.08], [-1.3, 0.42, -0.4, 0.5]]); form(g, bauch, [[-1.26, -0.26 + fl * 0.08], [-1.64, -0.4 + fl * 0.08], [-1.4, -0.68 + fl * 0.08], [-1.26, -0.5 + fl * 0.08]]);
    for (const [x, ph] of [[-0.42, 0.5], [0.34, 0]]) { const v = Math.sin((p + ph) * TAU) * 0.12; glied(g, '#b42c26', 0.3, [x, 0.34], [x + v, 0.66]); kugel(g, x + v + 0.08, 0.78 - b, 0.22, 0.1, '#b42c26'); }
    kugel(g, -0.06, 0.1, 0.74, 0.52, f); kugel(g, 0.16, 0.24, 0.5, 0.34, bauch);
    g.strokeStyle = 'rgba(170,90,20,.5)'; g.lineWidth = 0.035; for (let i = 0; i < 4; i++) { g.beginPath(); g.ellipse(0.2, 0.08 + i * 0.12, 0.4 - i * 0.05, 0.08, 0, 0.1, Math.PI - 0.1); g.stroke(); }
    for (const [x, ph] of [[-0.24, 0], [0.5, 0.5]]) { const v = Math.sin((p + ph) * TAU) * 0.12, h = Math.max(0, Math.cos((p + ph) * TAU)) * 0.08; glied(g, f, 0.32, [x, 0.36], [x + v, 0.66 - h]); kugel(g, x + v + 0.09, 0.8 - b - h, 0.25, 0.11, f); g.fillStyle = '#fff6da'; for (const z of [0.14, 0.24, 0.32]) FZ.ell(g, x + v + z, 0.84 - b - h, 0.04, 0.05, '#fff6da'); }
    for (let i = 0; i < 4; i++) form(g, bauch, [[-0.58 + i * 0.26, -0.3 - i * 0.05], [-0.52 + i * 0.26, -0.56 - i * 0.07], [-0.34 + i * 0.26, -0.34 - i * 0.05]]);
    // Hals und Kopf: beim Zubeißen schnellt er vor
    const kx = 0.92 + hieb * 0.2, ky = -0.62 + hieb * 0.22;
    form(g, f, [[0.26, -0.3], [0.5, -0.86, kx - 0.2, ky - 0.18], [kx, ky + 0.2], [0.76, -0.1, 0.58, 0.22]]);
    form(g, bauch, [[0.6, -0.08], [0.72, -0.34, kx - 0.04, ky + 0.12], [kx + 0.06, ky + 0.24], [0.82, 0, 0.6, 0.22]], 0.7);
    fluegel(1, haut);
    g.save(); g.translate(kx, ky); g.rotate(-hieb * 0.15);
    form(g, '#fff0c8', [[-0.14, -0.2], [-0.5, -0.36, -0.56, -0.66], [-0.24, -0.52, 0.04, -0.3]]); form(g, '#a8241e', [[0.1, 0.14], [0.62, 0.16], [0.52, 0.28 + hieb * 0.14], [0.14, 0.32 + hieb * 0.08]]);
    kugel(g, 0, 0, 0.36, 0.33, f); form(g, f, [[0, -0.26], [0.42, -0.22, 0.72, -0.02], [0.78, 0.12, 0.66, 0.18], [0, 0.24]]); kugel(g, 0.62, -0.02, 0.12, 0.1, f); FZ.kreis(g, 0.66, -0.03, 0.035, '#5a0e10');
    g.fillStyle = '#fffbe8'; for (const x of [0.26, 0.42, 0.58]) { g.beginPath(); g.moveTo(x, 0.16); g.lineTo(x + 0.04, 0.29); g.lineTo(x + 0.09, 0.16); g.fill(); }
    form(g, '#fff0c8', [[-0.02, -0.26], [-0.2, -0.56, -0.1, -0.8], [0.12, -0.56, 0.18, -0.26]]);
    blick(g, 0.16, -0.08, 0.13, { boese: true, iris: '#7a1000', braue: '#7a1414' });
    g.restore(); g.restore();
  },
};
function dunkelFarbe2(f) { return mischHex(f, '#1a1040', 0.3); }
function hellFarbe2(f) { return mischHex(f, '#fff6d8', 0.22); }
function mischHex(a, b, q) { return '#' + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - q) + parseInt(b.slice(i, i + 2), 16) * q).toString(16).padStart(2, '0')).join(''); }

// Größe auf dem Spielfeld (in Feldern) – nur fürs Bild, gerechnet wird mit GEGNER (data.js). Kleine Monster sind mit Absicht
// etwas größer als früher (Ratte 0,45 → 0,6), damit man sie im Getümmel erkennt.
const BILD_GROESSE = { ratte: 0.6, minischleim: 0.46, schleim: 0.7, wolf: 0.78, fuchs: 0.74, ork: 0.86, geist: 0.76, fledermaus: 0.72, felsling: 0.84, greif: 0.94, troll: 1.12, drache: 1.5 };
const gegnerGroesse = (art, chef) => (BILD_GROESSE[art] || 0.6) * (chef ? (art === 'troll' ? 1.9 : 2.1) : 1);
// Schritte je Feld bzw. Flügelschläge je Sekunde: Die Beine folgen dem Weg – gebremste Monster gehen sichtbar langsamer
const SCHRITT_WEG = { ratte: 1.5, wolf: 0.95, fuchs: 0.85, ork: 1.15, troll: 0.85, felsling: 1.0, drache: 0.75, schleim: 1.3, minischleim: 1.7 };
const SCHRITT_ZEIT = { fledermaus: 2.8, greif: 1.4, geist: 0.55 };
const LAUFBILDER = 12;

// Bild eines Monsters holen. p = Schrittphase, hieb = 0…1; grob gerastert, damit wenige Bilder reichen
function monsterFigur(g, art, s, p, links = false, hieb = 0) {
  const mal = MONSTER_BILD[art];
  if (!mal) return null;
  const i = ((Math.floor(p * LAUFBILDER) % LAUFBILDER) + LAUFBILDER) % LAUFBILDER, h = Math.round(Math.max(0, Math.min(1, hieb)) * 4) / 4, bei = h ? 0 : i;
  return figurBild(g, `m|${art}|${bei}|${h}`, s, (gg) => mal(gg, bei / LAUFBILDER, h), { spiegeln: links, kasten: art === 'drache' ? 1.95 : 1.7 });
}
// Einfacher Aufruf mit Uhrzeit (Monsterbuch, Kerker, Arena): läuft auf der Stelle
function malGegner(g, art, x, y, s, t, rechts = true, id = 0) {
  const b = monsterFigur(g, art, s, t * (SCHRITT_ZEIT[art] || (art === 'ratte' || art === 'fuchs' || art === 'wolf' ? 1.8 : 0.9)) + id * 0.37, !rechts);
  if (!b) return false;
  figurZeichnen(g, b, x, y, s);
  return true;
}
