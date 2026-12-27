'use strict';
// --- 🎄 Weihnachts-Escape „Frostberts Angriff“ (index.html?weihnachten, auch lk.html?weihnachten und weihnachten.html) ----------
// Escape-Spiel LK 11 (Dezember 2026), Ziel ≈ 10 min für 2 Leute, die das Spiel nicht kennen:
//   ☀️ DREI kurze Tage mit je einer Mini-Aufgabe (≈ 1 min): Schleife → Zählen → Schleife + if, jede bringt Gold, Tag 2 dazu einen Zauber
//   → 🌇 Abend mit 1500 Gold, 4 Zaubern (3 Plätze) und 4 Talentpunkten
//   → 🌙 EINE Nacht mit 2 Wellen, am Ende von Welle 2 kommt ⛄ Eisbart, der Schneemann-Gehilfe von
//   Eiskobold Frostbert (Anführer, heilt sich, außer er brennt). Nur wer Eisbart besiegt, bekommt „Eure Zahl für die Zahlenwand: 4“. Verloren → sofort nochmal (Aufbau vom Abend bleibt).
// Schwierigkeit (Lehrkraft: 9 von 10): durchdacht bauen + Feuer gegen Eisbart gewinnt knapp, sorglos bauen verliert.
// Spielstand nur unter atc_weihnachten… (data.js); ein neuer Tab beginnt immer frisch. ?weihnachten&neu = von vorn.
// Läuft vor main.js; ändert nur etwas, wenn WEIHNACHTEN gesetzt ist.

const XMAS = {
  // ☀️ die drei Tage: Hof und Lohn (zusammen = das Baugeld des Abends); zauber = diese Aufgabe schenkt den Kettenblitz
  tage: [{ hof: 'xmas1', lohn: 400 }, { hof: 'xmas2', lohn: 500, zauber: true }, { hof: 'xmas', lohn: 600 }],
  nacht: 6,          // Nachtnummer: Pfeil, Katapult, Kanone, Eis, Blitz sind offen
  xp: 144,           // = Held Level 5: 4 Talentpunkte (3 Zauberplätze wie immer)
  zahl: () => String(0b101 ^ 0b001),
  // 🌙 Nacht (Lehrkraft: „viel mehr kleine Gegner, mehr Gold für mehr Türme und Upgrades“): große Schwärme schwacher Monster, Eisbart als zäher Endboss
  leben: 2.5,        // Lebensfaktor der kleinen Monster (× WELLEN_LEBEN 1,75)
  menge: 1,          // Faktor auf die Anzahl der kleinen Monster
  boss: 20,          // Lebensfaktor von Eisbart (Troll-Anführer: 200 × 1,75 × 20 = 7000 Leben)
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

  // 🏰 Eigene Burg mit genau einem Kapitel und drei Höfen (ein Hof je Tag)
  KAPITEL[WEIHNACHTS_BURG] = { name: 'Weihnachten', ico: '🎄' };
  BURGEN[WEIHNACHTS_BURG] = { name: 'Weihnachtsburg', ico: '🎄', klasse: 11, kapitel: [WEIHNACHTS_BURG], text: 'Frostberts Angriff.' };
  HOEFE.push(
    // Tag 1: Schleife – lauter Eislöcher bis zum Zaun, der Weg ist jedes Mal anders lang
    hof({ id: 'xmas1', kapitel: WEIHNACHTS_BURG, ico: '🧊', titel: 'Tag 1: Glatteis auf dem Burgweg', lohn: 0,
      ziel: 'Frostbert hat den ganzen Weg bis zum Zaun aufgehackt. Legt auf jedes Feld bis zum Zaun einen Ziegel 🧱.',
      start: ZIEGEL(O(['.ooooo#']), 12), varianten: [ZIEGEL(O(['.oooooooo#']), 12), ZIEGEL(O(['.oo#']), 12)],
      befehle: ['forward', 'place', 'while'], sprache: S_WHILE,
      vorlage: '# Legt bis zum Zaun auf jedes Feld einen Ziegel.\n',
      merke: { titel: '👺 Frostbert greift an!',
        text: 'Eiskobold Frostbert hat den Weihnachtsmann eingesperrt. In drei Tagen schickt er seinen Schneemann-Gehilfen ⛄ Eisbart mit einer Monsterarmee gegen eure Burg. So geht es: '
          + '① An jedem der drei Tage löst ihr eine kurze Python-Aufgabe – das bringt Gold. '
          + '② Am Abend baut ihr mit dem Gold Türme. ③ In der Nacht kommt am Ende Eisbart. Besiegt ihn, dann verrät er euch, was Frostbert ihm anvertraut hat: eine Zahl. '
          + 'Den Code schreibt ihr ins Codefeld, „▶ Ausführen“ oben rechts startet ihn. Die Befehlsknöpfe fügen Befehle ein. '
          + 'Der Code muss auf allen Wegen (A, B, C) klappen – sie sind verschieden lang.',
        code: 'forward()           # ein Feld vor\nplace()             # Ziegel ins Loch legen\nwhile can_move():   # solange vorn kein Zaun ist …\n    forward()       # … das Eingerückte wiederholen' },
      tipps: ['Der Weg ist bei jedem Lauf anders lang – zählt nicht, fragt nach dem Zaun.',
        'In der Schleife: einen Schritt vor, dann einen Ziegel legen.',
        'while can_move(): forward() · place()'],
      loesung: 'while can_move():\n    forward()\n    place()' }),
    // Tag 2: Zählen – Möhren bis zum Zaun ernten und melden, wie viele es waren
    hof({ id: 'xmas2', kapitel: WEIHNACHTS_BURG, ico: '🥕', titel: 'Tag 2: Möhren für Schneemann-Nasen', lohn: 0,
      ziel: 'Frostbert braucht Möhren für die Nasen seiner Schneemänner. Erntet alle Möhren bis zum Zaun und meldet mit print, wie viele es waren.',
      start: O(['.rrrr#']), varianten: [O(['.rrrrrrr#']), O(['.rr#'])], meldung: meldeErnte, sprache: S_VAR,
      befehle: ['forward', 'harvest', 'while', VL('moehren = ¦'), VL('moehren += ¦'), V('print(moehren)')],
      vorlage: '# Erntet bis zum Zaun und meldet, wie viele Möhren es waren.\n',
      merke: { titel: '🥕 Zählen mit einer Variablen',
        text: 'Eine Variable ist wie eine Kiste mit einer Zahl. Vor der Schleife legt ihr sie mit 0 an, in der Schleife zählt ihr bei jeder Möhre 1 dazu, '
          + 'nach der Schleife meldet print die Zahl.',
        code: 'moehren = 0         # Kiste anlegen\nmoehren += 1        # eins dazuzählen\nprint(moehren)      # Zahl melden' },
      tipps: ['Wie gestern bis zum Zaun – nur ernten statt Ziegel legen, und mitzählen.',
        'moehren = 0 steht vor der Schleife, moehren += 1 in der Schleife, print(moehren) danach (nicht eingerückt).',
        'moehren = 0 · while can_move(): forward(), harvest(), moehren += 1 · print(moehren)'],
      loesung: 'moehren = 0\nwhile can_move():\n    forward()\n    harvest()\n    moehren += 1\nprint(moehren)' }),
    // Tag 3: Schleife + if – nur die Eislöcher flicken; drei Wege mit Löchern an anderen Stellen (auswendig lernen hilft nicht)
    hof({ id: 'xmas', kapitel: WEIHNACHTS_BURG, ico: '⛄', titel: 'Tag 3: Frostberts Eislöcher', lohn: 0,
      ziel: 'Flickt jedes Eisloch bis zum Zaun mit einem Ziegel 🧱. Auf festen Boden darf kein Ziegel!',
      start: ZIEGEL(O(['.o..oo.o.#']), 10), varianten: [ZIEGEL(O(['..oo...oo.o#']), 10), ZIEGEL(O(['.o.o.o#']), 10)],
      befehle: ['forward', 'place', 'while', V('if is_hole():', true)], sprache: S_IF,
      vorlage: '# Flickt nur die Eislöcher bis zum Zaun.\n',
      merke: { titel: '❓ Erst nachsehen: if',
        text: 'Heute ist nicht jedes Feld ein Loch. Mit if prüft ihr erst, ob hier ein Loch ist – nur dann läuft der eingerückte Befehl darunter.',
        code: 'if is_hole():       # steht ihr auf einem Loch?\n    place()         # nur dann einen Ziegel legen' },
      tipps: ['Der Weg ist bei jedem Lauf anders lang und die Löcher liegen anders – merkt euch nichts, fragt nach.',
        'In der Schleife: erst einen Schritt vor, dann nachsehen, ob hier ein Loch ist.',
        'while can_move(): forward() · if is_hole(): place()'],
      loesung: 'while can_move():\n    forward()\n    if is_hole():\n        place()' }));

  // ⛄ Eisbart (Frostberts Schneemann-Gehilfe) = der Troll-Anführer im Schneemann-Kostüm (heilt sich, außer er brennt – Feuer schmilzt Schnee)
  CHEF.troll = 'Eisbart';
  // tempo 1,3 statt 0,65: als Anführer läuft er ×0,6 → gut 30 s bis zum Tor (vorher über 60 s – die Nacht zog sich)
  Object.assign(GEGNER.troll, { ico: '⛄', name: 'Eisbart', tempo: 1.3, tip: 'Schneemann: Eis wirkt nur halb, er friert seine Wunden zu – außer er brennt' });
}

// 🌙 Die Wellen der Weihnachtsnacht (Gruppen wie in data.js: p Portal, g Art, n Anzahl, ab Abstand s, t Start s, mehr Lebensfaktor)
function xmasWellen() {
  const m = WELLEN_LEBEN * XMAS.leben, z = (n) => Math.round(n * XMAS.menge);
  const welle1 = [
    { p: 'west', g: 'ratte', n: z(24), ab: 0.35, t: 0.5, mehr: m },
    { p: 'west', g: 'wolf', n: z(18), ab: 0.5, t: 4, mehr: m },
    { p: 'west', g: 'fledermaus', n: z(14), ab: 0.6, t: 10, mehr: m },
    { p: 'west', g: 'fuchs', n: z(10), ab: 0.6, t: 16, mehr: m },
  ];
  const welle2 = [
    { p: 'west', g: 'wolf', n: z(24), ab: 0.4, t: 0.5, mehr: m },
    { p: 'west', g: 'ratte', n: z(24), ab: 0.3, t: 4, mehr: m },
    { p: 'west', g: 'fledermaus', n: z(16), ab: 0.5, t: 8, mehr: m },
    { p: 'west', g: 'ork', n: z(8), ab: 0.9, t: 10, mehr: m },
    { p: 'west', g: 'fuchs', n: z(14), ab: 0.5, t: 13, mehr: m },
    { p: 'west', g: 'troll', n: 1, ab: 1, t: 15, mehr: WELLEN_LEBEN * XMAS.boss, chef: true },   // ⛄ Eisbart zum Schluss
  ];
  return [welle1, welle2];
}

if (WEIHNACHTEN) {
  // --- Spielstand: frisch = Tag mit der Aufgabe, Held Level 5, die drei Grundzauber ---
  const laden0 = laden;
  laden = function () {
    laden0();
    if (!P.xmas) {
      Object.assign(P, { xmas: 1, xmasGeloest: 0, gold: 0, nacht: XMAS.nacht, xp: XMAS.xp, phase: 'tag', hof: XMAS.tage[0].hof, tag: 1,
        steine: { 0: true, 1: true, 3: true }, sockel: [0, 1, 3], beute: 0, talentVer: 12 });   // talentVer: sonst setzt main.js die Zauberplätze zurück
      // Karten, die das Weihnachts-Intro schon sagt, nicht noch einmal
      Object.assign(P.gesehen, { willkommen: true, bauen: true, steine: true, zauber: true, eisbombe: true, schild: true, talente: true, nachtgold: true, ruhm: true, flieger: true, stuetzkauf: true, kopfgeldTipp: true });
    }
    // Profil jedes Mal (auch nach dem Neuladen): sonst fragt main.js „Wer bist du?“ und zeigt die Burg-Geschichte
    Object.assign(PROFIL, { figur: PROFIL.figur || 'w', storyGesehen: true, gesehen: { ...(PROFIL.gesehen || {}), ausbauFrei: true, nachtgold: true, monster: true } });
    profilSpeichern();
    // Noch nicht alle drei Tage geschafft: nach dem Neuladen wieder zur offenen Aufgabe (main.js schickte sonst nach einem Fehlversuch zum Abend)
    const k = P.xmasGeloest || 0;
    if (k < XMAS.tage.length) {
      const id = XMAS.tage[k].hof;
      if (P.hoefe[id]) P.hoefe[id].heute = 0;
      Object.assign(P, { phase: 'tag', hof: id, tag: k + 1 });
    }
    // Nach dem Sieg: beim Neuladen gleich wieder die Zahl
    if (P.xmasSieg) P.phase = 'abend';
  };

  // Die Nacht: eigene Wellen statt Nacht 6
  const wellenFuer0 = wellenFuer;
  wellenFuer = (n) => (n === XMAS.nacht ? xmasWellen() : wellenFuer0(n));

  // 🌅 Kein Morgengrauen in der Boss-Welle: sonst zöge sich der Boss nach 100 s einfach zurück (gebremst durch Eis passiert das leicht)
  // und die Nacht wäre „verloren“, obwohl die Mauer steht. So läuft er bis zum Tor – schmelzen oder Mauer verlieren.
  const nachtSchritt0 = nachtSchritt;
  nachtSchritt = function (N) {
    if (N.n === XMAS.nacht && N.welle === N.wellen.length - 1) N.sturmWelle = N.welle;
    return nachtSchritt0(N);
  };

  // 👁 Keine Vorab-Einschätzung: die Vorschau rechnete bei jedem Kauf die ganze Nacht durch (≈ 2 s Ruckeln) und verriete,
  // ob der Aufbau reicht – das sollen die Teams selbst planen
  risiko = () => ({ stufe: 'knapp', text: '❓ Eisbart verrät nichts' });

  // ☀️ Ergebnis der Aufgabe: misslungen → gleich nochmal (kein Tagesende), geschafft → Lohn und ab zum Abend
  const ergebnis0 = ergebnis;
  ergebnis = function (e) {
    const k = XMAS.tage.findIndex((t) => t.hof === H?.id);
    if (k < 0) { ergebnis0(e); return; }
    if (e.ok) {
      const tag = XMAS.tage[k];
      if ((P.xmasGeloest || 0) <= k) {
        P.xmasGeloest = k + 1; P.gold += tag.lohn;
        if (tag.zauber) P.steine[2] = true;
        speichern();
      }
      const extra = tag.zauber ? '<p class="lohn">+ 1 Zauber: 🌩️ Kettenblitz</p>' : '';
      if (k + 1 < XMAS.tage.length) {
        const weiter = () => { P.tag = k + 2; speichern(); tagStart(XMAS.tage[k + 1].hof); };
        karte(`<h2>Tag ${k + 1} geschafft! 🎉</h2><p class="lohn">+${tag.lohn} 🪙</p>${extra}
          <p>Ihr habt jetzt ${P.gold} 🪙. Noch ${XMAS.tage.length - k - 1} ${XMAS.tage.length - k - 1 === 1 ? 'Tag' : 'Tage'}, dann schickt Frostbert seinen Schneemann ⛄ Eisbart.</p>`,
        [{ label: `☀️ Weiter zu Tag ${k + 2}`, fn: weiter }]);
        haupt(`☀️<span class="lbl"> Tag ${k + 2}</span>`, weiter);
      } else {
        karte(`<h2>Geschafft! 🎉</h2><p>Alle Eislöcher sind geflickt – Frostberts Schneemänner können nicht mehr durch den Burgweg brechen.</p>
          <p class="lohn">+${tag.lohn} 🪙</p><p>Jetzt wird es dunkel. Ihr habt ${P.gold} 🪙 – baut damit eure Verteidigung auf.</p>`,
        [{ label: '🌇 Zum Abend', fn: feierabend }]);
        haupt('🌇<span class="lbl"> Zum Abend</span>', feierabend);
      }
    } else {
      const warum = e.runs.map((r, i) => `${e.runs.length > 1 ? `Weg ${LAGE_NAME[i]}: ` : ''}${r.ok ? '✓' : esc(r.err ? `Fehler in Zeile ${r.err[0]}: ${r.err[1]}` : r.msg)}`).join('<br>');
      const nochmal = () => { tagStart(H.id); toast('🔁 Euer Code ist noch da – ändert ihn und startet neu.'); };
      karte(`<h2>Noch nicht ganz</h2><p>${warum}</p>${einrueckHinweis(e.runs)}
        <p class="hinweis">Der Code muss auf allen Wegen klappen (A, B, C – verschieden lang). Ihr habt beliebig viele Versuche. Hängt ihr fest? 💡 Tipp oben.</p>`,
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
        <p>Heute Nacht kommen große Schwärme kleiner Monster (Ratten, Wölfe, Fledermäuse, Füchse) – vom Portal links zum Tor rechts. Ihr habt ${P.gold} 🪙.</p>
        <p>🔨 <b>Bauen:</b> rechts in der Bauleiste einen Turm wählen, neben den Weg tippen, dann „🔨 bauen“. In Kurven trifft ein Turm mehrere Wegstücke.</p>
        <p>⬆️ <b>Ausbauen:</b> einen Turm antippen und einen von zwei Ausbauten kaufen. Achtung: ab dem 5. Turm wird jeder neue Turm teurer.</p>
        <p>✨ <b>Talente und Zauber:</b> oben „✨ Talente“ – 4 Punkte verteilen. Ihr habt 4 Zauber (☄️ Meteor, ❄️ Eisbombe, 🛡️ Schild, 🌩️ Kettenblitz), aber nur 3 Plätze. Tauschen: ✨ Talente → „🪄 Zauber“.</p>
        <p>⛄ <b>Eisbart</b>, Frostberts Schneemann-Gehilfe, kommt am Ende von Welle 2 und friert seine Wunden immer wieder zu. Nur solange er <b>brennt</b> (💣 Kanone, ☄️ Meteor), heilt er nicht. Euer Held zaubert nur, wenn ihr es sagt: nachts unten einen Zauber antippen, dann ins Feld tippen.</p>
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

  // Ende der Nacht: gewonnen nur, wenn Eisbart besiegt ist (sonst „entkommen“ = nochmal)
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
    karte(`<h2>${frostTot ? '🔥 Die Burg ist gefallen' : '⛄ Eisbart hat gewonnen'}</h2>
      <p>${frostTot ? 'Eisbart ist zwar geschmolzen, aber die Mauer hat nicht gehalten.' : 'Eisbart ist nicht geschmolzen – so verrät er euch nichts.'} Versuch ${versuche}.</p>
      <p class="hinweis">💡 ${XMAS_TIPPS[Math.min(versuche, XMAS_TIPPS.length) - 1]}</p>
      ${P.niederlagen ? `<p class="hinweis">😮‍💨 Frostberts Monster sind vom Angriff erschöpft: beim nächsten Versuch −${Math.round(schwaechung() * 100)} % Leben.</p>` : ''}
      <details class="mehr"><summary>📊 Wer hat wie viel Schaden gemacht?</summary>${bilanz}</details>`,
    [{ label: '🌇 Umbauen', cls: 'leise', fn: abendStart }, { label: '🔁 Sofort nochmal', fn: nachtStart }]);
  };

  // ⛄ Eisbart zeichnen (alle Trolle dieser Nacht sind Eisbart)
  MONSTER_BILD.troll = xmasSchneemann;
}

// Tipps nach einer Niederlage: erst allgemein, dann immer genauer (kein fertiger Bauplan – den kennt nur die Lehrkraft)
const XMAS_TIPPS = [
  'Gegen die Schwärme helfen 🪨 Katapulte (treffen ganze Gruppen). Eisbart heilt sich, solange er nicht brennt – Feuer machen 💣 Kanone und ☄️ Meteor (zielt ein Stück vor ihn). Ab dem 5. Turm wird jeder Turm teurer: wenige, kräftig ausgebaute Türme schlagen viele billige.',
  'Zaubert, sobald ein Zauber bereit ist: erst ❄️ Eisbombe auf eine Gruppe, dann ☄️ Meteor darauf – Feuer trifft Gefrorene stärker (Kombo). Baut die wichtigsten Türme bis Stufe 4 aus und verteilt die Talentpunkte.',
  'Schaut, wo die Monster durchkommen: Türme gehören in die Kurven nah am Weg, dort treffen sie am längsten. Ein 🧊 Eisturm vor euren stärksten Türmen hält die Gegner dort fest. Und prüft, ob jeder Turm wirklich ausgebaut ist, bevor ihr einen neuen kauft.',
];

// Maße und Phase wie in plastik.js: (0, 0) = Mitte, p = Schritt 0…1, hieb = 0…1 Zuschlagen
function xmasSchneemann(g, p, hieb) {
  const w = p * TAU, b = -Math.abs(Math.sin(w)) * 0.07;
  g.save(); g.translate(0, b); g.rotate(Math.sin(w) * 0.05 - hieb * 0.1);
  glied(g, '#8a5a34', 0.09, [-0.4, -0.2], [-0.92, -0.42 + Math.sin(w) * 0.06], [-1.12, -0.72]); glied(g, '#8a5a34', 0.07, [-0.92, -0.42 + Math.sin(w) * 0.06], [-1.2, -0.42]);
  kugel(g, 0, 0.42 - b, 0.68, 0.5, '#d4e6ff'); kugel(g, 0, -0.18, 0.5, 0.44, '#dcebff');
  for (const y of [-0.24, -0.02, 0.24]) kugel(g, 0.14, y, 0.06, 0.06, '#2a2440');
  g.save(); g.translate(0.38, -0.2); g.rotate(-hieb * 0.9); glied(g, '#8a5a34', 0.09, [0, 0], [0.5, -0.12 + Math.sin(w) * 0.06], [0.78, -0.42]); glied(g, '#8a5a34', 0.07, [0.5, -0.12 + Math.sin(w) * 0.06], [0.84, -0.1]); g.restore();
  kugel(g, 0.03, -0.72, 0.4, 0.36, '#e6f0ff');
  form(g, '#ee3a3a', [[-0.36, -0.52], [0, -0.34, 0.42, -0.52], [0.42, -0.38], [0, -0.2, -0.36, -0.38]]); form(g, '#ee3a3a', [[0.16, -0.36], [0.36, -0.38], [0.42 + Math.sin(w) * 0.05, 0.08], [0.2 + Math.sin(w) * 0.05, 0.1]]);   // Schal
  form(g, '#ff8c1a', [[0.12, -0.76], [0.62, -0.64], [0.12, -0.6]]);   // Möhre
  blick(g, -0.04, -0.82, 0.09, { boese: true, iris: '#2a6ad0', braue: '#4a5a90' }); blick(g, 0.26, -0.82, 0.08, { iris: '#2a6ad0' });
  for (const x of [-0.14, 0, 0.14, 0.26]) form(g, '#c8ecff', [[x - 0.06, -0.58], [x + 0.06, -0.58], [x, -0.3 - Math.abs(x - 0.06) * -0.3]]);   // Eiszapfen-Bart
  kugel(g, 0.02, -1.02, 0.48, 0.1, '#3a3f6a'); form(g, '#3a3f6a', [[-0.28, -1.02], [-0.32, -1.5], [0.02, -1.58, 0.36, -1.5], [0.32, -1.02]]); form(g, '#ee3a3a', [[-0.29, -1.08], [0.33, -1.08], [0.335, -1.2], [-0.3, -1.2]]);   // Hut
  g.restore();
}

function xmasZahlKarte(mauer) {
  karte(`<h2>⛄💧 Eisbart ist geschmolzen!</h2>
    <p>Die Burg hat gehalten${mauer ? ` (Mauer: ${mauer})` : ''}. Er verrät euch, was Frostbert ihm anvertraut hat:</p>
    <p class="lohn" style="font-size:1.6em">⭐ Eure Zahl für die Zahlenwand: ${XMAS.zahl()}</p>
    <p class="hinweis">Der Weihnachtsmann ist frei. 🎅</p>`, []);
}
