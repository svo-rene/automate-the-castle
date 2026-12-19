'use strict';
// --- 🎄 Weihnachts-Escape „Frostbert greift an“ (index.html?weihnachten, auch lk.html?weihnachten und weihnachten.html) ----------
// Escape-Spiel LK 11 (Dezember 2026), Ziel ≈ 10 min für 2 Leute, die das Spiel nicht kennen:
//   ☀️ EINE Aufgabe (Eislöcher flicken: Schleife + if) → 🌇 Abend mit 330 Gold, 3 Zaubern (2 Plätze: Feuerball + Kettenblitz) und 4 Talentpunkten
//   → 🌙 EINE Nacht mit 2 Wellen, in Welle 2 kommt ⛄ Frostbert (Anführer, heilt sich, außer er brennt).
//   Nur wer Frostbert besiegt, bekommt „Eure Zahl für die Zahlenwand: 4“. Verloren → sofort nochmal (Aufbau vom Abend bleibt).
// Schwierigkeit (Lehrkraft: 9 von 10): durchdacht bauen + Feuer gegen Frostbert gewinnt knapp, sorglos bauen verliert.
// Spielstand nur unter atc_weihnachten… (data.js); ein neuer Tab beginnt immer frisch. ?weihnachten&neu = von vorn.
// Läuft vor main.js; ändert nur etwas, wenn WEIHNACHTEN gesetzt ist.

const XMAS = {
  hof: 'xmas',
  lohn: 330,         // 🪙 für die gelöste Aufgabe (= das Baugeld des Abends)
  nacht: 6,          // Nachtnummer: Pfeil, Katapult, Kanone, Eis, Blitz sind offen
  xp: 144,           // = Held Level 5: 2 Zauberplätze, 4 Talentpunkte
  zahl: () => String(0b101 ^ 0b001),
  leben: 4,          // Faktor auf das Leben aller Monster der Nacht (Abstimmung: siehe Kommentar bei xmasWellen)
  frostLeben: 0.7,   // zusätzlicher Faktor nur für Frostbert (200 × 1,75 × 4 × 0,7 → 980 Leben)
};

if (WEIHNACHTEN) {
  // Neuer Tab = neues Team: alte Weihnachts-Stände weg (die normalen Spielstände bleiben unberührt)
  try {
    const neu = new URLSearchParams(location.search).has('neu');
    if (neu || sessionStorage.getItem('atc_weihnachten_tab') !== '1') {
      for (const k of Object.keys(localStorage)) if (k.startsWith('atc_weihnachten')) localStorage.removeItem(k);
      sessionStorage.setItem('atc_weihnachten_tab', '1');
    }
  } catch { /* privat */ }

  // 🏰 Eigene Burg mit genau einem Kapitel und einem Hof
  KAPITEL[WEIHNACHTS_BURG] = { name: 'Weihnachten', ico: '🎄' };
  BURGEN[WEIHNACHTS_BURG] = { name: 'Weihnachtsburg', ico: '🎄', klasse: 11, kapitel: [WEIHNACHTS_BURG], text: 'Frostbert greift an.' };
  HOEFE.push(hof({
    id: XMAS.hof, kapitel: WEIHNACHTS_BURG, ico: '⛄', titel: 'Frostberts Eislöcher', lohn: 0,
    ziel: 'Flickt jedes Eisloch bis zum Zaun mit einem Ziegel 🧱. Auf festen Boden darf kein Ziegel!',
    // drei Wege mit Löchern an anderen Stellen: wer sich nur Weg A merkt, scheitert an B und C
    start: ZIEGEL(O(['.o..oo.o.#']), 10), varianten: [ZIEGEL(O(['..oo...oo.o#']), 10), ZIEGEL(O(['.o.o.o#']), 10)],
    befehle: ['forward', 'place', 'while', V('if is_hole():', true)], sprache: S_IF,
    vorlage: '# Flickt alle Eislöcher bis zum Zaun.\n',
    merke: { titel: '⛄ Frostbert greift an!',
      text: 'Schneemann Frostbert hat den Weihnachtsmann eingesperrt – heute Nacht stürmt er eure Burg. So geht es: '
        + '① Jetzt programmieren: Frostbert hat Eislöcher in den Burgweg geschlagen. Flickt sie mit Python – das bringt Gold. '
        + '② Am Abend baut ihr mit dem Gold Türme. ③ In der Nacht kommt Frostbert in Welle 2 selbst. Besiegt ihn, dann verrät er euch eine Zahl. '
        + 'Den Code schreibt ihr ins Codefeld, „▶ Ausführen“ oben rechts startet ihn. Die Befehlsknöpfe fügen Befehle ein.',
      code: 'forward()       # ein Feld vor\nis_hole()       # True, wenn hier ein Loch ist\nplace()         # Ziegel ins Loch legen\nwhile can_move():   # solange vorn kein Zaun ist' },
    tipps: ['Der Weg ist bei jedem Lauf anders lang und die Löcher liegen anders – merkt euch nichts, fragt nach.',
      'In der Schleife: erst einen Schritt vor, dann nachsehen, ob hier ein Loch ist.',
      'while can_move(): forward() · if is_hole(): place()'],
    loesung: 'while can_move():\n    forward()\n    if is_hole():\n        place()' }));

  // ⛄ Frostbert = der Troll-Anführer im Schneemann-Kostüm (heilt sich, außer er brennt – Feuer schmilzt Schnee)
  CHEF.troll = 'Frostbert';
  // tempo 1,3 statt 0,65: als Anführer läuft er ×0,6 → gut 30 s bis zum Tor (vorher über 60 s – die Nacht zog sich)
  Object.assign(GEGNER.troll, { ico: '⛄', name: 'Frostbert', tempo: 1.3, tip: 'Schneemann: Eis wirkt nur halb, er friert seine Wunden zu – außer er brennt' });
}

// 🌙 Die Wellen der Weihnachtsnacht (Gruppen wie in data.js: p Portal, g Art, n Anzahl, ab Abstand s, t Start s, mehr Lebensfaktor)
function xmasWellen() {
  const m = WELLEN_LEBEN * XMAS.leben;
  const welle1 = [
    { p: 'west', g: 'wolf', n: 10, ab: 0.8, t: 0.5, mehr: m },
    { p: 'west', g: 'ork', n: 4, ab: 1.6, t: 5, mehr: m },
    { p: 'west', g: 'fledermaus', n: 4, ab: 1.0, t: 9, mehr: m },
  ];
  const welle2 = [
    { p: 'west', g: 'geist', n: 6, ab: 1.0, t: 0.5, mehr: m },
    { p: 'west', g: 'ork', n: 4, ab: 1.4, t: 3, mehr: m },
    { p: 'west', g: 'troll', n: 1, ab: 1, t: 6, mehr: m * XMAS.frostLeben, chef: true },
    { p: 'west', g: 'wolf', n: 8, ab: 0.7, t: 9, mehr: m },
  ];
  return [welle1, welle2];
}

if (WEIHNACHTEN) {
  // --- Spielstand: frisch = Tag mit der Aufgabe, Held Level 5, 3 Zauber, Feuerball im ersten Platz ---
  const laden0 = laden;
  laden = function () {
    laden0();
    if (!P.xmas) {
      Object.assign(P, { xmas: 1, gold: 0, nacht: XMAS.nacht, xp: XMAS.xp, phase: 'tag', hof: XMAS.hof,
        steine: { 0: true, 1: true, 2: true }, sockel: [0, 2], beute: 0, talentVer: 10 });   // talentVer: sonst setzt main.js die Zauberplätze zurück
      // Karten, die das Weihnachts-Intro schon sagt, nicht noch einmal
      Object.assign(P.gesehen, { willkommen: true, bauen: true, steine: true, talente: true, nachtgold: true, ruhm: true, flieger: true, stuetzkauf: true, kopfgeldTipp: true });
      Object.assign(PROFIL, { figur: PROFIL.figur || 'w', storyGesehen: true, gesehen: { ...(PROFIL.gesehen || {}), ausbauFrei: true, nachtgold: true, monster: true } });
    }
    // Aufgabe noch nicht gelöst: nach dem Neuladen wieder zur Aufgabe (phaseZeigen schickte sonst nach einem Fehlversuch zum Abend)
    if (!P.xmasLohn && P.hoefe[XMAS.hof]) { P.hoefe[XMAS.hof].heute = 0; P.phase = 'tag'; P.hof = XMAS.hof; }
    // Nach dem Sieg: beim Neuladen gleich wieder die Zahl
    if (P.xmasSieg) P.phase = 'abend';
  };

  // Die Nacht: eigene Wellen statt Nacht 6
  const wellenFuer0 = wellenFuer;
  wellenFuer = (n) => (n === XMAS.nacht ? xmasWellen() : wellenFuer0(n));

  // 👁 Keine Vorab-Einschätzung: die Vorschau rechnete bei jedem Kauf die ganze Nacht durch (≈ 2 s Ruckeln) und verriete,
  // ob der Aufbau reicht – das sollen die Teams selbst planen
  risiko = () => ({ stufe: 'knapp', text: '❓ Frostbert verrät nichts' });

  // ☀️ Ergebnis der Aufgabe: misslungen → gleich nochmal (kein Tagesende), geschafft → Lohn und ab zum Abend
  const ergebnis0 = ergebnis;
  ergebnis = function (e) {
    if (H?.id !== XMAS.hof) { ergebnis0(e); return; }
    if (e.ok) {
      if (!P.xmasLohn) { P.xmasLohn = true; P.gold += XMAS.lohn; speichern(); }
      karte(`<h2>Geschafft! 🎉</h2><p>Alle Eislöcher sind geflickt – Frostberts Schneemänner können nicht mehr durch den Burgweg brechen.</p>
        <p class="lohn">+${XMAS.lohn} 🪙</p><p>Jetzt wird es dunkel. Baut mit dem Gold eure Verteidigung auf.</p>`,
      [{ label: '🌇 Zum Abend', fn: feierabend }]);
      haupt('🌇<span class="lbl"> Zum Abend</span>', feierabend);
    } else {
      const warum = e.runs.map((r, i) => `${e.runs.length > 1 ? `Weg ${LAGE_NAME[i]}: ` : ''}${r.ok ? '✓' : esc(r.err ? `Fehler in Zeile ${r.err[0]}: ${r.err[1]}` : r.msg)}`).join('<br>');
      const nochmal = () => { tagStart(XMAS.hof); toast('🔁 Euer Code ist noch da – ändert ihn und startet neu.'); };
      karte(`<h2>Noch nicht ganz</h2><p>${warum}</p>${einrueckHinweis(e.runs)}
        <p class="hinweis">Der Code muss auf allen Wegen klappen (A, B, C – verschieden lang, Löcher an anderen Stellen). Ihr habt beliebig viele Versuche. Hängt ihr fest? 💡 Tipp oben.</p>`,
      [{ label: '🔁 Nochmal', fn: nochmal }]);
      haupt('🔁<span class="lbl"> Nochmal</span>', nochmal);
    }
    hud();
  };

  // 🌇 Abend: beim ersten Mal eine Karte, die Bauen, Ausbauen, Talente und Zauber erklärt; nach dem Sieg die Zahl
  const abendStart0 = abendStart;
  abendStart = function () {
    if (P.xmasSieg) { zeigeScreen('karte'); hud(); neben([]); $('#scr-karte').innerHTML = ''; xmasZahlKarte(); return; }
    abendStart0();
    if (!P.gesehen.xmasAbend) {
      P.gesehen.xmasAbend = true; speichern();
      karte(`<h2>🌇 Abend – baut eure Verteidigung</h2>
        <p>Die Monster laufen auf dem Weg vom Portal links zum Tor rechts. Ihr habt ${P.gold} 🪙.</p>
        <p>🔨 <b>Bauen:</b> rechts in der Bauleiste einen Turm wählen, neben den Weg tippen, dann „🔨 bauen“. In Kurven trifft ein Turm mehrere Wegstücke.</p>
        <p>⬆️ <b>Ausbauen:</b> einen Turm antippen und einen von zwei Ausbauten kaufen.</p>
        <p>✨ <b>Talente und Zauber:</b> oben „✨ Talente“ – 4 Punkte verteilen. Ihr habt 3 Zauber (🔥 Feuerball, ❄️ Eiswelle, 🌩️ Kettenblitz), aber nur 2 Plätze – Feuerball und Kettenblitz sitzen schon. Tauschen: ✨ Talente → „🪄 Zauber“.</p>
        <p>⛄ <b>Frostbert</b> kommt in Welle 2 und friert seine Wunden immer wieder zu. Nur solange er <b>brennt</b> (💣 Kanone, 🔥 Feuerball), heilt er nicht. Nachts könnt ihr Zauber unten antippen und auf ihn zielen.</p>
        <p class="hinweis">Fertig? Oben „🌙 Nacht starten“. Verliert ihr, geht es sofort mit eurem Aufbau noch einmal los.</p>`,
      [{ label: 'Los geht’s' }]);
    }
  };

  // 🌙 Vor der Nacht den Stand merken: nach einer Niederlage geht es mit genau diesem Aufbau weiter
  const nachtStart0 = nachtStart;
  nachtStart = function () {
    if (P.phase === 'abend') { try { localStorage.setItem('atc_weihnachten_vorher', JSON.stringify(P)); } catch { /* privat */ } }
    nachtStart0();
  };

  // Ende der Nacht: gewonnen nur, wenn Frostbert besiegt ist (sonst „entkommen“ = nochmal)
  nachtEnde = function () {
    if (!N) return;
    ZIELEN = null;
    $('#zauberLeiste').innerHTML = '';
    const frostTot = (N.beute || 0) > 0, sieg = N.ende === 'gehalten' && frostTot;
    const mauer = `${Math.round(N.hp)} von ${N.max}`, bilanz = bilanzHtml(N.schaden, N.turmArt, !sieg, !sieg);
    N = null;
    if (sieg) {
      P.xmasSieg = true; P.phase = 'abend'; P.nachtVorschuss = 0; speichern();
      xmasZahlKarte(mauer);
      return;
    }
    // Niederlage: Stand vom Abend zurück (Gold, Türme, Talente), Zähler der Versuche weiter
    const versuche = (P.niederlagen || 0) + 1;
    try { const v = JSON.parse(localStorage.getItem('atc_weihnachten_vorher')); if (v) P = v; } catch { /* kein Stand */ }
    P.niederlagen = versuche; P.phase = 'abend'; P.nachtVorschuss = 0;
    speichern();
    karte(`<h2>${frostTot ? '🔥 Die Burg ist gefallen' : '⛄ Frostbert hat gewonnen'}</h2>
      <p>${frostTot ? 'Frostbert ist zwar geschmolzen, aber die Mauer hat nicht gehalten.' : 'Frostbert ist nicht geschmolzen – so verrät er euch nichts.'} Versuch ${versuche}.</p>
      <p class="hinweis">💡 ${XMAS_TIPPS[Math.min(versuche, XMAS_TIPPS.length) - 1]}</p>
      ${P.niederlagen ? `<p class="hinweis">😮‍💨 Frostberts Monster sind vom Angriff erschöpft: beim nächsten Versuch −${Math.round(schwaechung() * 100)} % Leben.</p>` : ''}
      <details class="mehr"><summary>📊 Wer hat wie viel Schaden gemacht?</summary>${bilanz}</details>`,
    [{ label: '🌇 Umbauen', cls: 'leise', fn: abendStart }, { label: '🔁 Sofort nochmal', fn: nachtStart }]);
  };

  // ⛄ Frostbert zeichnen (alle Trolle dieser Nacht sind Frostbert)
  const malGegner0 = malGegner;
  malGegner = function (g, art, x, y, s, t, rechts = true, id = 0) {
    if (art !== 'troll') return malGegner0(g, art, x, y, s, t, rechts, id);
    xmasSchneemann(g, x, y, s, t);
    return true;
  };
}

// Tipps nach einer Niederlage: erst allgemein, dann immer genauer (die Lehrkraft kann dieselben Sätze als Hilfe geben)
const XMAS_TIPPS = [
  'Frostbert heilt sich, solange er nicht brennt. Feuer machen die 💣 Kanone und der 🔥 Feuerball. Wenige gut ausgebaute Türme in den Kurven sind stärker als viele billige.',
  'Füllt den zweiten Zauberplatz (✨ Talente → 🪄 Zauber): Feuer und Frost zusammen ergeben eine Kombo. Ein 🧊 Eisturm bremst Frostbert, dann haben die Kanonen länger Zeit.',
  'Ein Plan, der klappt: zwei 💣 Kanonen in die Kurven nah am Weg (eine zweimal, eine einmal ausbauen), dazu ein 🧊 Eisturm und ein 🏹 Pfeilturm. Zauber: 🔥 Feuerball + ❄️ Eiswelle. Talente: „🤖 Für mich verteilen“.',
];

function xmasSchneemann(g, x, y, s, t) {
  const wipp = Math.sin(t * 6) * s * 0.02;
  const kreis = (cx, cy, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill(); };
  const schnee = (cy, r) => { const v = g.createRadialGradient(x - r * 0.3, cy - r * 0.3, r * 0.1, x, cy, r); v.addColorStop(0, '#ffffff'); v.addColorStop(1, '#bcd3f0'); kreis(x, cy, r, v); };
  schnee(y + s * 0.22, s * 0.3);
  schnee(y - s * 0.12 + wipp, s * 0.22);
  schnee(y - s * 0.4 + wipp, s * 0.16);
  g.fillStyle = '#c0392b'; g.fillRect(x - s * 0.17, y - s * 0.3 + wipp, s * 0.34, s * 0.06);   // Schal
  g.fillRect(x + s * 0.06, y - s * 0.28 + wipp, s * 0.07, s * 0.18);
  g.fillStyle = '#1d1d2b'; g.fillRect(x - s * 0.17, y - s * 0.58 + wipp, s * 0.34, s * 0.05); g.fillRect(x - s * 0.11, y - s * 0.78 + wipp, s * 0.22, s * 0.22);   // Hut
  kreis(x - s * 0.06, y - s * 0.43 + wipp, s * 0.025, '#111'); kreis(x + s * 0.06, y - s * 0.43 + wipp, s * 0.025, '#111');
  g.fillStyle = '#ff8c1a'; g.beginPath(); g.moveTo(x, y - s * 0.39 + wipp); g.lineTo(x + s * 0.17, y - s * 0.37 + wipp); g.lineTo(x, y - s * 0.35 + wipp); g.fill();   // Möhre
  for (const k of [-0.05, 0.05, 0.15]) kreis(x, y - s * 0.12 + k * s + wipp, s * 0.02, '#111');
}

function xmasZahlKarte(mauer) {
  karte(`<h2>⛄💧 Frostbert ist geschmolzen!</h2>
    <p>Die Burg hat gehalten${mauer ? ` (Mauer: ${mauer})` : ''}. Mit letzter Kraft tropft Frostbert:</p>
    <p class="lohn" style="font-size:1.6em">⭐ Eure Zahl für die Zahlenwand: ${XMAS.zahl()}</p>
    <p class="hinweis">Der Weihnachtsmann ist frei. 🎅</p>`, []);
}
