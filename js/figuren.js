'use strict';
// --- 🎨 Gezeichnete Figuren für die Nacht (statt Emoji): Monster, Türme, Held, Torwache ----------------------
// Nutzerwunsch: „richtig hübsch“, selbst gezeichnet (kein Download). Alles mit Canvas-Formen, Verläufen und
// kleinen Bewegungen (Wippen, Flügel, Umhang). Nur Darstellung – nacht.js rechnet. Maße: s = Größe der Figur in Pixeln,
// (x, y) = Mitte der Figur; die Füße stehen bei etwa y + 0.4·s. Figuren schauen nach rechts (zur Burg).
// Licht, Kontur, Schatten und der Bildspeicher stehen in plastik.js (kugel, form, glied, figurBild …).

const FZ = {
  rad(g, x, y, r, stops) { const gr = g.createRadialGradient(x, y, 0, x, y, r); stops.forEach(([o, c]) => gr.addColorStop(o, c)); return gr; },
  lin(g, x0, y0, x1, y1, stops) { const gr = g.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, c]) => gr.addColorStop(o, c)); return gr; },
  ell(g, x, y, rx, ry, farbe, rot = 0) { g.fillStyle = farbe; g.beginPath(); g.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), rot, 0, Math.PI * 2); g.fill(); },
  kreis(g, x, y, r, farbe) { g.fillStyle = farbe; g.beginPath(); g.arc(x, y, Math.max(0, r), 0, Math.PI * 2); g.fill(); },
  auge(g, x, y, r, boese = false) {
    FZ.kreis(g, x, y, r, '#fff'); FZ.kreis(g, x + r * 0.25, y, r * 0.55, '#1a1020');
    if (boese) { g.strokeStyle = '#1a1020'; g.lineWidth = Math.max(1, r * 0.5); g.beginPath(); g.moveTo(x - r, y - r * 1.1); g.lineTo(x + r, y - r * 0.4); g.stroke(); }
  },
};

// 👾 Monster: js/plastik.js (MONSTER_BILD, malGegner)

// --- 👾 Monsterbuch: beim ersten Auftauchen eine Karte (Nacht steht), später über ☰ nachlesen ---
// Jedes Monster wird auch als Python-Klasse gezeigt (Nutzerwunsch: „als Code der Klasse“) – Vorbereitung auf OOP.
const MONSTER_TIPP = {
  ratte: 'Klein und schnell. Kommt in Scharen, verpufft aber schon beim ersten Treffer.',
  schleim: 'Langsam und zäh. Wenn er verpufft, teilt er sich in zwei Minischleime.',
  minischleim: 'Klein und flink – der Rest eines Schleims.',
  wolf: 'Schnell, aber schwach. Türme, die oft schießen (Pfeilturm), erwischen ihn gut – später bremst ihn der Eisturm.',
  ork: 'Trägt Rüstung: Pfeile machen 2 Schaden weniger. Kanonen, Katapulte und Zauber helfen.',
  geist: 'Pfeile gehen halb durch ihn hindurch. Zauber und Blitze wirken voll.',
  troll: 'Riesig und zäh, Eis wirkt nur halb. Spuckt unterwegs Minischleime aus, die zum Tor rennen.',
  drache: 'Boss! Feuer prallt ab, Rüstung 3. Spuckt Wölfe aus, die direkt zum Tor rennen. Je mehr Leben er verliert, desto müder und langsamer wird er – Türme am ganzen Weg lohnen sich.',
  fuchs: 'Sehr schnell und läuft weit verteilt – ein Erdbeben oder Meteor erwischt meist nur einen. Betäuben hält nur halb so lang. Türme nah am Tor und der 🌩️ Kettenblitz helfen.',
  felsling: 'Aus Stein: Katapult nur 40 %, Blitz nur 50 % Schaden. Pfeile, Kanone, Eis und deine Zauber wirken voll.',
  fledermaus: 'Fliegt geradewegs zur Burg, nicht über den Weg. Katapult, Erdbeben, brennender Boden und die Torwache erreichen sie nicht – außer sie liegt am Boden (jeder Eistreffer holt sie herunter, auch Blitz und Sturmturm). Pfeile, Kanone, Eis, Blitz und dein Held treffen sie immer.',
  greif: 'Großer Flieger mit Federpanzer (Pfeile 1 weniger). Wie die Fledermaus: Katapult und Torwache nur, wenn er am Boden liegt. Wichtig: Ein Turm, der ihn trifft (🏹 Pfeil, 💣 Kanone, 🌩️ Blitz), muss dabei sein, und dein ☄️ Meteor trifft ihn auch – ein 🧊 Eisturm holt ihn zu Boden, damit auch Katapult und Wache helfen. Nur Katapulte reichen nicht.',
};
const klassenName = (art) => art[0].toUpperCase() + art.slice(1);
function monsterCode(art) {
  const g = GEGNER[art], z = [`class ${klassenName(art)}(Monster):`, `    leben = ${g.hp}`, `    tempo = ${g.tempo}`, `    schaden = ${g.schaden}`];
  if (g.ruestung) z.push(`    ruestung = ${g.ruestung}`);
  if (Object.keys(g.res).length) z.push(`    widerstand = {${Object.entries(g.res).map(([k, v]) => `'${k}': ${v}`).join(', ')}}   # in Prozent`);
  if (g.boss) z.push('    boss = True');
  if (g.flink) z.push('    flink = True   # Betäuben hält nur halb');
  if (g.fliegt) z.push('    fliegt = True   # Katapult trifft nur, wenn es am Boden liegt');
  if (g.teilt) z.push('', '    def verpuffen(self):', `        self.teile_dich('${g.teilt}', 2)`);
  const b = BRUT[art];
  if (b) z.push('', `    def alle_${b.alle}_sekunden(self):`, `        self.spucke('${b.art}', ${b.n})`);
  return z.join('\n');
}
function monsterBild(c, art) {
  const g = c.getContext('2d');
  g.fillStyle = '#2a4a2e'; g.fillRect(0, 0, c.width, c.height);
  malGegner(g, art, c.width / 2, c.height * 0.55, Math.min(c.width, c.height) * (GEGNER[art].boss || art === 'troll' ? 0.6 : 0.5), performance.now() / 1000, true, 1);
}
function monsterKarte(art, weiter) {
  const g = GEGNER[art];
  P.gesehen.monster = true;   // steht danach im Heft (ERKL 'monster')
  karte(`<h2>👾 Neues Monster: ${g.name}</h2>
    <div class="monsterkarte"><canvas width="480" height="360" data-monster="${art}"></canvas>
      <div><p>${esc(MONSTER_TIPP[art] || g.tip)}</p>
        <p class="hinweis">❤️ ${g.hp} Leben · 🏃 Tempo ${g.tempo} · 💥 ${g.schaden} Schaden${g.ruestung ? ` · 🛡️ Rüstung ${g.ruestung}` : ''}</p></div></div>
    <details><summary>🐍 So steht es im Code</summary><pre class="mono">${esc(monsterCode(art))}</pre>
      <p class="hinweis">Eine <b>Klasse</b> ist ein Bauplan. Jedes ${esc(g.name)}-Monster in der Nacht ist ein <b>Objekt</b> nach diesem Bauplan – mit eigenen Leben, aber denselben Eigenschaften.</p></details>
    <p class="hinweis">Nachlesen: ☰ → 👾 Monsterbuch</p>`,
  [{ label: 'Weiter kämpfen!', fn: weiter }]);
  for (const c of document.querySelectorAll('[data-monster]')) monsterBild(c, c.dataset.monster);
}
function monsterBuch() {
  const gesehen = Object.keys(GEGNER).filter((a) => (P.monster || []).includes(a));
  karte(`<h2>👾 Monsterbuch</h2><p class="hinweis">${gesehen.length} von ${Object.keys(GEGNER).length} Monstern gesehen. Neue tauchen in späteren Nächten auf.</p>
    <div class="monsterbuch">${Object.keys(GEGNER).map((a) => gesehen.includes(a)
      ? `<div class="mbkarte"><canvas width="480" height="360" data-monster="${a}"></canvas><b>${GEGNER[a].name}</b><span class="hinweis">${esc(MONSTER_TIPP[a] || '')}</span>
          <details><summary>🐍 Code</summary><pre class="mono">${esc(monsterCode(a))}</pre></details></div>`
      : '<div class="mbkarte zu"><span class="sico">❔</span><b>???</b></div>').join('')}</div>`, [{ label: 'Schließen' }]);
  $('#overlay .sheet').classList.add('breit');
  for (const c of document.querySelectorAll('[data-monster]')) monsterBild(c, c.dataset.monster);
}

// --- 🗼 Türme: runder Steinturm in Schrägansicht (von vorn und etwas von oben, wie Mauer und Torturm), Licht von links;
// oben eine Plattform mit Zinnenkranz, darauf je Art ein Aufsatz. Stufe: Fahne ab 3, Wappen ab 4, Goldrand ab 5, Krone 6 ---
// Bausteine für jeden runden Turm (Baumeister-Türme, Torturm des Helden, Ecktürme):
// o = { x, unten, oben: Mitte der Boden- und der Deckfläche, r: Radius, fl: Höhe/Breite der Ellipsen, stein: Farbe }
function turmRumpf(g, o) {
  const { x, unten, oben, r, fl, stein } = o, ru = r * 1.06, reihen = o.reihen || 5;
  const wand = () => { g.beginPath(); g.moveTo(x - r, oben); g.lineTo(x - ru, unten); g.ellipse(x, unten, ru, ru * fl, 0, Math.PI, 0, true); g.lineTo(x + r, oben); g.closePath(); };
  g.fillStyle = FZ.lin(g, x - ru, 0, x + ru, 0, [[0, dunkelFarbe(stein, 0.18)], [0.1, hellFarbe(stein, 0.22)], [0.28, hellFarbe(stein, 0.5)], [0.55, stein], [0.82, dunkelFarbe(stein, 0.42)], [1, dunkelFarbe(stein, 0.6)]]);
  wand(); g.fill();
  g.save(); wand(); g.clip();
  const hoehe = (unten - oben) / reihen;
  for (let i = 0; i <= reihen; i++) {   // Steinlagen folgen der Rundung
    const y = oben + i * hoehe;
    g.strokeStyle = 'rgba(24,18,52,.38)'; g.lineWidth = Math.max(0.7, r * 0.035); g.beginPath(); g.ellipse(x, y, ru, ru * fl, 0, 0, Math.PI); g.stroke();
    g.strokeStyle = 'rgba(255,248,220,.2)'; g.beginPath(); g.ellipse(x, y + r * 0.04, ru, ru * fl, 0, Math.PI * 0.35, Math.PI); g.stroke();
    for (let j = 0; j < 7; j++) {
      const w = ((j + (i % 2 ? 0.5 : 0)) / 7) * Math.PI, sx = x + Math.cos(w) * ru, sy = y + Math.sin(w) * ru * fl;
      g.strokeStyle = 'rgba(24,18,52,.3)'; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx, sy + hoehe); g.stroke();
      if (rausch(i * 17 + j * 5 + 3) > 0.72) { g.fillStyle = rausch(i + j * 9) > 0.5 ? 'rgba(255,250,230,.14)' : 'rgba(20,14,50,.16)'; g.fillRect(sx - r * 0.3, sy, r * 0.3, hoehe); }
    }
  }
  g.restore();
}
// Plattform mit Kragen; danach hintere Zinnen – der Aufsatz steht dazwischen, turmZinnen(…, true) malt die vorderen davor
function turmPlattform(g, o) {
  const { x, oben, r, fl, stein } = o, R = r * 1.16, dick = r * 0.24;
  g.fillStyle = 'rgba(14,8,40,.4)'; g.beginPath(); g.ellipse(x, oben + dick * 1.5, r, r * fl, 0, 0, Math.PI); g.ellipse(x, oben + dick * 0.5, r, r * fl, 0, Math.PI, 0, true); g.fill();   // Schatten unter dem Kragen
  const v = FZ.lin(g, x - R, 0, x + R, 0, [[0, dunkelFarbe(stein, 0.1)], [0.2, hellFarbe(stein, 0.55)], [0.55, hellFarbe(stein, 0.08)], [1, dunkelFarbe(stein, 0.55)]]);
  g.fillStyle = v; g.beginPath(); g.ellipse(x, oben + dick, R, R * fl, 0, 0, Math.PI); g.lineTo(x - R, oben); g.ellipse(x, oben, R, R * fl, 0, Math.PI, 0, true); g.closePath(); g.fill();
  g.fillStyle = hellFarbe(stein, 0.35); g.beginPath(); g.ellipse(x, oben, R, R * fl, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = o.boden || FZ.lin(g, x - r, 0, x + r, 0, [[0, dunkelFarbe(stein, 0.5)], [1, dunkelFarbe(stein, 0.25)]]); g.beginPath(); g.ellipse(x, oben, r * 0.9, r * 0.9 * fl, 0, 0, Math.PI * 2); g.fill();
  if (o.gold) { g.strokeStyle = '#ffcf3a'; g.lineWidth = r * 0.09; g.beginPath(); g.ellipse(x, oben + dick * 0.6, R, R * fl, 0, 0.02, Math.PI - 0.02); g.stroke(); g.strokeStyle = 'rgba(255,250,210,.8)'; g.lineWidth = r * 0.03; g.beginPath(); g.ellipse(x, oben + dick * 0.5, R, R * fl, 0, Math.PI * 0.6, Math.PI * 0.95); g.stroke(); }
}
function turmZinnen(g, o, vorn) {
  const { x, oben, r, fl, stein } = o, n = o.zinnen || 10, R = r * 1.04, b = r * (o.zinneB || 0.27), h = r * (o.zinneH || 0.34);
  for (let i = 0; i < n; i++) {
    const w = ((i + 0.5) / n) * Math.PI * 2, unten = Math.sin(w) > 0;
    if (unten !== vorn || (o.luecke && o.luecke(w))) continue;
    const zx = x + Math.cos(w) * R, zy = oben + Math.sin(w) * R * fl, zb = b * (0.62 + 0.38 * Math.abs(Math.sin(w))), q = (Math.cos(w) + 1) / 2;
    g.fillStyle = q < 0.5 ? hellFarbe(stein, 0.5 - q * 0.7) : dunkelFarbe(stein, (q - 0.5) * 0.9); g.fillRect(zx - zb / 2, zy - h, zb, h + r * 0.05);   // Vorderseite
    g.fillStyle = 'rgba(20,12,50,.32)'; g.fillRect(zx + zb * 0.24, zy - h, zb * 0.26, h + r * 0.05);                                             // Schattenkante
    g.fillStyle = hellFarbe(stein, 0.72 - q * 0.3); g.fillRect(zx - zb / 2, zy - h - b * 0.24, zb, b * 0.26);                                     // Oberseite
  }
}
function turmFenster(g, x, y, b, licht = 1) {   // b = halbe Breite
  const bogen = (r, u) => { g.beginPath(); g.moveTo(x - r, y + u); g.lineTo(x - r, y - b * 0.5); g.arc(x, y - b * 0.5, r, Math.PI, 0); g.lineTo(x + r, y + u); g.closePath(); };
  g.fillStyle = '#2a1c34'; bogen(b * 1.35, b * 1.7); g.fill();
  g.fillStyle = FZ.lin(g, 0, y - b * 1.5, 0, y + b * 1.5, [[0, `rgba(255,190,80,${licht})`], [0.6, `rgba(255,232,150,${licht})`], [1, `rgba(255,170,70,${licht})`]]); bogen(b, b * 1.4); g.fill();
  g.fillStyle = '#4a2a20'; g.fillRect(x - b * 0.1, y - b * 1.5, b * 0.2, b * 2.9); g.fillRect(x - b, y - b * 0.1, b * 2, b * 0.2);
}
const TURM_STEIN = { eis: '#7fb6dc', blitz: '#8a72d0', gift: '#7f9a72', wind: '#93b3a6' };
function malTurm(g, art, stufe, x, y, a, t, schuss = false, wahl = []) {
  const wahlB = wahl.at(-1) === 'b', fahne = wahlB ? '#3ad6cc' : '#ffc02e', stein = TURM_STEIN[art] || '#8f98b4';
  const o = { x: 0, unten: 0.72, oben: -0.62, r: 0.82, fl: 0.3, stein, gold: stufe >= 5, zinnen: 10, reihen: 5 };
  const s = a * 2;   // Bildspeicher (plastik.js) rechnet in halben Größen: 1 Einheit = a
  // Schlagschatten nach rechts unten
  g.fillStyle = FZ.lin(g, x, 0, x + a * 2.6, 0, [[0, 'rgba(6,6,24,.42)'], [1, 'rgba(6,6,24,0)']]);
  g.beginPath(); g.moveTo(x - a * 0.6, y + a * 0.95); g.lineTo(x + a * 0.7, y + a * 0.5); g.lineTo(x + a * 2.4, y + a * 1.0); g.lineTo(x + a * 1.9, y + a * 1.5); g.lineTo(x + a * 0.1, y + a * 1.0); g.fill();
  const rumpf = figurBild(g, `t|${stein}|${stufe >= 4 ? fahne : ''}|${stufe >= 5}|${stufe >= 6}`, s, (h) => {
    form(h, dunkelFarbe2(stein), [[-1.0, 0.7], [1.0, 0.7], [1.04, 0.84], [0, 1.2, -1.04, 0.84]]);   // Fundament
    turmRumpf(h, o);
    for (const [mx, my, mr] of [[-0.62, 0.86, 0.24], [-0.36, 0.97, 0.16], [0.6, 0.88, 0.15]]) kugel(h, mx, my, mr, mr * 0.42, '#6cb04a');   // Moos am Fuß
    turmFenster(h, 0, 0.2, 0.15);
    if (stufe >= 4) { form(h, fahne, [[-0.66, -0.12], [-0.3, -0.05], [-0.31, 0.22], [-0.36, 0.38, -0.48, 0.42], [-0.62, 0.34, -0.66, 0.14]]); h.strokeStyle = '#4a2a10'; h.lineWidth = 0.05; h.stroke(); kugel(h, -0.48, 0.12, 0.07, 0.07, '#fff3c0'); }
    turmPlattform(h, o); turmZinnen(h, o, false);
    if (stufe >= 6) { form(h, '#ffd03a', [[-0.34, 0.78], [-0.38, 0.48], [-0.18, 0.62], [0, 0.4], [0.18, 0.62], [0.38, 0.48], [0.34, 0.78]]); for (const cx of [-0.2, 0, 0.2]) kugel(h, cx, 0.7, 0.05, 0.05, '#ff5a6a'); }
  }, { kasten: 1.5 });
  if (stufe >= 6) { const gl = 0.5 + 0.3 * Math.sin(t * 3 + x); g.fillStyle = FZ.rad(g, x, y - a * 0.5, a * 2.1, [[0, `rgba(255,220,120,${gl * 0.5})`], [1, 'rgba(255,220,120,0)']]); g.beginPath(); g.arc(x, y - a * 0.5, a * 2.1, 0, Math.PI * 2); g.fill(); }
  figurZeichnen(g, rumpf, x, y, s);
  // Fenster flackert leicht nach
  g.fillStyle = FZ.rad(g, x, y + a * 0.2, a * 0.5, [[0, `rgba(255,200,100,${0.22 + 0.1 * Math.sin(t * 7 + x * 0.3)})`], [1, 'rgba(255,170,60,0)']]); g.beginPath(); g.arc(x, y + a * 0.2, a * 0.5, 0, Math.PI * 2); g.fill();
  // Fahne hinten rechts auf dem Zinnenkranz (Farbe = letzte Wahl: A gold, B türkis)
  if (stufe >= 3) {
    const fx = x + a * 0.8, fy = y - a * 0.72, w1 = Math.sin(t * 4 + x) * a * 0.1, w2 = Math.sin(t * 4 + x - 1) * a * 0.12;
    g.strokeStyle = '#2a1a14'; g.lineWidth = Math.max(2, a * 0.1); g.lineCap = 'round'; g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx, fy - a * 1.25); g.stroke();
    g.fillStyle = FZ.lin(g, fx, 0, fx + a * 0.7, 0, [[0, dunkelFarbe(fahne, 0.3)], [0.35, hellFarbe(fahne, 0.4)], [0.7, fahne], [1, dunkelFarbe(fahne, 0.25)]]); g.strokeStyle = '#2a1a14'; g.lineWidth = Math.max(1, a * 0.045);
    g.beginPath(); g.moveTo(fx, fy - a * 1.22); g.bezierCurveTo(fx + a * 0.22, fy - a * 1.3 + w1, fx + a * 0.44, fy - a * 1.05 + w2, fx + a * 0.7, fy - a * 1.0 + w2); g.lineTo(fx + a * 0.5, fy - a * 0.88 + w2); g.lineTo(fx + a * 0.66, fy - a * 0.68 + w2);
    g.bezierCurveTo(fx + a * 0.4, fy - a * 0.72 + w2, fx + a * 0.2, fy - a * 0.9 + w1, fx, fy - a * 0.76); g.closePath(); g.fill(); g.stroke();
    FZ.kreis(g, fx, fy - a * 1.28, a * 0.08, '#ffe9a0');
  }
  malAufsatz(g, art, x, y - a * 0.62, a, t, schuss);
  figurZeichnen(g, figurBild(g, `tz|${stein}`, s, (h) => turmZinnen(h, o, true), { kasten: 1.5 }), x, y, s);
}
// Aufsatz auf der Plattform: (x, oy) = Mitte der Plattform. Bewegliche Teile als wenige gespeicherte Bilder, Leuchten live
function malAufsatz(g, art, x, oy, a, t, schuss) {
  const s = a * 2, bild = (key, mal, kasten = 1.5) => figurZeichnen(g, figurBild(g, `w|${art}|${key}`, s, mal, { kasten }), x + (schuss ? a * 0.1 : 0), oy, s);
  const takt = (hz, n = 12) => Math.floor((((t * hz + x * 0.01) % 1) + 1) % 1 * n) / n;
  const schein = (yy, r, stops) => { g.fillStyle = FZ.rad(g, x, yy, r, stops); g.beginPath(); g.arc(x, yy, r, 0, Math.PI * 2); g.fill(); };
  switch (art) {
    case 'pfeil': bild(schuss ? 1 : 0, (h) => {   // Balliste auf Drehgestell, zielt nach links zu den Gegnern
      glied(h, '#7a4a24', 0.14, [-0.34, 0.12], [0, -0.3], [0.34, 0.12]); glied(h, '#7a4a24', 0.16, [0, 0.16], [0, -0.3]);
      h.save(); h.translate(0, -0.42); h.rotate(0.2);
      glied(h, '#a86a34', 0.2, [-0.62, 0], [0.62, 0]);
      const sx = schuss ? -0.4 : 0.34;
      h.strokeStyle = '#fff6da'; h.lineWidth = 0.05; h.beginPath(); h.moveTo(-0.28, -0.62); h.lineTo(sx, -0.02); h.lineTo(-0.28, 0.5); h.stroke();
      glied(h, '#d08a3c', 0.13, [-0.24, -0.66], [-0.46, -0.4], [-0.54, -0.04], [-0.46, 0.3], [-0.24, 0.54]);
      if (!schuss) { glied(h, '#f0e2bc', 0.07, [0.34, -0.03], [-0.86, -0.03]); form(h, '#dfe8fa', [[-0.82, -0.15], [-1.12, -0.03], [-0.82, 0.09]]); form(h, '#ff5a4a', [[0.4, -0.13], [0.18, -0.03], [0.4, 0.07]]); }
      h.restore();
    }); break;
    case 'katapult': bild(schuss ? 1 : 0, (h) => {   // Holzgestell mit Wurfarm; beim Schuss schnellt der Arm nach vorn
      glied(h, '#8a5628', 0.16, [-0.6, 0.12], [0.6, 0.12]); glied(h, '#8a5628', 0.15, [-0.4, 0.1], [0.02, -0.56], [0.42, 0.1]);
      h.save(); h.translate(0.02, -0.5); h.rotate(schuss ? -0.75 : 0.95);
      glied(h, '#b87a3e', 0.16, [0, 0.36], [0, -0.86]); kugel(h, 0, 0.4, 0.2, 0.18, '#6b7088');
      form(h, '#6a3e1e', [[-0.26, -0.98], [0.26, -0.98], [0.16, -0.72, 0, -0.72], [-0.16, -0.72, -0.26, -0.98]]); if (!schuss) kugel(h, 0, -1.02, 0.2, 0.19, '#a9a6b4');
      h.restore(); kugel(h, 0.02, -0.5, 0.1, 0.1, '#ffcf6a');
    }); break;
    case 'kanone': bild(schuss ? 1 : 0, (h) => {   // Eisenrohr auf Lafette
      form(h, '#8a5628', [[-0.42, 0.2], [-0.34, -0.2], [0.44, -0.12], [0.6, 0.2]]);
      h.save(); h.translate(0.06, -0.34); h.rotate(0.26);
      kugel(h, 0.52, 0, 0.13, 0.13, '#5a6080'); form(h, '#5d6484', [[0.46, -0.27], [0.5, 0, 0.46, 0.27], [-0.72, 0.2], [-0.72, -0.2]]); form(h, '#ffb52e', [[0.16, -0.27], [0.28, -0.27], [0.28, 0.27], [0.16, 0.27]]);
      form(h, '#474d6c', [[-0.68, -0.28], [-0.9, -0.28], [-0.9, 0.28], [-0.68, 0.28]]); FZ.ell(h, -0.9, 0, 0.08, 0.2, '#100a20'); FZ.ell(h, -0.1, -0.13, 0.42, 0.05, 'rgba(255,255,255,.55)');
      h.restore();
      kugel(h, 0.08, 0.12, 0.26, 0.26, '#6a3e1e'); kugel(h, 0.08, 0.12, 0.09, 0.09, '#ffcf6a'); h.strokeStyle = '#3a200e'; h.lineWidth = 0.05; for (let i = 0; i < 3; i++) { h.beginPath(); h.moveTo(0.08 + Math.cos(i * 1.05) * 0.2, 0.12 + Math.sin(i * 1.05) * 0.2); h.lineTo(0.08 - Math.cos(i * 1.05) * 0.2, 0.12 - Math.sin(i * 1.05) * 0.2); h.stroke(); }
    });
      if (schuss) { g.fillStyle = FZ.rad(g, x - a * 0.95, oy - a * 0.62, a * 0.7, [[0, '#fffbe0'], [0.4, '#ffb040'], [1, 'rgba(255,90,20,0)']]); g.beginPath(); g.arc(x - a * 0.95, oy - a * 0.62, a * 0.7, 0, Math.PI * 2); g.fill(); }
      break;
    case 'eis': {   // schwebender Eiskristall, dreht sich und leuchtet
      schein(oy - a * 0.6, a * 1.2, [[0, 'rgba(170,236,255,.6)'], [1, 'rgba(170,236,255,0)']]);
      const p = takt(0.35);
      bild(p, (h) => {
        const sw = Math.sin(p * Math.PI * 2) * 0.08 - 0.62, q = ((p * 4) % 1) * 0.8 - 0.4;   // Kante wandert: wirkt gedreht
        const fl = (c, pts) => { h.fillStyle = c; h.beginPath(); pts.forEach(([X, Y], i) => h[i ? 'lineTo' : 'moveTo'](X, Y + sw)); h.fill(); };
        fl('#bff2ff', [[0, -0.74], [q, -0.06], [-0.42, -0.1]]); fl('#5cbcf0', [[0, -0.74], [0.42, -0.1], [q, -0.06]]); fl('#7fdcff', [[-0.42, -0.1], [q, -0.06], [0, 0.52]]); fl('#2f86d0', [[q, -0.06], [0.42, -0.1], [0, 0.52]]);
        fl('rgba(255,255,255,.9)', [[-0.05, -0.54], [q * 0.6 - 0.05, -0.16], [-0.26, -0.14]]);
        for (const [X, Y, r] of [[-0.42, 0.12, 0.12], [0.4, 0.1, 0.14], [0.02, 0.16, 0.1]]) { h.fillStyle = X < 0 ? '#d4f6ff' : '#7fd0f8'; h.beginPath(); h.moveTo(X - r * 0.6, Y); h.lineTo(X, Y - r * 2.6); h.lineTo(X + r * 0.6, Y); h.fill(); }
      });
      break;
    }
    case 'gift': {   // 🧪 brodelnder Giftkessel mit aufsteigenden Blasen
      schein(oy - a * 0.5, a * 1.05, [[0, 'rgba(150,255,90,.42)'], [1, 'rgba(150,255,90,0)']]);
      bild(0, (h) => {
        for (const X of [-0.32, 0.32]) glied(h, '#3a3450', 0.12, [X, -0.02], [X * 1.2, 0.18]);
        kugel(h, 0, -0.26, 0.56, 0.42, '#5a5478'); kugel(h, 0, -0.52, 0.56, 0.17, '#746e96'); FZ.ell(h, 0, -0.53, 0.46, 0.12, '#1c3a10'); kugel(h, 0, -0.51, 0.43, 0.1, '#8cf03a');
      });
      for (let i = 0; i < 4; i++) { const p = (t * 0.7 + i / 4) % 1, r = a * (0.13 - p * 0.05), bx = x + Math.sin(t * 2.4 + i * 2) * a * 0.24, by = oy - a * (0.52 + p * 0.85); FZ.kreis(g, bx, by, r, `rgba(150,240,70,${0.9 - p * 0.85})`); FZ.kreis(g, bx - r * 0.3, by - r * 0.3, r * 0.3, `rgba(255,255,230,${0.9 - p * 0.9})`); }
      break;
    }
    case 'blitz': {   // Kupferspule mit Kugel und knisternden Bögen
      bild(0, (h) => {
        kugel(h, 0, 0.08, 0.42, 0.16, '#6a4aa8'); glied(h, '#8a5a34', 0.2, [0, 0.04], [0, -0.7]);
        for (let i = 0; i < 4; i++) { kugel(h, 0, -0.06 - i * 0.17, 0.32 - i * 0.025, 0.095, '#ff9a4a'); }
        kugel(h, 0, -0.96, 0.27, 0.27, '#cfc0ff');
      });
      const gl = 0.6 + 0.4 * Math.sin(t * 12 + x);
      schein(oy - a * 0.96, a * 0.85, [[0, `rgba(255,255,255,${gl * 0.8})`], [0.35, `rgba(180,150,255,${gl * 0.6})`], [1, 'rgba(140,100,255,0)']]);
      g.strokeStyle = 'rgba(244,238,255,.95)'; g.lineWidth = Math.max(1.2, a * 0.05); g.lineJoin = 'round';
      for (let i = 0; i < (schuss ? 4 : 2); i++) { const w = Math.floor(t * 14) * 1.7 + i * 2.6 + x; g.beginPath(); g.moveTo(x + Math.cos(w) * a * 0.24, oy - a * 0.96 + Math.sin(w) * a * 0.24); g.lineTo(x + Math.cos(w + 0.4) * a * 0.46, oy - a * 0.96 + Math.sin(w + 0.4) * a * 0.42); g.lineTo(x + Math.cos(w - 0.1) * a * 0.74, oy - a * 0.96 + Math.sin(w - 0.1) * a * 0.66); g.stroke(); }
      break;
    }
    case 'wind': {   // 🌪️ Mast mit vier Windflügeln (beim Pusten schneller), dazu Windstriche
      const p = takt(schuss ? 1.6 : 0.45, 24) % 0.25;   // vier gleiche Flügel: eine Viertelumdrehung genügt
      bild(p, (h) => {
        glied(h, '#8a5e34', 0.2, [0, 0.12], [0, -0.8]);
        h.save(); h.translate(0, -0.8); h.rotate(-p * Math.PI * 2);
        for (let i = 0; i < 4; i++) { h.rotate(Math.PI / 2); form(h, i % 2 ? '#f4fff6' : '#8fe0b8', [[0.06, -0.04], [0.3, -0.26, 0.86, -0.2], [0.82, 0.06], [0.3, 0.08, 0.06, 0.04]]); glied(h, '#8a5e34', 0.06, [0, 0], [0.84, 0.02]); }
        h.restore(); kugel(h, 0, -0.8, 0.14, 0.14, '#ffcf3a');
      }, 1.8);
      g.strokeStyle = 'rgba(230, 255, 240, .7)'; g.lineWidth = Math.max(1.2, a * 0.05); g.lineCap = 'round';
      for (let i = 0; i < 3; i++) { const q = (t * 1.2 + i / 3) % 1, wy = oy - a * (0.2 + i * 0.4); g.globalAlpha *= 1; g.beginPath(); g.moveTo(x - a * (0.7 + q), wy); g.quadraticCurveTo(x - a * (1.0 + q), wy - a * 0.15, x - a * (1.3 + q), wy); g.stroke(); }
      break;
    }
    default: break;
  }
}

// --- 🧙 Held: Zauberer mit Hut, Bart, wehendem Umhang und Stab; beim Zaubern hebt er den Stab, der Kristall strahlt ---
const HELD_BILDER = 12;
function heldFigur(g, s, p, zaubert) {
  const frau = PROFIL.figur === 'w', i = Math.floor((((p % 1) + 1) % 1) * HELD_BILDER);
  return figurBild(g, `h|${frau ? 'w' : 'm'}|${i}|${zaubert ? 1 : 0}`, s, (h) => {
    const w = i / HELD_BILDER * Math.PI * 2, weh = Math.sin(w) * 0.08, b = Math.sin(w) * 0.02, hub = zaubert ? -0.34 : 0;
    const robe = frau ? '#a24ae0' : '#4656f0', dunkel = frau ? '#6a22a4' : '#2a34b4';
    // Umhang (hinten, weht) mit rotem Futter
    form(h, '#d02a5a', [[-0.2, -0.5], [0.95 - weh, 0.1, 0.86 - weh * 1.6, 0.98], [-0.1, 0.92]]); form(h, dunkelFarbe2(dunkel), [[-0.2, -0.5], [0.82 - weh, 0.1, 0.74 - weh * 1.5, 0.95], [-0.1, 0.9]]);
    if (frau) { kugel(h, 0.12, -0.3 + b, 0.46, 0.56, '#f4b83e'); }
    // Robe: weit fallend, mit Falten
    form(h, robe, [[-0.26, -0.46 + b], [-0.62, 0.1, -0.66, 0.92], [0, 1.08, 0.62, 0.92], [0.6, 0.1, 0.28, -0.46 + b]]);
    h.strokeStyle = 'rgba(16,8,60,.35)'; h.lineWidth = 0.05; h.lineCap = 'round'; for (const [x0, x1] of [[-0.12, -0.3], [0.1, 0.12], [0.24, 0.42]]) { h.beginPath(); h.moveTo(x0, 0.32); h.quadraticCurveTo((x0 + x1) / 2 + weh * 0.4, 0.6, x1 + weh * 0.5, 0.92); h.stroke(); }
    h.strokeStyle = '#ffd03a'; h.lineWidth = 0.09; h.beginPath(); h.moveTo(-0.63, 0.9); h.quadraticCurveTo(0, 1.05, 0.6, 0.9); h.stroke();
    form(h, '#ffc52e', [[-0.46, 0.16], [0.46, 0.16], [0.49, 0.29], [-0.49, 0.29]]); kugel(h, -0.04, 0.22, 0.1, 0.1, '#ff6a5a');
    for (const [sx, sy, r] of [[-0.36, 0.55, 0.08], [0.16, 0.66, 0.07], [-0.12, 0.8, 0.05], [0.4, 0.5, 0.05]]) stern(h, sx, sy, r, '#ffe88a');
    glied(h, dunkel, 0.24, [0.3, -0.3 + b], [0.5, 0.0], [0.3, 0.16]); kugel(h, 0.26, 0.16, 0.11, 0.1, '#f6cba4');
    // Stab (links, Richtung Feld) mit Arm
    glied(h, '#8a5a2e', 0.12, [-0.7, 0.95 + hub * 0.4], [-0.86, -0.84 + hub]);
    h.strokeStyle = '#c08a4a'; h.lineWidth = 0.09; h.beginPath(); h.arc(-0.88, -1.02 + hub, 0.2, Math.PI * 0.2, Math.PI * 1.15); h.stroke();
    h.fillStyle = '#f4e8ff'; h.beginPath(); h.moveTo(-0.88, -1.3 + hub); h.lineTo(-0.74, -1.04 + hub); h.lineTo(-0.88, -0.8 + hub); h.lineTo(-1.02, -1.04 + hub); h.fill(); h.fillStyle = '#a36aff'; h.beginPath(); h.moveTo(-0.88, -1.3 + hub); h.lineTo(-0.74, -1.04 + hub); h.lineTo(-0.88, -0.8 + hub); h.fill();
    glied(h, robe, 0.27, [-0.24, -0.3 + b], [-0.52, -0.08 + hub * 0.6], [-0.7, -0.14 + hub]); kugel(h, -0.77, -0.16 + hub, 0.13, 0.12, '#f6cba4');
    // Kopf, Bart oder Haare
    kugel(h, -0.03, -0.6 + b, 0.31, 0.29, '#f8d0aa');
    if (frau) { form(h, '#f4b83e', [[-0.3, -0.72 + b], [0.3, -0.76 + b], [0.34, -0.5 + b], [0.1, -0.68 + b, -0.28, -0.56 + b]]); FZ.ell(h, -0.2, -0.47 + b, 0.06, 0.04, '#ff9a90'); h.strokeStyle = '#a0403a'; h.lineWidth = 0.035; h.beginPath(); h.arc(-0.1, -0.46 + b, 0.07, 0.3, 2.4); h.stroke(); }
    else { form(h, '#fbfaff', [[-0.33, -0.56 + b], [-0.4, -0.1, -0.12 + weh * 0.6, 0.14 + b], [0.24, -0.1, 0.27, -0.56 + b], [0, -0.42 + b, -0.33, -0.56 + b]]); kugel(h, -0.1, -0.5 + b, 0.18, 0.07, '#ffffff'); }
    kugel(h, -0.2, -0.56 + b, 0.075, 0.065, '#ffb898');
    for (const x of [-0.17, 0.05]) { FZ.ell(h, x, -0.65 + b, 0.05, 0.065, '#1a1020'); FZ.kreis(h, x - 0.015, -0.67 + b, 0.018, '#fff'); }
    // Hut mit umgeknickter Spitze
    form(h, robe, [[-0.4, -0.76 + b], [-0.2, -1.05, -0.02, -1.42 + b], [0.12, -1.62, 0.42 + weh, -1.5 + b], [0.24, -1.4, 0.26, -1.2 + b], [0.28, -0.95, 0.4, -0.76 + b]]);
    kugel(h, 0, -0.76 + b, 0.58, 0.13, dunkel, 0.04); form(h, '#ffc52e', [[-0.36, -0.88 + b], [0, -0.78 + b, 0.35, -0.88 + b], [0.37, -0.79 + b], [0, -0.68 + b, -0.39, -0.79 + b]]);
    stern(h, 0.04, -1.08 + b, 0.1, '#ffe88a'); kugel(h, 0.42 + weh, -1.5 + b, 0.07, 0.07, '#ffd03a');
  }, { kasten: 1.75 });
}
function stern(g, x, y, r, farbe) { g.fillStyle = farbe; g.beginPath(); for (let i = 0; i < 10; i++) { const w = (i / 10) * Math.PI * 2 - Math.PI / 2, rr = r * (i % 2 ? 0.45 : 1); g.lineTo(x + Math.cos(w) * rr, y + Math.sin(w) * rr); } g.fill(); }
function malHeld(g, x, y, s, t, zaubert = false, klon = false) {
  const k = s * 0.5, hub = zaubert ? -0.34 : 0, ox = x - k * 0.88, oy = y + k * (-1.04 + hub);
  g.save();
  if (klon) { g.globalAlpha = 0.55; g.filter = 'hue-rotate(60deg)'; }
  g.fillStyle = FZ.rad(g, x, y, k * 2.2, [[0, zaubert ? 'rgba(255,220,140,.45)' : 'rgba(160,130,255,.3)'], [1, 'rgba(160,130,255,0)']]); g.beginPath(); g.arc(x, y, k * 2.2, 0, Math.PI * 2); g.fill();
  FZ.ell(g, x + k * 0.1, y + k * 0.95, k * 0.8, k * 0.2, 'rgba(6,4,24,.45)');
  figurZeichnen(g, heldFigur(g, s, t / 2.1, zaubert), x, y, s);
  const gl = zaubert ? 1 : 0.65 + 0.2 * Math.sin(t * 5), R = k * (zaubert ? 1.1 : 0.62);
  g.fillStyle = FZ.rad(g, ox, oy, R, [[0, `rgba(255,255,255,${gl * 0.85})`], [0.3, `rgba(200,160,255,${gl * 0.6})`], [1, 'rgba(140,90,255,0)']]); g.beginPath(); g.arc(ox, oy, R, 0, Math.PI * 2); g.fill();
  // drei Funkelsterne kreisen um den Hut (nicht beim Schattenklon)
  if (!klon) for (let i = 0; i < 3; i++) {
    const w = t * 1.6 + i * 2.094, z = 0.5 + 0.5 * Math.sin(t * 6 + i * 2);
    stern(g, x + Math.cos(w) * k * 0.8, y - k * 1.05 + Math.sin(w) * k * 0.22, k * 0.11 * (0.6 + z * 0.5), `rgba(255,240,180,${0.4 + 0.6 * z})`);
  }
  g.restore();
}

// --- 🏰 Torturm des Helden mitten auf der Mauer, in derselben Schrägansicht wie die Türme: unten links das Tor zum Weg,
// oben auf der Plattform steht der Held. (x, y) = Stelle, an der der Weg ankommt; HELD_OBEN = so viele Felder höher steht der Held.
const HELD_OBEN = 1.32;   // nur fürs Bild: Reichweite und Treffer rechnen weiter mit HELD (nacht.js)
const torturmMasse = (x, y, k) => ({ x, unten: y + k * 0.38, oben: y - k * 0.82, r: k * 1.12, fl: 0.34, stein: '#9aa2c2', zinnen: 14, zinneB: 0.24, zinneH: 0.26, reihen: 6, gold: true,
  boden: undefined });
function malHeldenturm(g, x, y, k) {
  const o = torturmMasse(x, y, k), r = o.r;
  // Schlagschatten auf die Mauer
  g.fillStyle = FZ.lin(g, x, 0, x + k * 2.4, 0, [[0, 'rgba(6,6,30,.5)'], [1, 'rgba(6,6,30,.12)']]); g.beginPath(); g.moveTo(x, y + k * 0.75); g.lineTo(x + r, y); g.lineTo(x + k * 3, y + k * 0.7); g.lineTo(x + k * 3, y + k * 1.5); g.closePath(); g.fill();
  FZ.ell(g, x + k * 0.06, o.unten + k * 0.08, r * 1.16, r * 0.46, 'rgba(6,6,30,.4)');
  turmRumpf(g, o);
  // Tor: Rundbogen links vorn, dort kommt der Weg an; die Rundung verkürzt ihn seitlich
  const tx = x - r * 0.6, ty = o.unten + r * 0.2, tb = k * 0.31, th = k * 0.52;
  const bogen = (e) => { g.beginPath(); g.moveTo(tx - tb - e, ty - k * 0.06); g.lineTo(tx - tb - e, ty - th); g.ellipse(tx, ty - th, tb + e, k * 0.34 + e, 0, Math.PI, 0); g.lineTo(tx + tb + e, ty + k * 0.1); g.closePath(); };
  g.fillStyle = dunkelFarbe('#8a8fae', 0.25); bogen(k * 0.1); g.fill(); g.strokeStyle = 'rgba(255,248,220,.5)'; g.lineWidth = k * 0.03; g.stroke();
  g.fillStyle = FZ.lin(g, 0, ty - th - k * 0.3, 0, ty, [[0, '#120a14'], [0.7, '#3a1e10'], [1, '#7a4418']]); bogen(0); g.fill();
  g.save(); bogen(0); g.clip(); g.strokeStyle = '#aab2c8'; g.lineWidth = Math.max(1.5, k * 0.045);   // hochgezogenes Fallgitter
  for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(tx + i * k * 0.17, ty - k); g.lineTo(tx + i * k * 0.17, ty - th - k * 0.02); g.stroke(); } g.beginPath(); g.moveTo(tx - tb, ty - th - k * 0.14); g.lineTo(tx + tb, ty - th - k * 0.14); g.stroke(); g.restore();
  // violettes Banner mit Stern
  const bx = x + r * 0.22, by = o.oben + r * 0.52;
  g.fillStyle = FZ.lin(g, bx - k * 0.24, 0, bx + k * 0.24, 0, [[0, '#a45ae8'], [0.4, '#7a34c4'], [1, '#4a1a86']]); g.beginPath(); g.moveTo(bx - k * 0.24, by - k * 0.02); g.lineTo(bx + k * 0.24, by - k * 0.02); g.lineTo(bx + k * 0.24, by + k * 0.66); g.lineTo(bx, by + k * 0.5); g.lineTo(bx - k * 0.24, by + k * 0.68); g.closePath(); g.fill();
  g.strokeStyle = '#ffcf3a'; g.lineWidth = k * 0.035; g.stroke(); stern(g, bx, by + k * 0.24, k * 0.13, '#ffe27a');
  o.boden = FZ.rad(g, x - k * 0.2, o.oben - k * 0.05, r, [[0, '#8a5ad0'], [0.7, '#5a32a0'], [1, '#341a68']]);
  turmPlattform(g, o); turmZinnen(g, o, false);
}
// vor dem Held: leuchtender Runenkreis auf der Plattform …
function malHeldenturmGlanz(g, x, y, k, t) {
  const o = torturmMasse(x, y, k), r = o.r * 0.78, p = 0.5 + 0.5 * Math.sin(t * 2.5);
  g.save(); g.translate(x, o.oben); g.scale(1, o.fl); g.rotate(t * 0.4);
  g.strokeStyle = `rgba(215,190,255,${0.55 + 0.35 * p})`; g.lineWidth = k * 0.05;
  g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke();
  g.beginPath(); for (let i = 0; i <= 5; i++) { const w = (i * 2 / 5) * Math.PI * 2 - Math.PI / 2; g[i ? 'lineTo' : 'moveTo'](Math.cos(w) * r, Math.sin(w) * r); } g.stroke();
  g.restore();
}
// … und nach ihm: vordere Zinnen und zwei schwebende Kristalle
function malHeldenturmVorn(g, x, y, k, t) {
  const o = torturmMasse(x, y, k), p = 0.5 + 0.5 * Math.sin(t * 2.5);
  turmZinnen(g, o, true);
  for (const s of [-1, 1]) {
    const cx = x + s * o.r * 0.98, cy = o.oben - k * 0.62 - Math.sin(t * 2 + s) * k * 0.05;
    g.fillStyle = FZ.rad(g, cx, cy, k * 0.34, [[0, `rgba(190,150,255,${0.4 + 0.3 * p})`], [1, 'rgba(190,150,255,0)']]); g.beginPath(); g.arc(cx, cy, k * 0.34, 0, Math.PI * 2); g.fill();
    for (const [d, c] of [[-1, '#efe2ff'], [1, '#a47af0']]) { g.fillStyle = c; g.beginPath(); g.moveTo(cx, cy - k * 0.17); g.lineTo(cx + d * k * 0.09, cy); g.lineTo(cx, cy + k * 0.17); g.fill(); }
  }
}

// --- 🛡️ Torwache: Helm mit Busch, blauer Rock, runder Schild, Speer; im Kampf sticht sie zu ---
function malSoldat(g, x, y, s, t, hieb = 0, links = false, laeuft = false) {
  const i = laeuft ? Math.floor((t * 2 % 1) * 8) : 0, stoss = Math.round(Math.max(0, hieb) * 4) / 4;
  const b = figurBild(g, `s|${i}|${stoss}`, s, (h) => {
    const w = i / 8 * Math.PI * 2, bb = laeuft ? -Math.abs(Math.sin(w)) * 0.07 : 0;
    beinPaar(h, '#5a3e28', 0.2, [[-0.16, 0], [0.16, 0.5]], 0.36, 0.8, laeuft ? i / 8 : 0, 0.2);
    form(h, '#3c78ee', [[-0.36, -0.22 + bb], [0.36, -0.22 + bb], [0.44, 0.5 + bb], [0, 0.6 + bb, -0.44, 0.5 + bb]]); form(h, '#7a4a24', [[-0.39, 0.16 + bb], [0.39, 0.16 + bb], [0.4, 0.26 + bb], [-0.4, 0.26 + bb]]);
    kugel(h, 0.04, -0.46 + bb, 0.29, 0.28, '#f8d0aa'); FZ.ell(h, 0.14, -0.46 + bb, 0.04, 0.06, '#1a1020'); FZ.ell(h, 0.27, -0.46 + bb, 0.03, 0.05, '#1a1020');
    form(h, '#ff5040', [[-0.12, -0.8 + bb], [-0.42, -1.14 + bb, -0.5, -0.66 + bb], [-0.3, -0.72 + bb, 0.06, -0.72 + bb]]);
    form(h, '#c4d0ea', [[-0.31, -0.44 + bb], [-0.34, -0.88 + bb, 0.04, -0.88 + bb], [0.4, -0.86 + bb, 0.37, -0.54 + bb], [0.1, -0.62 + bb, -0.08, -0.5 + bb]]);
    h.save(); h.translate(0.34 + stoss * 0.34, 0.06 + bb); h.rotate(0.25 + stoss * 1.15); glied(h, '#a06a34', 0.09, [0, 0.72], [0, -0.84]); form(h, '#eef4ff', [[-0.12, -0.8], [0, -1.16], [0.12, -0.8]]); h.restore();
    glied(h, '#2f62cc', 0.2, [0.26, -0.08 + bb], [0.36 + stoss * 0.3, 0.1 + bb]); kugel(h, 0.38 + stoss * 0.32, 0.1 + bb, 0.1, 0.1, '#f8d0aa');
    kugel(h, -0.16, 0.14 + bb, 0.34, 0.36, '#ffb52e'); kugel(h, -0.16, 0.14 + bb, 0.24, 0.26, '#e04a3a'); kugel(h, -0.16, 0.14 + bb, 0.09, 0.09, '#fff0b0');
  }, { kasten: 1.7, spiegeln: links });
  figurSchatten(g, b, x, y, s, 0.42, 0.3);
  figurZeichnen(g, b, x, y, s);
}

// --- 🌲 Hintergrund einmal malen (Gras, Weg, Bäume, Steine, Mauer) und dann nur kopieren ---
// zwei Größen merken: großes Spielfeld und die kleine Vorschau im Turmblatt
let BODEN = { key: '', cv: null }, BODEN_ALT = { key: '', cv: null };
function bodenBild(W, H, k, n, malMauer, wegeFn) {
  const dpr = window.devicePixelRatio || 1, offen = PORTALE.filter((p) => portalOffen(p, n)).map((p) => p.id).join(','), key = `${W}|${H}|${dpr}|${offen}`;
  if (BODEN.key === key) return BODEN.cv;
  if (BODEN_ALT.key === key) { [BODEN, BODEN_ALT] = [BODEN_ALT, BODEN]; return BODEN.cv; }
  BODEN_ALT = BODEN;
  const cv = document.createElement('canvas');
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const px = (v) => v * k + k / 2, zf = (i) => rausch(i);
  // Gras: Grundverlauf, weiche Flecken, Halme, kleine Blüten
  // etwas gedämpft (wie bei Kingdom Rush), damit Figuren und Türme hervorstechen
  g.fillStyle = FZ.rad(g, W * 0.45, H * 0.5, W * 0.8, [[0, '#4a7a3e'], [1, '#2a4a2e']]); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 110; i++) FZ.ell(g, zf(i + 11) * W, zf(i + 511) * H, k * (0.3 + zf(i + 91) * 0.9), k * (0.15 + zf(i + 191) * 0.35), zf(i + 3) > 0.5 ? 'rgba(110,170,80,.16)' : 'rgba(20,60,30,.18)', zf(i) * 3);
  for (let i = 0; i < 900; i++) {
    const x = zf(i + 1000) * MAUER_X * k, y = zf(i + 3000) * H;
    g.strokeStyle = `rgba(${zf(i) > 0.5 ? '150,210,120' : '60,120,60'},${0.25 + zf(i + 9) * 0.3})`; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (zf(i + 5) - 0.5) * 3, y - 3 - zf(i + 7) * 4); g.stroke();
  }
  // Blumen: kleine Fünfblatt-Blüten mit gelbem Kern (verschiedene Farben), dazu Kleeflecken
  const blume = ['#ffe27a', '#ffffff', '#ff9ac0', '#b8a0ff', '#8fd0ff'];
  for (let i = 0; i < 46; i++) {
    const x = zf(i + 4000) * (MAUER_X - 0.4) * k, y = zf(i + 4100) * H, c = blume[i % blume.length], r = 1.3 + zf(i + 4200) * 0.9;
    for (let b = 0; b < 5; b++) { const w = b * 1.2566 + i; FZ.kreis(g, x + Math.cos(w) * r, y + Math.sin(w) * r, r * 0.75, c); }
    FZ.kreis(g, x, y, r * 0.55, '#f0b030');
  }
  for (let i = 0; i < 24; i++) FZ.ell(g, zf(i + 4300) * MAUER_X * k, zf(i + 4400) * H, k * (0.25 + zf(i + 4500) * 0.3), k * 0.12, 'rgba(120,190,90,.22)', zf(i + 4600) * 3);
  wegeFn(g, px);
  // Bäume (Stamm mit Wurzeln, Krone aus mehreren Ballen: dunkel unten, hell oben links, Blattpunkte) und Steine mit Moos
  for (const d of nachtDeko()) {
    const x = px(d.x), y = px(d.y), v = rausch(Math.round(d.x * 31 + d.y * 7));
    if (d.baum) {
      FZ.ell(g, x + k * 0.14, y + k * 0.34, k * 0.5, k * 0.15, 'rgba(0,0,0,.32)');
      g.fillStyle = FZ.lin(g, x - k * 0.08, 0, x + k * 0.08, 0, [[0, '#5a3a22'], [1, '#33200f']]);
      g.beginPath(); g.moveTo(x - k * 0.07, y - k * 0.05); g.lineTo(x - k * 0.09, y + k * 0.3); g.lineTo(x - k * 0.16, y + k * 0.36); g.lineTo(x + k * 0.16, y + k * 0.36); g.lineTo(x + k * 0.09, y + k * 0.3); g.lineTo(x + k * 0.07, y - k * 0.05); g.fill();
      const dk = d.dunkel ? -14 : 0, gr = (dx, dy, r, h) => FZ.kreis(g, x + dx * k, y + dy * k, r * k, `rgb(${30 + h * 0.5 + dk},${78 + h + dk},${46 + h * 0.4 + dk})`);
      gr(0, -0.12, 0.38, 0); gr(-0.2, -0.02, 0.24, 6); gr(0.2, -0.05, 0.25, 4);   // Schattenballen
      gr(-0.08, -0.24, 0.27, 22); gr(0.12, -0.28, 0.22, 26); gr(-0.18, -0.16, 0.18, 30);   // Mitte
      gr(-0.12, -0.34, 0.15, 48); gr(0.04, -0.4, 0.11, 58);   // Licht oben links
      for (let j = 0; j < 7; j++) FZ.kreis(g, x + (rausch(j + v * 100) - 0.5) * k * 0.6, y - k * 0.1 - rausch(j * 3 + v * 50) * k * 0.4, k * 0.025, 'rgba(190,240,150,.45)');
      if (v > 0.6) for (let j = 0; j < 3; j++) FZ.kreis(g, x + (rausch(j + 9 + v) - 0.5) * k * 0.5, y - k * 0.15 - rausch(j + 19) * k * 0.25, k * 0.04, '#e84a3a');   // Äpfel
    } else {
      FZ.ell(g, x + k * 0.05, y + k * 0.1, k * 0.27, k * 0.09, 'rgba(0,0,0,.3)');
      g.fillStyle = FZ.lin(g, 0, y - k * 0.16, 0, y + k * 0.14, [[0, '#c4c8d2'], [0.6, '#8a8f9a'], [1, '#5e636e']]);
      g.beginPath(); g.moveTo(x - k * 0.24, y + k * 0.08); g.lineTo(x - k * 0.2, y - k * 0.08); g.lineTo(x - k * 0.04, y - k * 0.16); g.lineTo(x + k * 0.16, y - k * 0.12); g.lineTo(x + k * 0.25, y + k * 0.02); g.lineTo(x + k * 0.18, y + k * 0.12); g.closePath(); g.fill();
      FZ.ell(g, x - k * 0.08, y - k * 0.08, k * 0.08, k * 0.03, 'rgba(255,255,255,.35)', -0.3);
      if (v > 0.4) FZ.ell(g, x + k * 0.06, y - k * 0.12, k * 0.1, k * 0.04, 'rgba(90,150,60,.85)', 0.2);   // Moos
    }
  }
  // Büsche und Pilze zwischen den Bäumen (feste Lage aus rausch, nie auf dem Weg)
  for (let i = 0; i < 26; i++) {
    const fx = zf(i + 5000) * (MAUER_X - 1), fy = 0.3 + zf(i + 5100) * (NFELD.h - 0.8);
    if (PORTALE.some((p) => wegAbstand(p, fx, fy) < 0.9)) continue;
    const x = px(fx), y = px(fy);
    if (i % 3) {
      FZ.ell(g, x + k * 0.05, y + k * 0.12, k * 0.26, k * 0.07, 'rgba(0,0,0,.25)');
      for (const [dx, dy, r, h] of [[-0.12, 0, 0.14, 0], [0.12, 0, 0.14, 6], [0, -0.08, 0.16, 18], [-0.05, -0.12, 0.08, 40]]) FZ.kreis(g, x + dx * k, y + dy * k, r * k, `rgb(${34 + h * 0.5},${84 + h},${44 + h * 0.4})`);
    } else {
      for (const [dx, h] of [[0, 1], [0.12, 0.7]]) {
        g.fillStyle = '#efe6d0'; g.fillRect(x + dx * k - k * 0.02, y - k * 0.08 * h, k * 0.04, k * 0.1 * h);
        g.fillStyle = '#d8402e'; g.beginPath(); g.arc(x + dx * k, y - k * 0.08 * h, k * 0.07 * h, Math.PI, 0); g.fill();
        FZ.kreis(g, x + dx * k - k * 0.02, y - k * 0.11 * h, k * 0.013, '#fff');
      }
    }
  }
  malMauer(g, k, W, H, 0);
  BODEN = { key, cv };
  return cv;
}
// 🪨 Bauplatz: runde Steinplatte (wie bei Kingdom Rush); auf der Mauer eine Plattform mit Geländer. leer = mit „+“ zum Bauen
function malBauplatz(g, x, y, a, mauer, leer, sel, t, gelaender = false) {
  const r = a * (mauer ? 1.2 : 1.05);
  FZ.ell(g, x, y + a * 0.95, r * 1.02, r * 0.36, 'rgba(0,0,0,.3)');
  g.fillStyle = FZ.lin(g, x - r, 0, x + r, 0, mauer ? [[0, '#6e7688'], [0.5, '#a8b0c2'], [1, '#5e6678']] : [[0, '#7a6a52'], [0.5, '#b8a888'], [1, '#6a5a42']]);
  g.beginPath(); g.ellipse(x, y + a * 0.85, r, r * 0.34, 0, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(30,30,40,.5)'; g.lineWidth = 1.5; g.stroke();
  // Fugen der Platte
  g.strokeStyle = 'rgba(30,30,40,.25)'; g.lineWidth = 1;
  for (let i = 0; i < 6; i++) { const w = (i / 6) * Math.PI * 2; g.beginPath(); g.moveTo(x, y + a * 0.85); g.lineTo(x + Math.cos(w) * r, y + a * 0.85 + Math.sin(w) * r * 0.34); g.stroke(); }
  if (gelaender) {   // Geländer: kleine Zinnen am hinteren Rand (nur oben auf einer Mauer)
    g.fillStyle = '#9aa2b4';
    for (let i = 0; i < 5; i++) { const w = Math.PI + (i + 0.5) * Math.PI / 5; g.fillRect(x + Math.cos(w) * r * 0.95 - a * 0.08, y + a * 0.85 + Math.sin(w) * r * 0.34 - a * 0.22, a * 0.16, a * 0.22); }
  }
  if (sel) { g.strokeStyle = '#ffd84a'; g.lineWidth = 3; g.setLineDash([6, 5]); g.beginPath(); g.ellipse(x, y + a * 0.85, r * 1.1, r * 0.4, 0, 0, Math.PI * 2); g.stroke(); g.setLineDash([]); }
  if (leer) {
    const puls = 0.75 + 0.25 * Math.sin(t * 3 + x);
    g.fillStyle = sel ? '#ffd84a' : `rgba(255,255,255,${0.7 * puls})`; g.font = `${Math.round(a * 0.9)}px "Lilita One", sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('+', x, y + a * 0.8);
  }
}
// 🔥 Fackeln an der Mauer: flackerndes Licht (jedes Bild neu)
function malFackeln(g, k, H, t) {
  const x = MAUER_X * k - k * 0.05;
  for (const fy of [2.6, 7.4]) {
    const y = fy * k, fl = 0.85 + 0.15 * Math.sin(t * 13 + fy) + 0.05 * Math.sin(t * 31);
    g.fillStyle = FZ.rad(g, x, y, k * 1.6 * fl, [[0, 'rgba(255,180,80,.32)'], [1, 'rgba(255,160,60,0)']]); g.beginPath(); g.arc(x, y, k * 1.6 * fl, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#4a3020'; g.fillRect(x - k * 0.04, y, k * 0.08, k * 0.28);
    g.fillStyle = FZ.rad(g, x, y - k * 0.06, k * 0.2, [[0, '#fff6c0'], [0.5, '#ffb030'], [1, 'rgba(255,80,0,0)']]);
    g.beginPath(); g.ellipse(x, y - k * 0.06, k * 0.11 * fl, k * 0.2 * fl, 0, 0, Math.PI * 2); g.fill();
  }
}
