'use strict';
// --- 🎄 Weihnachts-Sonderaufgabe „Frostberts verschneite Straße“ (weihnachten.html, auch lk.html?weihnachten) ---------------
// Escape-Spiel LK 11 (Dezember 2026): EINE kleine Aufgabe, ≤ 5 Minuten für 3–4 Leute an einem Rechner.
// Lernziel: Schleife + Verzweigung – in jedem Haus mit is_hole() nachsehen und nur dann place().
// Feld-Regeln wie im Spiel (FELD.apply/sense/pruefe aus feld.js, Zeichen 'o' = offener Schornstein, 'm' = Geschenk drin,
// 'n' = Geschenk im Schnee), Python wie im Spiel (python.js). Kein Spielstand, kein localStorage, kein main.js.
// Drei Straßen mit verschiedenen Schornsteinen: Wer sich Straße A merkt (forward/place fest hingeschrieben), scheitert an B.

const W_ZUEGE = 80, W_DENKGRENZE = 400;
const W_SPRACHE = ['for', 'while', 'var', 'if', 'else', 'elif'];
const W_VORLAGE = '# Der Schlitten fliegt schon die Straße ab.\n# Ergänzt: In jedes Haus mit Schornstein ein Geschenk!\nfor i in range(8):\n    forward()\n';
// Haus 0 = Burgtor (Start), Häuser 1–8; o = Haus mit offenem Schornstein. Je Straße 3 Schornsteine = 3 Geschenke im Sack.
const W_STRASSEN = [
  { name: 'A', feld: '.o..o..o.' },
  { name: 'B', feld: '...oo...o' },
  { name: 'C', feld: '..o...oo.' },
];
const W_LAGE = (s) => ({ feld: [s.feld], x: 0, y: 0, dir: 'O', ziegel: (s.feld.match(/o/g) || []).length });
const W_TIPPS = [
  'Tipp 1: Der Schlitten soll in JEDEM Haus fragen, ob es einen Schornstein hat. Das gehört also in die Schleife, direkt nach forward(). Fragen geht mit if is_hole():',
  'Tipp 2: Unter forward() eine Zeile mit „if is_hole():“ (genauso weit eingerückt wie forward()), darunter „place()“ noch 4 Leerzeichen weiter eingerückt.',
];
const $w = (s) => document.querySelector(s);

// --- Simulation (wie BRUECKE/simuliere in tag.js, aber eigenständig) ---
const WSIM = { st: null, ev: [], zuege: 0, denk: 0, err: null, budget: false };
const W_BRUECKE = {
  act(kind, line) {
    if (WSIM.zuege >= W_ZUEGE) { WSIM.budget = true; return 'stop'; }
    WSIM.denk = 0;
    const ev = FELD.apply(WSIM.st, { kind, line });
    WSIM.ev.push(ev);
    WSIM.zuege++;
    return '';   // Fehler (Geschenk im Schnee) beenden den Flug nicht – man sieht alles, was passiert
  },
  sense(kind) { return FELD.sense(WSIM.st, kind); },
  say(text, line) { if (WSIM.ev.length < 500) WSIM.ev.push({ kind: 'print', text: String(text), line }); },
  tick(line) {
    if (++WSIM.denk <= W_DENKGRENZE) return false;
    WSIM.err = [line, 'Euer Programm denkt zu lange nach, ohne dass der Schlitten etwas tut. Steckt es in einer Endlosschleife?'];
    return true;
  },
};
function wSimuliere(strasse, src) {
  Object.assign(WSIM, { st: FELD.start(W_LAGE(strasse)), ev: [], zuege: 0, denk: 0, err: null, budget: false });
  const err = PY.run(src, W_SPRACHE) || WSIM.err;
  return { ev: WSIM.ev, err, budget: WSIM.budget, st: WSIM.st };
}

// Ergebnis einer Straße in Weihnachtssprache: [ok, Text]
function wBewerte(r, strasse, i) {
  const st = r.st;
  if (r.budget) return [false, `Der Schlitten hat über ${W_ZUEGE} Schritte gebraucht – läuft eure Schleife zu oft?`];
  if (r.err) return [false, `⚠️ Zeile ${r.err[0]}: ${r.err[1]}`];
  if (st.falsch) {
    return [false, `❄️ Straße ${strasse.name}: ${st.falsch === 1 ? 'Ein Geschenk liegt' : `${st.falsch} Geschenke liegen`} im Schnee – dort war kein Schornstein. `
      + 'Werft nur, wenn is_hole() True meldet: if is_hole(): …' + (i > 0 ? ' (Frostbert hat die Schornsteine gegenüber Straße A umgebaut.)' : '')];
  }
  if (st.gelegt < st.loecher) {
    let t = `Straße ${strasse.name}: erst ${st.gelegt} von ${st.loecher} Schornsteinen haben ein Geschenk.`;
    if (st.gelegt === 0 && !r.ev.some((e) => e.kind === 'place')) t += ' Der Schlitten wirft noch gar nichts ab – dafür gibt es place().';
    else if (st.x < st.w - 1) t += ' Der Schlitten ist nicht bis zum Ende der Straße geflogen.';
    if (i > 0) t += ` In Straße A hat es geklappt – aber Frostbert hat die Schornsteine umgebaut. Euer Code muss in jedem Haus mit is_hole() nachsehen.`;
    return [false, t];
  }
  return [true, `✅ Straße ${strasse.name}: alle ${st.loecher} Geschenke sind im Schornstein!`];
}

// Protokollzeile nach jedem Schritt
function wMeldung(st, ev) {
  if (ev.kind === 'forward') return ev.bump ? ['💥 Die Straße ist zu Ende – hier geht es nicht weiter (Schritt verschenkt).', 'leise'] : [`🛷 weiter zu Haus ${st.x}`, ''];
  if (ev.kind === 'place') {
    if (ev.leer) return ['🧺 Der Sack ist leer – es gibt nur so viele Geschenke, wie es Schornsteine gibt.', 'err'];
    if (ev.got) return [`🎁 Treffer! Geschenk im Schornstein (${st.gelegt}/${st.loecher})`, 'ok'];
    if (ev.doppelt) return ['🎁 Hier ist schon ein Geschenk drin – Wurf verschenkt.', 'leise'];
    return ['❄️ Kein Schornstein! Das Geschenk liegt jetzt im Schnee.', 'err'];
  }
  if (ev.kind === 'left' || ev.kind === 'right') return ['↪️ Der Schlitten dreht sich – die Straße geht aber nur geradeaus.', 'leise'];
  if (ev.kind === 'print') return [`💬 ${ev.text}`, 'leise'];
  return ['🤷 Das braucht ihr hier nicht – Schritt verschenkt.', 'leise'];
}

// --- Zeichnen: Nachthimmel, Schnee, 8 Häuser, Burgtor links, Frostbert rechts, Schlitten über dem Haus ---
const W_STERNE = Array.from({ length: 40 }, (_, i) => [(i * 137.5) % 1000, (i * 59) % 120, 1 + (i % 3) * 0.6]);
function wZeichne(st, sx) {
  const cv = $w('#bild'), g = cv.getContext('2d'), n = st.w, k = 100, W = (n + 1) * k, H = 270, boden = 225;
  if (cv.width !== W) cv.width = W;
  cv.height = H;
  const himmel = g.createLinearGradient(0, 0, 0, H);
  himmel.addColorStop(0, '#0a1430'); himmel.addColorStop(1, '#22346a');
  g.fillStyle = himmel; g.fillRect(0, 0, W, H);
  g.fillStyle = '#fff';
  for (const [x, y, r] of W_STERNE) { g.globalAlpha = 0.5 + r / 4; g.beginPath(); g.arc(x * W / 1000, y, r, 0, 7); g.fill(); }
  g.globalAlpha = 1;
  g.fillStyle = '#eef4ff'; g.fillRect(0, boden, W, H - boden);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let x = 0; x < n; x++) {
    const c = st.t[0][x], cx = x * k + k / 2;
    if (x === 0) { g.font = '62px system-ui'; g.fillText('🏰', cx, boden - 38); continue; }
    // Haus mit Schneedach
    const hx = x * k + 14, hb = k - 28, hy = boden - 62;
    g.fillStyle = x % 2 ? '#8a4b3a' : '#6d5a8a'; g.fillRect(hx, hy, hb, 62);
    g.fillStyle = '#ffe08a'; g.fillRect(hx + 12, hy + 16, 18, 16); g.fillRect(hx + hb - 30, hy + 16, 18, 16);
    g.fillStyle = '#4a2b1c'; g.fillRect(cx - 8, hy + 36, 16, 26);
    // Schornstein (nur o und m) – vor dem Dach, damit er aus dem Dach ragt
    if (c === 'o' || c === 'm') {
      g.fillStyle = '#9b3a2a'; g.fillRect(cx + 12, hy - 52, 16, 34);
      g.fillStyle = c === 'm' ? '#ffd84a' : '#111'; g.fillRect(cx + 13, hy - 54, 14, 5);
    }
    g.fillStyle = '#f7fbff'; g.beginPath(); g.moveTo(hx - 8, hy + 2); g.lineTo(cx, hy - 40); g.lineTo(hx + hb + 8, hy + 2); g.closePath(); g.fill();
    g.strokeStyle = '#b9c6e6'; g.lineWidth = 2; g.stroke();
    if (c === 'o' || c === 'm') { g.fillStyle = '#9b3a2a'; g.fillRect(cx + 12, hy - 30, 16, 12); }
    if (c === 'm') { g.font = '26px system-ui'; g.fillText('🎁', cx + 20, hy - 70); g.font = 'bold 18px system-ui'; g.fillStyle = '#5fd38d'; g.fillText('✓', cx - 18, hy - 50); }
    if (c === 'n') { g.font = '26px system-ui'; g.fillText('🎁', cx + 30, boden + 18); g.font = 'bold 18px system-ui'; g.fillStyle = '#ff6b6b'; g.fillText('✗', cx + 30, boden - 6); }
    g.font = '14px system-ui'; g.fillStyle = '#6c7aa6'; g.fillText(String(x), cx, boden + 34);
  }
  g.font = '58px system-ui'; g.fillText('👺', n * k + k / 2, boden - 32);   // Eiskobold Frostbert
  g.font = '13px system-ui'; g.fillStyle = '#cfd9ff'; g.fillText('Frostbert', n * k + k / 2, boden + 34);
  // Schlitten (sx = Position, auch zwischen zwei Häusern beim Fliegen)
  g.font = '44px system-ui'; g.fillText('🛷', sx * k + k / 2, 52);
  g.font = 'bold 15px system-ui'; g.fillStyle = '#ffd84a'; g.fillText(`🎁 im Sack: ${st.ziegel}`, k * 1.1, 18);
}

// --- Ablauf ---
let W_LAEUFT = false, W_TIPP = 0;
function wInfo(text, art = 'leise') { const m = $w('#meldung'); m.className = art; m.textContent = text; }
function wProto(text, art = '') {
  const p = $w('#protokoll'), d = document.createElement('div');
  d.className = art; d.textContent = text; p.appendChild(d); p.scrollTop = p.scrollHeight;
}
const wWarte = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function wFliege(from, to, st) {
  const t0 = performance.now(), dauer = 230;
  for (;;) {
    const p = Math.min(1, (performance.now() - t0) / dauer);
    wZeichne(st, from + (to - from) * p);
    if (p >= 1) return;
    await new Promise((ok) => requestAnimationFrame(ok));
  }
}

async function wLosfliegen() {
  if (W_LAEUFT || !PY.bereit) return;
  W_LAEUFT = true;
  $w('#losBtn').disabled = true;
  $w('#protokoll').innerHTML = '';
  const src = $w('#code').value;
  for (const [i, s] of W_STRASSEN.entries()) {
    const r = wSimuliere(s, src);
    $w('#strassenName').textContent = `🏘️ Straße ${s.name} (${i + 1} von ${W_STRASSEN.length})`;
    if (r.err && !r.ev.length) {   // Schreibfehler: gar nicht erst losfliegen
      wInfo(`⚠️ Zeile ${r.err[0]}: ${r.err[1]}`, 'err');
      wProto(`⚠️ Python meldet in Zeile ${r.err[0]}: ${r.err[1]}`, 'err');
      break;
    }
    wInfo(`▶ Der Schlitten fliegt über Straße ${s.name} …`, 'leise');
    wProto(`— Straße ${s.name} —`, 'leise');
    const st = FELD.start(W_LAGE(s));
    wZeichne(st, st.x);
    await wWarte(350);
    for (const e of r.ev) {
      const von = st.x, ev = e.kind === 'print' ? e : FELD.apply(st, { kind: e.kind, line: e.line });
      const [text, art] = wMeldung(st, ev);
      wProto(text, art);
      if (ev.kind === 'forward' && !ev.bump) await wFliege(von, st.x, st);
      else { wZeichne(st, st.x); await wWarte(ev.kind === 'place' ? 380 : 200); }
    }
    const [ok, text] = wBewerte(r, s, i);
    wProto(text, ok ? 'ok' : 'err');
    if (!ok) { wInfo(text, 'err'); break; }
    wInfo(text, 'ok');
    if (i === W_STRASSEN.length - 1) {
      wInfo('🎄 Alle drei Straßen beliefert – Frostbert stampft vor Wut. Geschafft!', 'ok');
      const z = $w('#zahl');
      z.textContent = `⭐ Eure Zahl für die Zahlenwand: ${String(0b101 ^ 0b001)}`;
      z.classList.remove('hidden');
      z.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else await wWarte(700);
  }
  $w('#losBtn').disabled = false;
  $w('#losBtn').textContent = '▶ Nochmal losfliegen';
  W_LAEUFT = false;
}

// Textfeld: Tab = 4 Leerzeichen, Enter übernimmt die Einrückung (nach „:“ 4 mehr)
function wEditorTasten(e) {
  const ta = e.target, a = ta.selectionStart, b = ta.selectionEnd, v = ta.value;
  const setze = (text) => { ta.value = v.slice(0, a) + text + v.slice(b); ta.selectionStart = ta.selectionEnd = a + text.length; };
  if (e.key === 'Tab' && !e.shiftKey) { e.preventDefault(); setze('    '); }
  else if (e.key === 'Enter') {
    const zeile = v.slice(v.lastIndexOf('\n', a - 1) + 1, a), ein = zeile.match(/^ */)[0];
    e.preventDefault();
    setze('\n' + ein + (/:\s*$/.test(zeile) ? '    ' : ''));
  }
}

function wStart() {
  const ta = $w('#code');
  ta.value = W_VORLAGE;
  ta.addEventListener('keydown', wEditorTasten);
  wZeichne(FELD.start(W_LAGE(W_STRASSEN[0])), 0);
  $w('#losBtn').onclick = wLosfliegen;
  $w('#tippBtn').onclick = () => {
    const t = $w('#tipp');
    t.classList.remove('hidden');
    t.textContent = W_TIPPS.slice(0, W_TIPP + 1).join('\n\n');
    t.style.whiteSpace = 'pre-line';
    wInfo(W_TIPP < W_TIPPS.length - 1 ? `💡 Tipp ${W_TIPP + 1} von ${W_TIPPS.length} steht unter den Knöpfen.` : `💡 Das war der letzte Tipp (${W_TIPPS.length} von ${W_TIPPS.length}).`, 'leise');
    W_TIPP = Math.min(W_TIPP + 1, W_TIPPS.length - 1);
  };
  $w('#vorlageBtn').onclick = () => {
    if (W_LAEUFT) return;
    ta.value = W_VORLAGE;
    wInfo('↺ Der Code steht wieder auf dem Anfang.', 'leise');
  };
  initPython(W_BRUECKE).then(() => {
    if (PY.bereit) {
      $w('#losBtn').disabled = false;
      $w('#losBtn').textContent = '▶ Losfliegen';
      wInfo('✅ Python ist bereit. Ergänzt den Code und klickt auf ▶ Losfliegen.', 'leise');
    } else wInfo('⚠️ Python ließ sich nicht laden. Seite neu laden (F5) – oder Bescheid geben.', 'err');
  });
}
wStart();
