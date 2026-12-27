'use strict';
// --- 🌙 Die Nacht: Tower Defense mit Portalen, festen Wellen, ohne Zufall ---------------
// Feste Schritte von DT Sekunden: Vorschau (simNacht) und Live-Nacht rechnen genau gleich.

const DT = 0.05;
// 🔥 So viele brennende Felder wirken höchstens gleichzeitig auf ein Monster (die stärksten zuerst). Vorher zählte jedes Feld voll:
// Steinregen und schnelle Katapulte stapelten sie, und kein Ruhm der Welt machte die Nacht noch schwer (gemessen 2026-12-27).
const FEUER_STAPEL = 3;
for (const p of PORTALE) {
  p.len = 0;
  for (let i = 1; i < p.weg.length; i++) p.len += Math.hypot(p.weg[i][0] - p.weg[i - 1][0], p.weg[i][1] - p.weg[i - 1][1]);
}
const portal = (id) => PORTALE.find((p) => p.id === id) || PORTALE[0];   // nur noch ein Portal: alle Wellen kommen dort heraus
const portalOffen = (p, n) => p.ab <= n;

function wegPunkt(p, d) {
  let rest = d;
  for (let i = 1; i < p.weg.length; i++) {
    const [ax, ay] = p.weg[i - 1], [bx, by] = p.weg[i], l = Math.hypot(bx - ax, by - ay);
    if (rest <= l) return { x: ax + (bx - ax) * rest / l, y: ay + (by - ay) * rest / l };
    rest -= l;
  }
  const e = p.weg[p.weg.length - 1];
  return { x: e[0], y: e[1] };
}

const turmWerte = (tw) => tw.w;
const turmArt = (tw) => (tw.burg ? 'magie' : TUERME[tw.art].art);
const HELD = { x: 14.25, y: 5 };   // auf dem Torturm mitten auf der Mauer, das Tor führt unter ihm durch (Nutzerwunsch)

// 🪄 Zauber des Helden (v11, 2026-12-27, Nutzerwunsch: „der Held kann nur gezielt Dinge machen – Eisbombe, Meteor …“):
// Der Held greift nicht mehr von selbst an. Jeder Zauber ist stark, wird von Hand gewirkt und lädt dann nach (cd in s).
// ziel = man tippt ins Feld, wohin (r = Umkreis dort, reich = so weit wirft der Held); k = Kürzel der Talent-Schlüssel (met_cd, eb_dauer …)
const ZAUBER = {
  meteor: { ico: '☄️', name: 'Meteor', cd: 12, reich: 10, r: 1.4, ziel: true, k: 'met' },
  eisbombe: { ico: '❄️', name: 'Eisbombe', cd: 14, reich: 10, r: 1.5, ziel: true, k: 'eb' },
  kettenblitz: { ico: '🌩️', name: 'Kettenblitz', cd: 10, reich: 10, r: 0.8, ziel: true, k: 'kb' },
  schutz: { ico: '🛡️', name: 'Schild', cd: 20, reich: 99, k: 'sz' },
  pfeilregen: { ico: '🏹', name: 'Pfeilregen', cd: 12, reich: 10, r: 1.5, ziel: true, k: 'pr' },
  fluch: { ico: '🧿', name: 'Fluch', cd: 14, reich: 10, r: 1.9, ziel: true, k: 'fl' },
  // ✦ aus einem Wunder im Talentnetz bzw. 🏅 aus den Abzeichen-Schätzen (abzeichen.js) – brauchen keinen Zauberplatz
  riesenglocke: { ico: '🔔', name: 'Riesenglocke', cd: 30, reich: 99, k: 'rg' },
  ruebenregen: { ico: '🥕', name: 'Rübenregen', cd: 18, reich: 12, r: 1.8, ziel: true, k: 'rr' },
  sternenfall: { ico: '🌠', name: 'Sternenfall', cd: 24, reich: 99, k: 'sf' },
};
let METEOR_DMG = 34, SCHILD = 5;   // let: im Test-Tab zum Messen
const METEOR_FALL = 0.9;   // der Meteor braucht so viele s bis zum Einschlag – man zielt ein Stück VOR die Monster
const EIS_DAUER = 2, SALVEN = 5, SALVEN_TAKT = 0.35, FLUCH_DAUER = 5;
const FLUCH_DMG = 0.15;   // so viel mehr Schaden nimmt, wer verflucht ist (dazu T.fluch_dmg)
// Zauber wirkt man immer selbst (kein 🤖 Auto, Nutzerwunsch 2026-12-27). Nur Vorschau und Balance-Bot zaubern von selbst:
// ZAUBER_SIM = um so viel länger brauchen sie zwischen zwei Zaubern (balance.js stellt es je Spielertyp ein)
let ZAUBER_SIM = 1.5;
// 2026-11-15: spät machte nur der Feuerball Schaden – Zauber treffen darum zusätzlich einen festen Anteil der max. Leben
const ZAUBER_PROZ = { meteor: 0.03, kettenblitz: 0.015, eisbombe: 0.005, pfeilregen: 0.006 };
const MORGEN_AB = 100;   // 🌅 hat eine Welle alles geschickt und dauert schon so viele Sekunden, ziehen sich die letzten Monster zurück (nachtSchritt)

// 🔗 Kombo ausgelöst: große Schrift über dem Gegner (je Kombo höchstens alle pause s, damit es nicht flimmert).
// In der echten Nacht (N.live) wird sie beim ersten Mal entdeckt und kommt ins 📖 Kombo-Buch.
function kombo(N, id, x, y, pause = 2.5) {
  const k = komboById(id);
  // Dieselbe Kraft kann auch aus einem Talent kommen (Blitzableiter, ✧ Funde) – dann ist es keine Kombo
  if (N.kombosAn && !N.kombosAn.has(id)) return;
  if (N.live && !P.kombos.includes(id)) {
    P.kombos.push(id);
    PROFIL.kombos.push(id);   // gilt für alle Burgen
    profilSpeichern();
    speichern();
    (N.neueKombos ||= []).push(id);   // Hilfskarte, sobald gerade keine andere offen ist (nachtFrame)
    // höchstens eine Ansage auf einmal (sonst verdecken mehrere das Feld) – alle stehen auf der Karte in der Wellenpause
    if (!N.fx.some((f) => f.neueKombo)) N.fx.push({ typ: 'ansage', neueKombo: true, t: 2.8, text: `🔗 Neue Kombo: ${k.name}!` });
  }
  N.komboUhr = N.komboUhr || {};
  if ((N.komboUhr[id] ?? -99) > N.t - pause) return;
  N.komboUhr[id] = N.t;
  // Keine Schrift mehr bei jedem Auslösen (Nutzer: „nach Nacht 30 sieht man es nur durch den Text“).
  // Stattdessen lädt jede Kombo die 🔗 Kombo-Leiste; ist sie voll, kommt EIN großer Kombo-Ausbruch.
  if (N.ausbruch) return;   // gerade einer bereit: nicht weiter laden
  (N.komboZahl ||= {})[id] = (N.komboZahl[id] || 0) + 1;
  N.komboLadung = (N.komboLadung || 0) + 1 + (N.T.kombo_laden || 0);   // 🔋 Kombo-Leiste lädt schneller
  if (N.komboLadung >= KOMBO_LADUNG && N.t - (N.ausbruchZeit ?? -99) >= AUSBRUCH_ALLE) ausbruchBereit(N);
}
// 🔗 Kombo-Ausbruch (2026-11-13): selten, aber groß. Die Kombo, die seit dem letzten Ausbruch am häufigsten
// ausgelöst hat, entlädt sich über der größten Gruppe – mit den Kräften aller ihrer Richtungen.
// Live erscheint dort zuerst ein ✨ Funke: antippen = stärker (×1,5); sonst bricht er nach 3 s von selbst los.
// Vorschau und Bot: sofort, ohne Bonus.
const KOMBO_LADUNG = 14, AUSBRUCH_ALLE = 16, FUNKE_DAUER = 4.5, AUSBRUCH_R = 3.2;
// 🐉 Bosse am Tor (Nutzerwunsch 2026-11-15: „ein Drache mit voller HP an der Mauer macht festen Schaden und verschwindet –
// das ist nie gefährlich“): 👑 Anführer und 🐉 Drache bleiben am Tor und schlagen alle BOSS_TAKT s mit festem Schaden zu,
// bis sie besiegt sind oder die Mauer fällt. Kleine Monster wie bisher: einmal Schaden, dann sind sie durch.
const BOSS_TAKT = 3;
const bossSchlag = (e) => Math.max(1, Math.ceil(GEGNER[e.g].schaden * (e.chef ? 3 : 1) / 3));   // ⅓ des alten Einmal-Schadens, dafür immer wieder
const ausbruchDmg = (N) => 24 + 6 * N.n;   // Spieltest: 16 + 4n war kaum zu spüren (Funkenregen machte mehr)
function ausbruchBereit(N) {
  const zahl = N.komboZahl || {}, id = Object.keys(zahl).sort((a, b) => zahl[b] - zahl[a])[0];
  N.komboZahl = {}; N.komboLadung = 0;
  const ziel = groessteGruppe(N, AUSBRUCH_R * 0.6);
  if (!id || !ziel) return;
  const x = Math.max(0.8, Math.min(NFELD.w - 1.5, ziel.x)), y = Math.max(0.8, Math.min(NFELD.h - 0.5, ziel.y));
  if (!N.live) { komboAusbruch(N, { id, x, y }, 1); return; }
  const t = FUNKE_DAUER * nachtTempo;   // 3 echte Sekunden, auch bei ⏩ 2× oder 4×
  N.ausbruch = true;
  N.funke = { x, y, t, max: t, id };
  if (!PROFIL.funkeGesehen) { PROFIL.funkeGesehen = true; profilSpeichern(); N.fx.push({ typ: 'ansage', t: 2.6, text: '✨ Kombo-Ausbruch! Antippen = stärker!' }); }
}
function funkeSchritt(N) {
  if (N.funke && (N.funke.t -= DT) <= 0) { const f = N.funke; N.funke = null; komboAusbruch(N, f, 1); }
}
function funkeZuenden(N) { const f = N.funke; N.funke = null; komboAusbruch(N, f, 1.5); }
function komboAusbruch(N, f, mal) {
  const k = komboById(f.id), r = AUSBRUCH_R * (1 + (N.T.zauber_flaeche || 0)), dmg = ausbruchDmg(N) * mal * (1 + (N.T.kombo_kraft || 0));
  N.ausbruch = false; N.ausbruchZeit = N.t;
  for (const o of nahe(N, f.x, f.y, r)) {
    treffe(N, o, dmg, 'magie', 'funke');
    for (const t of k.paar) {
      if (t === 0) brennen(o, 3, 3 + N.n * 0.15);                      // 🔥 brennt
      if (t === 1) { betaeube(o, 1.6, true); o.eis = true; }           // ❄️ friert ein
      if (t === 2) { betaeube(o, 0.8); treffe(N, o, dmg * 0.3, 'blitz', 'funke'); }   // ⚡ Schlag
      if (t === 4) treffe(N, o, dmg * 0.4, 'pfeil', 'funke', true);   // 🏹 noch ein Treffer
      if (t === 5) o.fluch = Math.max(o.fluch || 0, 4);               // 🧿 verflucht
    }
  }
  if (k.paar.includes(3)) N.schild += 3;                              // 🛡️ Schild auf die Mauer
  const farben = k.paar.map((t) => THEMEN[t].farbe);
  N.fx.push({ typ: 'ausbruch', x: f.x, y: f.y, r, t: 1.4, farben, ico: k.ico, text: `${k.name.toUpperCase()}!`, stark: mal > 1 });
  if (N.live) N.wackeln = Math.max(N.wackeln || 0, mal > 1 ? 0.45 : 0.3);
}

// 🔗 Hilfskarte zu einer neu entdeckten Kombo (die Nacht steht, solange sie offen ist). Beim allerersten Mal mit Erklärung.
function komboKarte(id, mehr = []) {   // mehr = weitere neue Kombos derselben Pause (eine Karte statt vieler)
  const k = komboById(id), dreier = k.paar.length === 3, erste = !PROFIL.komboErklaert;
  PROFIL.komboErklaert = true;
  profilSpeichern();
  P.gesehen.kombo = true;   // steht danach im Heft unter „So funktioniert das Spiel“
  karte(`<h2>🔗 Neue Kombo entdeckt!</h2>
    ${erste ? '<p>Zwei Zauber verschiedener Richtungen wirken zusammen als <b>Kombo</b> – von selbst und kostenlos.</p>' : ''}
    <div class="kkarte da an"><div class="kpaar">${k.paar.map((t) => `${THEMEN[t].ico} ${THEMEN[t].name}`).join(' + ')}${dreier ? ' · Dreier-Kombo' : ''}</div>
      <div class="kname">${k.ico} ${esc(k.name)}</div><div class="ktext">${esc(k.text)}</div></div>
    ${mehr.length ? `<p><b>Außerdem neu:</b> ${mehr.map(komboById).filter(Boolean).map((m) => `${m.ico} ${esc(m.name)}`).join(', ')}</p>` : ''}
    <p class="hinweis">Nachlesen kannst du sie jederzeit im 📖 Kombo-Buch (✨ Talente → Kombo-Buch). ${P.kombos.length} von ${KOMBO.length + DREIER.length} entdeckt.</p>`,
  [{ label: 'Weiter kämpfen!' }]);
}
// Abklingzeit und Umkreis eines Zaubers mit allen Talenten (auch für Zielkreis und Zauberblatt)
const zauberCd = (T, name) => ZAUBER[name].cd * Math.max(0.3, 1 - (T[`${ZAUBER[name].k}_cd`] || 0) - (T.cd_alle || 0));
const zauberR = (T, name) => (ZAUBER[name].r || 0) * (1 + (T[`${ZAUBER[name].k}_flaeche`] || 0) + (T.zauber_flaeche || 0));
const zauberReich = (T, name) => ZAUBER[name].reich + (T.zauber_reich || 0);
const istGross = (id) => GEGNER[id].boss || id === 'troll';   // für Bossjäger: Bosse und Trolle

// Querfeldein: vom Portal in einem leichten Bogen direkt zum Tor. Der Bogen hängt von der Nummer des Gegners ab
// (fest, kein Zufall), so kommen sie aus verschiedenen Richtungen.
function querWeg(p, id) {
  const [sx, sy] = p.weg[0], [gx, gy] = [BURG.tor.x, BURG.y];
  const dx = gx - sx, dy = gy - sy, l = Math.hypot(dx, dy), seite = (((id * 37) % 7) - 3) * 0.7;
  const mx = (sx + gx) / 2 - (dy / l) * seite, my = Math.max(0.3, Math.min(NFELD.h - 0.7, (sy + gy) / 2 + (dx / l) * seite));
  const weg = [[sx, sy], [mx, my], [gx - 1.2, gy + seite * 0.15], [gx, gy]];
  let len = 0;
  for (let i = 1; i < weg.length; i++) len += Math.hypot(weg[i][0] - weg[i - 1][0], weg[i][1] - weg[i - 1][1]);
  return { id: p.id, name: p.name, weg, len };
}
// 🦇 Flieger: fast Luftlinie vom Portal zum Tor (fester kleiner Versatz je Monster, damit sie nicht auf einer Linie fliegen)
function flugWeg(p, id) {
  const [sx, sy] = p.weg[0], [gx, gy] = [BURG.tor.x, BURG.y], seite = (((id * 53) % 9) - 4) * 0.35;
  const dx = gx - sx, dy = gy - sy, l = Math.hypot(dx, dy);
  const mx = (sx + gx) / 2 - (dy / l) * seite, my = Math.max(0.4, Math.min(NFELD.h - 0.6, (sy + gy) / 2 + (dx / l) * seite));
  const weg = [[sx, sy], [mx, my], [gx, gy]];
  return { id: p.id, name: p.name, weg, len: Math.hypot(mx - sx, my - sy) + Math.hypot(gx - mx, gy - my) };
}
// Am Boden = erreichbar für Katapult, Erdbeben, Boden-Feuer und Torwache. Flieger nur, solange sie betäubt/eingefroren
// sind oder gerade weggepustet wurden (e.unten, Sturmturm/Rückstoß) – Nutzeridee 2026-11-13.
const fliegt = (e) => !!GEGNER[e.g].fliegt;
const amBoden = (e) => !GEGNER[e.g].fliegt || e.stun > 0 || e.unten > 0;
const FLIEGER_UNTEN = 1.5;   // so lange liegt ein weggepusteter Flieger am Boden
// Spieltest 2026-11-13: der Eisturm half gegen Greife nicht. Jetzt holt jeder Eistreffer Flieger kurz zu Boden, Blitze kürzer.
const EIS_UNTEN = 1.2, BLITZ_UNTEN = 0.5;
const DRACHE_MUEDE = 0.55;   // 🐉 Tempo des Drachen kurz vor dem Verpuffen (Anteil des vollen Tempos)

// Eine Nacht = 2 Wellen. Ist Welle 1 ganz besiegt, gibt es den Wellenbonus (welleXp) und eine Verschnaufpause:
// Level-up, Talente verteilen, bauen – Welle 2 startet erst auf Knopfdruck (in der Vorschau sofort).
// Bauen, Ausbauen und Talente gehen auch sonst jederzeit – solange ein Blatt offen ist, steht die Nacht still.
const WELLE_ATEM = 1.5;
const welleXp = (n) => 4 + 2 * n;   // Bonus für jede gehaltene Welle
// 🪙 Volles Kopfgeld erst, wenn alle Hauptaufgaben der Burg gelöst sind
const alleAufgabenGeloest = () => burgHoefe().filter((h) => !h.knobel).every((h) => P.hoefe[h.id]?.fertig);
const nachtGoldJe = () => NACHT_GOLD * (ENDLOS ? ENDLOS_GOLD : alleAufgabenGeloest() ? 1 : NACHT_GOLD_OFFEN);   // ♾️ Endlos-Modus: Kopfgeld finanziert alles
// Gold gutschreiben: N.gold zählt mit Nachkomma; live geht jede volle Münze sofort aufs Konto (für die Wellenpause),
// P.nachtVorschuss merkt sich das – wird die Nacht abgebrochen, wird es wieder abgezogen (sonst ließe sich Welle 1 wiederholen)
function nachtGold(N, g, x, y) {
  const vorher = Math.floor(N.gold);
  N.gold += g;
  const d = Math.floor(N.gold) - vorher;
  if (!d || !N.live) return;
  P.gold += d; P.nachtVorschuss = (P.nachtVorschuss || 0) + d; N.goldGezahlt += d;
  hud();
  if (x !== undefined) N.fx.push({ typ: 'text', x, y: y - 0.2, text: `+${d} 🪙`, farbe: '#ffd84a', t: 1.1 });
}
function nachtZustand(n) {
  // Nach Niederlagen sind die Monster dieser Nacht schwächer (schwaechung in data.js)
  // ⭐ Ruhm: stärkere Monster, dafür mehr XP, Kopfgeld und Beute (data.js). In der Kampagne höchstens ×RUHM_KAMPAGNE_MAX
  // (Nutzer 2026-11-15: „im Endlosspiel darf es eng werden, in der Kampagne nicht“)
  const rf = n <= KAMPAGNE ? Math.min(RUHM_KAMPAGNE_MAX, ruhmFaktor()) : ruhmFaktor();
  const ruhmTempo = n <= KAMPAGNE || ENDLOS ? 1 : Math.min(RUHM_TEMPO_MAX, 1 + RUHM_TEMPO * ruhm() + RUHM_TEMPO_STEIL * Math.max(0, ruhm() - RUHM_STEIL_AB));
  const schwach = (n === P.nacht ? 1 - schwaechung() : 1) * schwierig().leben * rf;   // ⚔️ Schwierigkeit (data.js)
  const wellen = wellenFuer(n).map((gruppen) => {
    const spawns = [];
    for (const g of gruppen) for (let i = 0; i < g.n; i++) spawns.push({ t: g.t + i * g.ab, p: g.p, g: g.g, mehr: (g.mehr || 1) * schwach, chef: g.chef });
    return spawns.sort((a, b) => a.t - b.t);
  });
  const N = { n, t: 0, wt: 0, hp: 0, max: 0, wellen, welle: 0, spawns: wellen[0], si: 0, nr: 0, feinde: [], fx: [], feuer: [], tuerme: [], soldaten: [], meteore: [], regen: [],
    zauber: [], schaden: {}, besiegt: 0, xp: 0, uhr: {}, ende: null, luecke: 0, halt: false, spaeher: spaeherAktiv(),
    gold: 0, goldGezahlt: 0, goldJe: nachtGoldJe() * ruhmLohn(), ruhm: ruhmLohn(), ruhmLeben: rf, anteil: anteilFaktor(rf), elite: { anteil: ENDLOS || n <= KAMPAGNE ? 0 : eliteAnteil(), art: ELITE_ARTEN[n % ELITE_ARTEN.length] }, ruhmTempo,
    levelStart: heldLevel().level };   // XP kommen schon in der Pause aufs Konto – die Ergebniskarte vergleicht mit dem Level vom Nachtbeginn
  // 🎯 Erzfeind (Wegknoten): die häufigste Monsterart dieser Nacht
  const zahl = {};
  for (const w of wellen) for (const s of w) zahl[s.g] = (zahl[s.g] || 0) + 1;
  N.erzfeind = Object.entries(zahl).sort((a, b) => b[1] - a[1])[0]?.[0];
  nachtAufstellen(N, true);
  N.goldJe *= 1 + (N.T.kopfgeld || 0);   // 🪙 Meisterschaft Kopfgeldjäger
  N.komboLadung = P.komboLadung || 0;    // 🔗 die Kombo-Leiste lädt über die Nächte weiter (Spieltest: mit 1–2 Kombos kam sonst nie ein Ausbruch)
  return N;
}

// Türme, Held, Zauber, Torwache und Mauer aus dem Spielstand aufstellen – zu Beginn und nach jedem Bauen/Lernen
// in der Nacht (Abklingzeiten und verwundete Soldaten bleiben erhalten)
// Talente auf die Werte eines Turms rechnen: für alle Türme (turm_…) und je Turmart (pfeil_…, katapult_… – talente.js)
function turmTalente(w, art, T, mehr = 0) {
  const t = (k) => T[`${art}_${k}`] || 0, stark = Math.max(0.2, 1 + (T.turm_dmg || 0) + t('dmg') + mehr);
  w.dmg *= stark;
  w.takt /= Math.max(0.5, 1 + (T.turm_tempo || 0) + t('tempo'));
  w.reich += (T.turm_reich || 0) + t('reich');
  if (w.flaeche) w.flaeche += t('flaeche');
  if (t('stun')) w.stun = (w.stun || 0) + t('stun');
  if (t('feuer')) w.feuer = (w.feuer || 0) + t('feuer');
  if (art === 'pfeil') { w.pfeile += Math.floor(t('pfeile')); if (T.pfeil_wucht) { w.wucht = T.pfeil_wucht; w.durchschlag = true; } }
  if (art === 'katapult') { w.steine = (w.steine || 1) + Math.floor(t('steine')); if (T.katapult_nah) w.mindest = 0; }
  if (art === 'blitz') w.kette += Math.floor(t('kette'));
  if (art === 'gift') { w.gift *= stark; w.giftProz *= stark; w.giftMax += Math.floor(t('max')); w.giftDauer += t('dauer'); }
  return w;
}
function nachtAufstellen(N, erstes) {
  const T = talentWerte(), alt = N.tuerme, lieb = T.lieb_turm ? lieblingsturm() : null;
  // 🎪 Bunte Truppe: je verschiedener Turmart schießen alle schneller · 💰 Kriegskasse: gespartes Gold macht Türme stärker
  if (T.bunt) T.turm_tempo = (T.turm_tempo || 0) + T.bunt * new Set(Object.values(P.tuerme).map((t) => t.art)).size;
  if (T.kriegskasse) { if (erstes || N.kasse === undefined) N.kasse = Math.min(0.2, Math.floor(P.gold / 100) * T.kriegskasse); T.turm_dmg = (T.turm_dmg || 0) + N.kasse; }
  const tuerme = Object.entries(P.tuerme).map(([s, tw]) => {
    const w = turmWerteAus(tw.art, tw.wahl, tw.vet);
    turmTalente(w, tw.art, T, tw.art === lieb ? T.lieb_turm : 0);
    const vorher = alt.find((t) => t.slot === +s);
    return { slot: +s, x: tw.x, y: tw.y, art: tw.art, wahl: [...tw.wahl], vet: tw.vet || 0, w, cd: vorher ? vorher.cd : 0.3, schuss: vorher ? vorher.schuss : 0, uhr: vorher?.uhr };
  });
  // 📊 Für die Schadensbilanz merken, welche Turmart wo stand. Wurde in der Pause verkauft und etwas anderes gebaut,
  // bekommt der alte Turm einen eigenen Eintrag („2~pfeil“), damit sein Schaden nicht dem neuen zugeschrieben wird.
  N.turmArt = N.turmArt || {};
  for (const t of tuerme) {
    const s = String(t.slot), vor = N.turmArt[s];
    if (vor && vor !== t.art && N.schaden?.[s]) { N.schaden[`${s}~${vor}`] = (N.schaden[`${s}~${vor}`] || 0) + N.schaden[s]; delete N.schaden[s]; N.turmArt[`${s}~${vor}`] = vor; }
    N.turmArt[s] = t.art;
  }
  // 🧙 Der Held steht auf der Mauer und wirkt nur Zauber. Level-Kraft (data.js HELD_JE_LEVEL) macht sie stärker.
  const lk = 1 + HELD_JE_LEVEL * (heldLevel().level - 1);
  T.alle_dmg = (1 + (T.alle_dmg || 0)) * lk - 1;
  const held = { burg: true, ...HELD, anim: 0 };
  // 🌿 Uralter Baum: kämpft neben der Burg wie ein starker Turm
  if (T.baum) tuerme.push({ burg: true, quelle: 'baum', x: BURG.x - 1.3, y: BURG.y + 1.5, cd: 0.3, w: { dmg: 10, reich: 3.6, takt: 1.0 } });
  // 🦉 Wächtereule (Wunder): kreist über der Burg, trifft überall (auch im Portal-Nebel), wächst mit dem Level
  if (T.eule) tuerme.push({ burg: true, quelle: 'eule', x: BURG.x - 1, y: BURG.y - 2, cd: 0.5, w: { dmg: 6 * lk * T.eule, reich: 99, takt: 1.6 } });
  // 🐲 Drachling (⭐ Abzeichen-Schatz): kleiner Drache über dem Tor, spuckt schnell Feuer auf alles in der Nähe des Tors
  if (T.drachling) tuerme.push({ burg: true, quelle: 'drachling', x: BURG.x - 1, y: BURG.y + 2, cd: 0.7, w: { dmg: 4.8 * lk * T.drachling, reich: 7, takt: 0.9 } });
  const max = mauerMax();   // karte.js – dieselbe Zahl wie im Abendpanel
  N.hp = erstes ? max : Math.min(max, N.hp + Math.max(0, max - N.max));
  N.max = max;
  N.zauber = T.zauber.map((name) => { const z = N.zauber.find((o) => o.name === name); return { name, t: z?.t ?? 1.5, vorrat: z?.vorrat ?? 0, echo: z?.echo || 0, ort: z?.ort }; });
  // 🛡️ Torwache: wer schon kämpft, bleibt mit seinen Wunden; ein Ausbau gibt die neuen Werte dazu
  const w = WACHE[P.wache], alteS = N.soldaten || [];
  N.soldaten = WACHE_POSTEN.slice(0, w.n).map(([x, y], i) => {
    const s = alteS.find((o) => o.id === i);
    if (s) return Object.assign(s, { hp: Math.min(w.hp, s.hp + Math.max(0, w.hp - s.max)), max: w.hp, dmg: w.dmg });
    return { id: i, px: x, py: y, x, y, hp: w.hp, max: w.hp, dmg: w.dmg, ziel: null, tot: 0, schlag: 0 };
  });
  if (erstes) { N.schild = T.schild || 0; N.wiedergeburt = !!T.wiedergeburt; }
  N.kuppel = !!T.kuppel && !N.kuppelWeg;   // 🌈 Schutzkuppel: einmal pro Nacht
  Object.assign(N, { T, held, tuerme, kombosAn: new Set(kombosAktiv().map((k) => k.id)) });
}

function naechsteWelle(N) {
  N.welle++;
  N.spawns = N.wellen[N.welle];
  N.si = 0; N.wt = 0; N.luecke = 0;
  N.fx = N.fx.filter((f) => f.typ !== 'ansage');   // „Welle gehalten“ aus der Pause nicht unter dem neuen Banner liegen lassen
  const gross = N.welle === N.wellen.length - 1;
  // großes Banner wie bei Kingdom Rush: fährt von links herein
  if (N.wellen.length === 1) {   // 📋 kurze Nacht (eine Welle): kein „Welle 1 von 1“
    N.fx.push({ typ: 'ansage', banner: true, t: 2.6, text: `🌙 Nacht ${N.n} beginnt`, unter: N.spawns.some((g) => g.chef) ? 'Am Ende kommt der 👑 Anführer!' : '' });
    return;
  }
  N.fx.push({ typ: 'ansage', banner: true, t: 2.6, text: `${gross ? '👑' : '⚔️'} Welle ${N.welle + 1} von ${N.wellen.length}`,
    unter: gross ? 'Der Anführer kommt!' : N.welle === 0 ? `Nacht ${N.n} beginnt` : '' });
}

// 🛡️ Soldaten: suchen sich einen Gegner nahe ihrem Posten, halten ihn fest und kämpfen
function wacheSchritt(N) {
  for (const s of N.soldaten) {
    if (s.tot > 0) {
      if ((s.tot -= DT) <= 0) Object.assign(s, { x: s.px, y: s.py, hp: s.max, ziel: null });
      continue;
    }
    if (s.ziel && (s.ziel.hp <= 0 || s.ziel.amTor || !amBoden(s.ziel))) { s.ziel.gehalten = null; s.ziel = null; }   // 🦇 Flieger hebt wieder ab
    if (!s.ziel) {
      let best = null, bd = 1.6;
      for (const e of N.feinde) {
        const d = Math.hypot(e.x - s.px, e.y - s.py);
        if (e.hp > 0 && !e.gehalten && amBoden(e) && d < bd) { best = e; bd = d; }
      }
      if (best) { s.ziel = best; best.gehalten = s; }
    }
    const zx = s.ziel ? s.ziel.x : s.px, zy = s.ziel ? s.ziel.y : s.py, d = Math.hypot(zx - s.x, zy - s.y);
    if (d > (s.ziel ? 0.42 : 0.05)) {
      const v = Math.min(d, 2.6 * DT);
      s.x += ((zx - s.x) / d) * v; s.y += ((zy - s.y) / d) * v;
    } else if (s.ziel) {
      // Nahkampf: beide verlieren Leben (🥷 Schattenwache: doppelter Schaden und Fluch, 🏮 Laternenwache: Brand und Fluch)
      const e = s.ziel, T = N.T;
      treffe(N, e, s.dmg * (T.schattenwache ? 2 : 1) * DT, 'stein', 'wache', false, true);
      if (T.schattenwache) { e.fluch = Math.max(e.fluch || 0, 1); kombo(N, 'schattenwache', e.x, e.y, 8); }
      if (T.laterne) { brennen(e, 1, T.laterne); e.fluch = Math.max(e.fluch || 0, 1); kombo(N, 'laterne', e.x, e.y, 8); }
      s.hp -= GEGNER[e.g].schaden * (e.chef ? 2 : 1) * 1.2 * DT;
      N.wacheGetroffen = true;   // ⭐ Ruhm-Bonus nur, wenn die Wache unverletzt blieb
      if ((s.schlag -= DT) <= 0) { s.schlag = 0.45; e.getroffen = 0.12; N.fx.push({ typ: 'klirr', x: (s.x + e.x) / 2, y: (s.y + e.y) / 2, t: 0.25 }); }
      if (s.hp <= 0) {
        s.tot = WACHE_WIEDER * (1 - (T.wache_schnell || 0)) * (T.schattenwache ? 0.5 : 1);
        e.gehalten = null; s.ziel = null; N.fx.push({ typ: 'text', x: s.x, y: s.y - 0.4, text: '💫', farbe: '#fff', t: 1 });
      }
    }
  }
}

// Etwas regelmäßig tun (Spezialisierungen): alle s Sekunden fn(); gibt fn false zurück, wird es gleich wieder versucht
function alle(N, key, s, fn) {
  N.uhr[key] = (N.uhr[key] ?? s) - DT;
  if (N.uhr[key] <= 0 && fn() !== false) N.uhr[key] = s;
}

// ⚜️ Wirkungen der Spezialisierungen, die nicht an einem Treffer hängen
function spezSchritt(N) {
  const T = N.T, lebend = () => N.feinde.filter((e) => e.hp > 0);
  if (T.mauer_regen) alle(N, 'regen', T.mauer_regen, () => { N.hp = Math.min(N.max, N.hp + 1); });
  if (T.dornen) for (const e of lebend()) treffe(N, e, T.dornen * DT, 'natur', 'dornen', false, true);
  if (T.blenden) alle(N, 'blenden', 10, () => {
    const nah = lebend().filter((e) => Math.hypot(e.x - BURG.x, e.y - BURG.y) <= 6);
    if (!nah.length) return false;
    for (const e of nah) betaeube(e, 1.5);
    N.fx.push({ typ: 'licht', t: 0.4 });
  });
  if (T.wurzel) alle(N, 'wurzel', 5, () => {
    const e = lebend().sort((a, b) => a.rest - b.rest)[0];
    if (!e) return false;
    betaeube(e, 2); e.wurzel = 2;
  });
  if (T.riss) alle(N, 'riss', 10, () => {
    const e = lebend().sort((a, b) => b.hp - a.hp)[0];
    if (!e) return false;
    treffe(N, e, e.hp / 3, 'chaos', 'riss');
    N.fx.push({ typ: 'riss', x: e.x, y: e.y, t: 0.5 });
  });
  if (T.zeitstopp) alle(N, 'zeitstopp', 15, () => {
    if (!lebend().length) return false;
    for (const e of lebend()) betaeube(e, 1.5);
    N.fx.push({ typ: 'zeit', t: 0.5 });
  });
  if (T.rueckspulen) alle(N, 'rueck', 20, () => {
    if (!lebend().length) return false;
    for (const e of lebend()) e.d = Math.max(0, e.d - 1.5);
    N.fx.push({ typ: 'zeit', t: 0.5 });
  });
  // 🧪 Zerfall (Gift)
  for (const e of N.feinde) if (e.gift > 0 && e.hp > 0) { e.gift -= DT; treffe(N, e, T.gift * DT, 'chaos', 'gift', false, true); }
}

// Schaden an der Mauer – mit Lichtschild, Spiegelschild, Gewitterschild und Wiedergeburt (e = der Angreifer)
function mauerTreffer(N, dmg, e) {
  const T = N.T, weg = Math.min(N.schild, dmg);
  N.schild -= weg;
  N.hp -= dmg - weg;
  // 💎 Eispanzer und 🌘 Schattenschild: wenn der Schild etwas abfängt
  if (e && weg > 0 && (T.eispanzer || T.schattenschild)) {
    for (const o of N.feinde) {
      if (o.hp <= 0) continue;
      const d = Math.hypot(o.x - e.x, o.y - e.y);
      if (T.eispanzer && d <= 1.5) { betaeube(o, T.eispanzer, true); o.eis = true; }
      if (T.schattenschild && d <= 2.5) o.fluch = Math.max(o.fluch || 0, T.schattenschild);
    }
    if (T.eispanzer) { N.fx.push({ typ: 'frostring', x: e.x, y: e.y, r: 1.5, t: 0.8 }); kombo(N, 'eispanzer', e.x, e.y); }
    if (T.schattenschild) kombo(N, 'schattenschild', e.x, e.y - 0.5);
  }
  if (e && weg > 0 && T.spiegel) {
    for (const o of N.feinde) if (o.hp > 0 && Math.hypot(o.x - e.x, o.y - e.y) <= 1.5) treffe(N, o, T.spiegel, 'magie', 'spiegel');
    N.fx.push({ typ: 'boom', x: e.x, y: e.y, r: 1.5, t: 0.35, farbe: '160, 220, 255' }, { typ: 'text', x: e.x, y: e.y - 0.5, text: '🪞', farbe: '#9fd8ff', t: 1 });
  }
  // ⛈️ Gewitterschild: Blitz in die 3 nächsten Gegner am Tor
  if (e && T.gewitter) {
    const ziele = N.feinde.filter((o) => o.hp > 0 && o !== e).sort((a, b) => a.rest - b.rest).slice(0, 3);
    for (const o of ziele) treffe(N, o, T.gewitter, 'blitz', 'gewitter');
    if (ziele.length) {
      N.fx.push({ typ: 'blitz', punkte: [{ x: BURG.tor.x, y: BURG.y - 1 }, ...ziele.map((o) => ({ x: o.x, y: o.y }))], t: 0.35, dick: true });
      kombo(N, 'gewitter', ziele[0].x, ziele[0].y);
    }
  }
  // 🌵 Dornenschild und 🔷 Kristallmauer: wenn der Schild etwas abfängt
  if (e && weg > 0 && T.dornschild) {
    for (const o of nahe(N, BURG.tor.x - 1, BURG.y, 2.2)) treffe(N, o, T.dornschild, 'stein', 'dornschild');
    N.fx.push({ typ: 'text', x: BURG.tor.x - 0.8, y: BURG.y - 1, text: '🌵', farbe: '#fff', t: 0.8 });
  }
  if (e && weg > 0 && T.kristall) {
    const ziele = nahe(N, BURG.tor.x, BURG.y, 99).sort((a, b) => a.rest - b.rest).slice(0, 4);
    for (const o of ziele) { treffe(N, o, T.kristall, 'eis', 'kristall'); betaeube(o, 1, true); o.eis = true; }
    if (ziele.length) { N.fx.push({ typ: 'blitz', punkte: [{ x: BURG.tor.x, y: BURG.y - 1 }, ...ziele.map((o) => ({ x: o.x, y: o.y }))], t: 0.35, dick: true, eis: true }); kombo(N, 'kristall', ziele[0].x, ziele[0].y); }
  }
  // 🔔 Sturmglocke: jeder Treffer am Tor lässt alle in der Nähe stillstehen (höchstens alle 3 s)
  if (e && T.sturmglocke && (N.glockeUhr ?? -9) < N.t - 3) {
    N.glockeUhr = N.t;
    for (const o of nahe(N, BURG.tor.x, BURG.y, 3.5)) { betaeube(o, 1); o.fluch = Math.max(o.fluch || 0, 2); }
    N.fx.push({ typ: 'frostring', x: BURG.tor.x, y: BURG.y, r: 3.5, t: 0.6, farbe: '200, 160, 255' });
    kombo(N, 'sturmglocke', BURG.tor.x - 1.5, BURG.y);
  }
  // 🌈 Schutzkuppel: einmal pro Nacht, wenn die Mauer unter die Hälfte fällt
  if (N.kuppel && N.hp > 0 && N.hp < N.max / 2) {
    N.kuppel = false; N.kuppelWeg = true; N.schild += T.kuppel;
    N.fx.push({ typ: 'licht', t: 0.6 }, { typ: 'text', x: BURG.tor.x, y: BURG.y - 1.4, text: `🌈 +${T.kuppel}`, farbe: '#9fd8ff', t: 1.4 });
  }
  if (N.hp <= 0 && N.wiedergeburt) { N.wiedergeburt = false; N.hp = Math.ceil(N.max / 2); N.fx.push({ typ: 'licht', t: 0.8 }); }
}

// Alle lebenden Gegner im Umkreis r um (x, y), ohne den Gegner ohne
const nahe = (N, x, y, r, ohne) => N.feinde.filter((o) => o.hp > 0 && o !== ohne && Math.hypot(o.x - x, o.y - y) <= r);
const naechste = (N, e, r, n) => nahe(N, e.x, e.y, r, e).sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y)).slice(0, n);
// 🔥 Ein Gegner brennt s Sekunden lang mit dps Schaden pro Sekunde
function brennen(e, s, dps) {
  e.brand = Math.max(e.brand || 0, s);
  e.brandDps = Math.max(e.brandDps || 0, dps);
}
// Die größte Gruppe (Gegner mit den meisten Nachbarn im Umkreis r); ohne = Gegner, die nicht in Frage kommen
function groessteGruppe(N, r, ohne = () => false) {
  let best = null, bn = -1;
  for (const e of N.feinde) {
    if (e.hp <= 0 || ohne(e)) continue;
    const n = nahe(N, e.x, e.y, r).length;
    if (n > bn || (n === bn && e.rest < best.rest)) { best = e; bn = n; }
  }
  return best;
}

// 🪄 Zauber des Helden wirkt man immer von Hand. Turm-Fähigkeiten wirken von selbst, außer man schaltet 🤖 Auto aus
// (P.zauberAuto['t' + Turmplatz] === false). Vorschau und Bot (nicht live): alles von selbst.
const autoAn = (N, key) => !N.live || (!ZAUBER[key] && (P.zauberAuto || {})[key] !== false);
const ZAUBER_LEER = 2;   // so weit neben einem Monster darf man zielen (Meteor: ein Stück voraus), sonst wäre der Zauber verschwendet
const zauberBereit = (z) => z.t <= 0 || z.vorrat > 0;
function zauberVerbraucht(N, z, langsamer = 1) {
  if (z.vorrat > 0 && z.t > 0) z.vorrat--;   // 🔋 Zweite Ladung: die nächste lädt schon weiter
  else z.t = (z.cd = zauberCd(N.T, z.name) * langsamer);
}
// ort = {x, y} im Feld (nur bei ziel-Zaubern). false = noch nicht bereit oder kein Gegner da
function zauberVonHand(N, name, ort) {
  const z = N.zauber.find((o) => o.name === name);
  if (!z || !zauberBereit(z) || !zaubere(N, name, ort)) return false;
  N.gezaubert = (N.gezaubert || 0) + 1;
  zauberVerbraucht(N, z);
  if (N.T.echo) { z.echo = 1; z.ort = ort; }
  return true;
}
// Wo würde ein kluger Zauberer hinzielen? (Vorschau, Bot) – auf die größte Gruppe in Reichweite; auf einzelne Kleine wartet er lieber
function autoZiel(N, name) {
  const T = N.T, r = zauberR(T, name), reich = zauberReich(T, name);
  const da = (e) => Math.hypot(e.x - N.held.x, e.y - N.held.y) <= reich;
  if (name === 'schutz') return N.schild < 1 && N.feinde.some((e) => e.hp > 0 && e.rest < 2.5) ? {} : null;
  if (!ZAUBER[name].ziel) return N.feinde.some((e) => e.hp > 0 && da(e)) ? {} : null;
  // Wert einer Stelle: Flieger zählen mehr (viele Türme treffen sie nicht), große auch, und alles kurz vor dem Tor doppelt
  const wert = (o) => (1 + (fliegt(o) ? 1 : 0) + (o.gross ? 2 : 0) + (o.elite ? 1 : 0)) * (o.rest < 4 ? 2 : 1);
  let e = null, best = 0;
  for (const o of N.feinde) {
    if (o.hp <= 0 || !da(o)) continue;
    const w = nahe(N, o.x, o.y, r).reduce((sum, x) => sum + wert(x), 0);
    if (w > best) { best = w; e = o; }
  }
  if (!e || best < 3) return null;   // auf einzelne Kleine wartet er lieber
  if (name !== 'meteor' || e.stun > 0) return { x: e.x, y: e.y };
  // Meteor: dorthin, wo die Gruppe beim Einschlag sein wird
  const v = GEGNER[e.g].tempo * (e.chef ? 0.6 : 1) * (e.bremse > 0 ? e.bremsF : 1), p = wegPunkt(e.p, e.d + v * METEOR_FALL * 0.9);
  return { x: p.x, y: p.y };
}

// Zauber wirken lassen. ort = Ziel im Feld (fehlt es, sucht autoZiel). mal = Stärke (Echo und Elementarsturm: halb),
// dabei = kommt nur mit einem anderen Zauber mit (löst selbst nichts mehr aus). false = kein Ziel
function zaubere(N, name, ort, mal = 1, dabei = false) {
  const T = N.T, h = N.held, kraft = (1 + (T.alle_dmg || 0)) * mal, r = zauberR(T, name);
  if (!N.feinde.some((e) => e.hp > 0)) return false;
  if (ZAUBER[name].ziel && !ort) { ort = autoZiel(N, name); if (!ort) return false; }
  const x = ort?.x, y = ort?.y;
  if (name === 'schutz') schutzZauber(N, mal);
  else if (name === 'meteor') {
    // ☄️ fällt METEOR_FALL s lang (einschlag in meteorSchritt); 🌠 Meteorschauer: kleinere daneben
    const wurf = (x, y, r, m) => {
      N.meteore.push({ x, y, r, t: METEOR_FALL, mal: m });
      N.fx.push({ typ: 'feuerball', steil: true, x1: x + 3.2, y1: y - 7, x2: x, y2: y, r, t: METEOR_FALL + 0.6, flug: METEOR_FALL / (METEOR_FALL + 0.6), gross: r > 1 });
    };
    wurf(x, y, r, kraft);
    if (!dabei) for (let i = 0; i < Math.floor(T.met_neben || 0); i++) { const a = 0.6 + i * 2.6; wurf(x + Math.cos(a) * r * 1.3, y + Math.sin(a) * r * 1.3, r * 0.7, kraft * 0.5); }
  } else if (name === 'eisbombe') {
    eisbombe(N, x, y, r, mal);
    // 🔱 Doppelt: auch die nächstgrößte Gruppe (weit genug weg)
    if (T.eb_doppel && !dabei) { const zwei = groessteGruppe(N, r, (e) => Math.hypot(e.x - x, e.y - y) < r * 1.6); if (zwei) eisbombe(N, zwei.x, zwei.y, r, mal); }
  } else if (name === 'kettenblitz') {
    const erstes = nahe(N, x, y, 3).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    if (!erstes) return false;
    kettenblitz(N, erstes, kraft);
  } else if (name === 'pfeilregen') {
    const salven = SALVEN + Math.floor(T.pr_salven || 0);
    N.regen.push({ x, y, r, salven, i: 0, uhr: 0.25, mal: kraft });
    N.fx.push({ typ: 'regen', x, y, r, n: 14 + salven * 5, t: 0.3 + salven * SALVEN_TAKT });
  } else if (name === 'fluch') {
    // 🧿 Fluch: alle im Umkreis nehmen mehr Schaden (FLUCH_DMG) und laufen langsamer
    const s = FLUCH_DAUER * (mal < 1 ? 0.6 : 1);
    for (const e of nahe(N, x, y, r)) { e.fluch = Math.max(e.fluch || 0, s); e.marke = 5; bremse(e, { bremse: s, bremsFaktor: T.eisfluch ? 0.45 : 0.65 }); }
    N.fx.push({ typ: 'frostring', x, y, r, t: 1, farbe: '190, 110, 255' }, { typ: 'text', x, y: y - 0.4, text: '🧿', farbe: '#e0c0ff', t: 1.2 });
  } else if (name === 'ruebenregen') {
    // 🥕 Rübenregen (⭐ Abzeichen): 7 Rüben prasseln herunter, jede trifft klein und lässt kurz stolpern
    const dmg = 9 * kraft;
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4, d = i ? (0.45 + (i % 3) * 0.45) * r / 1.8 : 0, rx = x + Math.cos(a) * d, ry = y + Math.sin(a) * d;
      for (const o of nahe(N, rx, ry, 0.7)) { treffe(N, o, dmg, 'magie', 'ruebenregen'); betaeube(o, 0.25); }
      N.fx.push({ typ: 'flug', ico: '🥕', x1: rx + 1.2, y1: ry - 4, x2: rx, y2: ry, t: 0.5 + i * 0.07, farbe: ['#ffb040', '#7ad04a'] });
    }
  } else if (name === 'sternenfall') {
    // 🌠 Sternenfall (🏆 Abzeichen): fünf Sterne auf die fünf zähesten Monster
    const ziele = N.feinde.filter((e) => e.hp > 0).sort((a, b) => b.hp - a.hp).slice(0, 5), dmg = 32 * kraft;
    ziele.forEach((e, i) => {
      for (const o of nahe(N, e.x, e.y, 0.9 * (1 + (T.zauber_flaeche || 0)))) treffe(N, o, dmg, 'magie', 'sternenfall');
      N.fx.push({ typ: 'flug', ico: '🌠', x1: e.x + 2.5, y1: -1, x2: e.x, y2: e.y, t: 0.5 + i * 0.12, farbe: ['#fff6c0', '#c9b3ff'] });
    });
    N.fx.push({ typ: 'ansage', t: 1.6, text: '🌠 Sternenfall!' });
  } else if (name === 'riesenglocke') {
    // 🔔 Riesenglocke: alle Monster stehen still (Bosse und Anführer kürzer, über betaeube)
    for (const o of N.feinde) if (o.hp > 0) { betaeube(o, 2 * (mal < 1 ? 0.5 : 1)); treffe(N, o, 5 * kraft, 'magie', 'riesenglocke'); }
    N.fx.push({ typ: 'glocke', x: BURG.tor.x, y: BURG.y, r: 12, t: 1.4 }, { typ: 'ansage', t: 1.8, text: '🔔 Die Riesenglocke dröhnt!' });
  }
  h.anim = 0.5;   // der Held hebt den Stab
  if (T.kriegsruf) N.ruf = 5;   // 📯 Kriegsruf: danach schießen alle Türme schneller
  // 🌈 Elementarsturm: die beiden anderen Elemente schlagen halb so stark an derselben Stelle ein
  const EL = ['meteor', 'eisbombe', 'kettenblitz'];
  if (T.elementar && !dabei && mal === 1 && EL.includes(name)) {
    for (const z of EL) if (z !== name) zaubere(N, z, { x, y }, T.elementar, true);
    kombo(N, 'elementar', x, y);
  }
  return true;
}

// 🛡️ Schild auf die Mauer: fängt Schaden ab, bis er verbraucht ist
function schutzZauber(N, mal = 1) {
  const T = N.T, plus = Math.round((SCHILD + (T.schutz_plus || 0)) * (T.schutz_doppel ? 1.7 : 1) * mal);
  N.schild = Math.max(N.schild, Math.min(N.schild + plus, plus * 2));   // höchstens zwei Schilde übereinander
  // ♨️ Dampfwolke: heißer Dampf vor dem Tor bremst und brennt
  if (T.dampf) {
    N.feuer.push({ x: BURG.tor.x - 1.6, y: BURG.y, r: 1.6, t: 5, dps: T.dampf, bremse: 0.35, art: 'dampf', q: 'dampf' });
    kombo(N, 'dampf', BURG.tor.x - 1.6, BURG.y);
  }
  if (T.schutz_heil) N.hp = Math.min(N.max, N.hp + T.schutz_heil);
  // 🏮 Feuerwall: der Boden vor dem Tor brennt
  if (T.feuerwall) {
    N.feuer.push({ x: BURG.tor.x - 1.3, y: BURG.y, r: 1.4, t: 5, dps: T.feuerwall, q: 'feuerwall' });
    kombo(N, 'feuerwall', BURG.tor.x - 1.3, BURG.y);
  }
  N.fx.push({ typ: 'licht', t: 0.5 }, { typ: 'text', x: BURG.tor.x, y: BURG.y - 1.4, text: `🛡️ +${plus}`, farbe: '#9fd8ff', t: 1.2 });
}

// ☄️ Fallende Meteore: Einschlag mit Schaden, danach brennt der Krater
function meteorSchritt(N) {
  const T = N.T;
  for (const m of N.meteore) {
    if ((m.t -= DT) > 0) continue;
    const dmg = METEOR_DMG * (1 + (T.met_dmg || 0)) * m.mal, treffer = nahe(N, m.x, m.y, m.r);
    for (const e of treffer) {
      treffe(N, e, dmg + e.max * ZAUBER_PROZ.meteor * N.anteil * Math.min(1, m.mal), 'feuer', 'meteor');
      if (T.met_stun) betaeube(e, T.met_stun);              // 💫 Wuchtiger Einschlag
      if (T.met_zuend) brennen(e, 3, T.met_zuend);          // 🌶️ Zünder
      if (T.hoelle) e.fluch = Math.max(e.fluch || 0, 3);    // 🟣 Schattenflamme
    }
    N.feuer.push({ x: m.x, y: m.y, r: m.r * 0.85, t: 2.5 * (1 + (T.met_brand || 0)), dps: 4 * m.mal, q: 'meteor' });
    if (treffer.length) N.fx.push({ typ: 'text', x: m.x, y: m.y - 0.5, text: `-${Math.round(dmg)}`, farbe: '#ffb347', t: 1.1 });
  }
  N.meteore = N.meteore.filter((m) => m.t > 0);
}

// ❄️ Eisbombe um (x, y): friert ein, danach laufen die Monster noch 2 s halb so schnell
function eisbombe(N, x, y, r, mal = 1) {
  const T = N.T, dauer = (EIS_DAUER + (T.eb_dauer || 0)) * (mal < 1 ? 0.5 : 1), dmg = 5 * (1 + (T.alle_dmg || 0)) * mal;
  for (const e of nahe(N, x, y, r)) {
    treffe(N, e, dmg + e.max * ZAUBER_PROZ.eisbombe * N.anteil, 'eis', 'eisbombe');
    betaeube(e, dauer, true); e.eis = true;
    if (fliegt(e)) e.unten = Math.max(e.unten || 0, dauer);
    bremse(e, { bremse: dauer + 2, bremsFaktor: 0.5 });
    if (T.eisfluch) e.fluch = Math.max(e.fluch || 0, 4);   // 🌫️ Eisiger Fluch
  }
  // 🌨️ Schneefeld: bremst noch eine Weile
  if (T.eb_feld) N.feuer.push({ x, y, r, t: dauer + T.eb_feld, dps: 0, bremse: 0.5, art: 'eis', q: 'schnee' });
  N.fx.push({ typ: 'frostring', x, y, r, t: 1.2 });
  if (T.eisfluch) kombo(N, 'eisfluch', x, y);
}

// 🌩️ Kettenblitz: springt vom angetippten Gegner auf die nächsten
function kettenblitz(N, erstes, kraft) {
  const T = N.T, dmg = 15 * kraft, laenge = 5 + Math.floor(T.kb_kette || 0);
  const getroffen = blitzkette(N, erstes, laenge, [], N.held);
  // 🔱 Gabelblitz: eine zweite Kette ab dem ersten Ziel
  if (T.kb_gabel) blitzkette(N, erstes, laenge - 1, getroffen, erstes);
  for (const e of getroffen) {
    treffe(N, e, dmg + e.max * ZAUBER_PROZ.kettenblitz * N.anteil, 'blitz', 'kettenblitz');   // Prozent-Teil fest (nicht × Heldenstärke – sonst wächst er schneller als jedes Monster)
    betaeube(e, 0.6);   // kurzer Schlag
    if (fliegt(e)) e.unten = Math.max(e.unten || 0, BLITZ_UNTEN);
    if (T.funkenflug) N.feuer.push({ x: e.x, y: e.y, r: 0.55, t: 1.5, dps: T.funkenflug, q: 'funken' });   // 🎇 Funkenflug
    if (T.schattenblitz) e.fluch = Math.max(e.fluch || 0, T.schattenblitz);   // 🌌 Schattenblitz
  }
  const letzt = getroffen[getroffen.length - 1];
  // 💥 Donnerschlag: das letzte Ziel explodiert
  if (T.kb_donner) {
    for (const o of nahe(N, letzt.x, letzt.y, 1.3)) treffe(N, o, T.kb_donner * kraft, 'blitz', 'donner');
    N.fx.push({ typ: 'boom', x: letzt.x, y: letzt.y, r: 1.3, t: 0.4, farbe: '255, 240, 120' });
  }
  if (T.funkenflug) kombo(N, 'funken', erstes.x, erstes.y);
  if (T.schattenblitz) kombo(N, 'schattenblitz', letzt.x, letzt.y);
  N.fx.push(...getroffen.map((e) => ({ typ: 'text', x: e.x, y: e.y - 0.4, text: `-${Math.round(dmg)}`, farbe: '#c9b3ff', t: 0.9 })));
}

// 🏹 Pfeilregen: mehrere Salven auf dieselbe Stelle; hier hängen alle Kombos mit 🏹 Pfeilen
function regenSchritt(N) {
  const T = N.T;
  for (const p of N.regen) {
    if ((p.uhr -= DT) > 0) continue;
    p.uhr = SALVEN_TAKT; p.i++;
    const letzte = p.i >= p.salven, ziele = nahe(N, p.x, p.y, p.r);
    for (const e of ziele) {
      treffe(N, e, 6 * p.mal + e.max * ZAUBER_PROZ.pfeilregen * N.anteil, 'pfeil', 'pfeilregen', true);
      if (T.frostpfeile) { bremse(e, { bremse: T.frostpfeile, bremsFaktor: 0.5 }); kombo(N, 'frostpfeile', e.x, e.y, 8); }
      if (T.wechselpfeile) { if (p.i % 2) brennen(e, 3, 4); else { betaeube(e, 0.4, true); e.eis = true; } kombo(N, 'wechsel', e.x, e.y, 6); }
      if (N.schild > 0 && T.eisfestung) { betaeube(e, T.eisfestung, true); e.eis = true; kombo(N, 'eisfestung', e.x, e.y, 6); }
      if (letzte && T.mondpfeil) { betaeube(e, T.mondpfeil, true); e.eis = true; e.fluch = Math.max(e.fluch || 0, 4); kombo(N, 'mond', e.x, e.y); }
      // 🌬️ Wegpusten: verfluchte, schwache Gegner verschwinden sofort
      if (T.hinrichtung && e.fluch > 0 && e.hp > 0 && e.hp < e.max * T.hinrichtung && !istBoss(e)) {
        N.schaden.hinrichtung = (N.schaden.hinrichtung || 0) + e.hp; e.hp = 0;
        kombo(N, 'wegpusten', e.x, e.y);
      }
      // 🐺 Gewitterjagd: verpufft der Gegner, springt ein Blitz weiter
      if (T.gewitterjagd && e.hp <= 0) {
        const weiter = naechste(N, e, 3, 3);
        for (const o of weiter) treffe(N, o, T.gewitterjagd * p.mal, 'blitz', 'jagd');
        if (weiter.length) { N.fx.push({ typ: 'blitz', punkte: [{ x: e.x, y: e.y }, ...weiter.map((o) => ({ x: o.x, y: o.y }))], t: 0.3 }); kombo(N, 'jagd', e.x, e.y, 6); }
      }
      // 🪶 Splitter (Verstärker Nachbeben): treffen noch einen Gegner daneben
      if (T.pr_splitter) for (const o of nahe(N, e.x, e.y, 1.6).filter((o) => !ziele.includes(o)).slice(0, 1)) treffe(N, o, 6 * p.mal * T.pr_splitter, 'magie', 'splitterpfeil');
    }
    if (p.i === 1 && T.glutpfeile) { N.feuer.push({ x: p.x, y: p.y, r: p.r, t: p.salven * SALVEN_TAKT + 1.5, dps: T.glutpfeile, q: 'glut' }); kombo(N, 'glut', p.x, p.y); }
    if (letzte && ziele.length) pfeilregenEnde(N, p, ziele[0]);
  }
  N.regen = N.regen.filter((p) => p.i < p.salven);
}
function pfeilregenEnde(N, p, e) {
  const T = N.T;
  // 🌟 Blitzpfeile: ein Blitz springt weiter
  if (T.blitzpfeile) {
    for (const o of blitzkette(N, e, T.blitzpfeile, [], { x: p.x, y: p.y - 2 })) treffe(N, o, 12 * p.mal, 'blitz', 'blitzpfeile');
    kombo(N, 'blitzpfeile', e.x, e.y);
  }
  // 🔦 Polarstrahl: alle Gegner auf der Linie vom Helden durch den Pfeilregen
  if (T.polarstrahl) {
    const dx = p.x - HELD.x, dy = p.y - HELD.y, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, weit = l + 2;
    for (const o of N.feinde) {
      const qx = o.x - HELD.x, qy = o.y - HELD.y, entlang = qx * ux + qy * uy;
      if (o.hp > 0 && entlang > 0 && entlang < weit && Math.abs(qx * uy - qy * ux) < 0.7) { treffe(N, o, T.polarstrahl * p.mal, 'eis', 'polarstrahl'); betaeube(o, 1, true); o.eis = true; }
    }
    N.fx.push({ typ: 'blitz', punkte: [{ x: HELD.x, y: HELD.y }, { x: HELD.x + ux * weit, y: HELD.y + uy * weit }], t: 0.4, dick: true, eis: true });
    kombo(N, 'polarstrahl', e.x, e.y);
  }
  // 🎆 Feuerwerk: Explosion und Blitze
  if (T.feuerwerk) {
    for (const o of nahe(N, p.x, p.y, 1.6)) treffe(N, o, T.feuerwerk * p.mal, 'feuer', 'feuerwerk');
    const weiter = naechste(N, e, 3.5, 3);
    for (const o of weiter) treffe(N, o, 15 * p.mal, 'blitz', 'feuerwerk');
    N.fx.push({ typ: 'boom', x: p.x, y: p.y, r: 1.6, t: 0.5, farbe: '255, 120, 220' });
    if (weiter.length) N.fx.push({ typ: 'blitz', punkte: [{ x: e.x, y: e.y }, ...weiter.map((o) => ({ x: o.x, y: o.y }))], t: 0.35 });
    kombo(N, 'donnerpfeil', e.x, e.y);
  }
}

// ⚡ Blitzkette ab erstes: springt zum jeweils nächsten Gegner; schon = bereits getroffen (wird erweitert)
function blitzkette(N, erstes, laenge, schon, von) {
  const getroffen = schon.includes(erstes) ? [] : [erstes], alle = () => schon.concat(getroffen);
  let letzt = erstes;
  while (getroffen.length < laenge) {
    let nah = null, nd = N.T.supra ? 3 : 2.0;
    for (const e of N.feinde) {
      const d = Math.hypot(e.x - letzt.x, e.y - letzt.y);
      if (e.hp > 0 && !alle().includes(e) && d < nd) { nah = e; nd = d; }
    }
    if (!nah) break;
    getroffen.push(nah); letzt = nah;
  }
  N.fx.push({ typ: 'blitz', punkte: [{ x: von.x, y: von.y }, ...(schon.includes(erstes) ? [{ x: erstes.x, y: erstes.y }] : []), ...getroffen.map((e) => ({ x: e.x, y: e.y }))], t: 0.4, dick: true });
  schon.push(...getroffen);
  return schon;
}

function treffe(N, e, dmg, art, quelle, durch = false, tick = false) {
  const g = GEGNER[e.g];
  if (/^\d+$/.test(quelle) && imPortalNebel(e.x, e.y)) return;   // 🌫️ im Portal-Nebel treffen Türme nicht (data.js PORTAL_NEBEL)
  if (art === 'pfeil' && !durch) dmg -= g.ruestung;
  dmg *= 1 - (g.res[art] || 0) / 100;
  const turm = /^\d+$/.test(quelle);
  if (e.gross) dmg *= 1 + (N.T.boss_dmg || 0);
  if (e.fluch > 0) dmg *= 1 + FLUCH_DMG + (N.T.fluch_dmg || 0);
  if (turm && e.marke > 0 && N.T.zauber_marke) dmg *= 1 + N.T.zauber_marke;   // 🎯 Zielmarke: von einem Zauber getroffen
  if (ZAUBER[quelle] && !tick) e.marke = 5;
  if (N.T.erzfeind && e.g === N.erzfeind) dmg *= 1 + N.T.erzfeind;   // 🎯 Erzfeind (Wegknoten)
  if (e.sproedeT > 0) dmg *= 1 + e.sproede;   // 💔 Sprödes Eis (Eisturm)
  if (e.markiert && /^\d+$/.test(quelle)) dmg *= 1 + SPAEHER_DMG;   // 🔭 vom Späher markiert: Türme treffen besser
  if (e.turmschild && /^\d+$/.test(quelle)) dmg *= TURMSCHILD;   // 🛡️ Turmschild: gegen Türme halb, gegen Held und Zauber voll
  if ((e.gross || e.elite) && /^\d+$/.test(quelle) && EINZEL_TUERME.includes(art)) dmg *= 1 + EINZEL_GROSS;   // 🎯 Einzelschuss gegen Große und Elite
  if (e.elite === 'panzer' && /^\d+$/.test(quelle) && art !== 'gift') dmg *= 0.6;   // ⭐🛡️ Elite-Panzer: Türme −40 %, Gift, Held und Zauber voll
  if (e.gifS > 0 && e.aetzend) dmg *= 1 + e.aetzend;   // 🎯 Giftturm „Schwachstelle“
  if (e.schildwall > 0 && art === 'pfeil') dmg *= 0.1;   // 👑 Orkhäuptling: Schildwall
  if (e.nebel > 0 && /^\d+$/.test(quelle)) dmg *= 0.25;   // 👑 Geisterfürst als Nebel: Türme treffen kaum
  if (art === 'feuer') e.feuerT = 2;   // 👑 Trollkönig: Feuer stoppt die Heilung
  if (N.T.licht_geist && turm && e.g === 'geist') dmg *= 2;   // 🔆 Strahlende Türme
  // 🌌 Erzschlüssel: 🦅 Luftherrschaft (Flieger +60 % und kurz zu Boden, alle anderen −15 %), 🎲 Glücksritter (jeder 10. Treffer ×5, sonst −20 %)
  if (N.T.luft) { if (fliegt(e)) { dmg *= 1 + N.T.luft; if (!tick) e.unten = Math.max(e.unten || 0, 0.6); } else dmg *= 0.85; }
  if (N.T.gluecks && !tick) dmg *= (N.glueckN = (N.glueckN || 0) + 1) % 10 === 0 ? 4 : 0.7;
  // 🔗 Kombos: Kälte + Feuer, Kälte + Blitz
  const kalt = e.bremse > 0 || (e.eis && e.stun > 0);
  if (N.T.thermo && art === 'feuer' && kalt) { dmg *= 1 + N.T.thermo; if (!tick) kombo(N, 'thermo', e.x, e.y); }
  if (N.T.heiss_kalt && art === 'feuer' && kalt) dmg *= 1 + N.T.heiss_kalt;   // ♨️ Heiß auf Kalt
  if (N.T.blitz_kalt && turm && art === 'blitz' && kalt) dmg *= 1 + N.T.blitz_kalt;   // 🌩️ Leitendes Eis
  if (N.T.supra && art === 'blitz' && kalt) { dmg *= 1 + N.T.supra; kombo(N, 'supra', e.x, e.y); }
  if (!tick) {
    if (turm && N.schild > 0 && N.T.brandmauer && e.hp > 0) { brennen(e, 3, N.T.brandmauer); kombo(N, 'brandmauer', e.x, e.y, 10); }   // 🧯 Brandmauer
    if (turm && N.T.turm_ranken && (e.ranken = (e.ranken || 0) + 1) % 6 === 0) betaeube(e, N.T.turm_ranken);   // 🌱 Rankentürme
    // 💠 Splittereis: Treffer auf Gefrorene lassen Splitter fliegen (je Gegner höchstens alle 0,5 s)
    if (N.T.splitter && e.eis && e.stun > 0 && quelle !== 'splitter' && (e.splitUhr ?? -9) < N.t - 0.5) {
      e.splitUhr = N.t;
      for (const o of nahe(N, e.x, e.y, 1.3, e)) treffe(N, o, N.T.splitter, 'eis', 'splitter');
      N.fx.push({ typ: 'frostring', x: e.x, y: e.y, r: 1.3, t: 0.4 });
    }
    // 💥 Zündgas: Feuer lässt das Gift explodieren – Schaden wie einige Sekunden Gift (je Gegner höchstens einmal je s)
    if (N.T.zuendgas && art === 'feuer' && e.gifS > 0 && quelle !== 'zuendgas' && (e.gasUhr ?? -9) < N.t - 1) {
      e.gasUhr = N.t;
      for (const o of nahe(N, e.x, e.y, 1.2)) treffe(N, o, e.gifDps * e.gifS * N.T.zuendgas * (o === e ? 1 : 0.4), 'gift', 'zuendgas');   // Nachbarn weniger, sonst wächst es mit der Gruppe im Quadrat
      N.fx.push({ typ: 'boom', x: e.x, y: e.y, r: 1.2, t: 0.35, farbe: '140, 255, 90' });
    }
    // 🌀 Überladung: der 3. Blitztreffer betäubt
    if (N.T.ueberladung && art === 'blitz' && (e.blitzN = (e.blitzN || 0) + 1) >= 3) {
      e.blitzN = 0; betaeube(e, N.T.ueberladung);
      N.fx.push({ typ: 'text', x: e.x, y: e.y - 0.6, text: '⚡', farbe: '#ffe45a', t: 0.8 });
    }
  }
  // tick = Schaden über Zeit in kleinen Stücken (Gift, Dornen, brennender Boden) – ohne Mindestschaden
  if (!tick) dmg = Math.max(0.5, dmg);
  const wirkt = Math.min(dmg, Math.max(0, e.hp));   // für die Bilanz zählt nur, was wirklich Leben kostet (kein Überschaden)
  e.hp -= dmg;
  if (wirkt > 0) e.letzte = quelle;
  if (!tick) e.getroffen = 0.12;   // nur fürs Bild: kurz weiß aufblitzen
  e.trefferT = N.t;   // ⭐💚 zähe Elite heilt nur, wenn sie eine Weile nicht getroffen wurde
  // Schadenszahl nur bei großen Treffern und höchstens alle 0,4 s je Gegner (nur live, nur Bild)
  // Schadenszahlen nur für große Treffer – gemessen am Leben des Monsters (spät waren es sonst Knäuel aus Zahlen), höchstens 6 gleichzeitig
  if (N.live && !tick && dmg >= Math.max(12, e.max * 0.3) && !(e.zahlT > N.t) && N.fx.filter((f) => f.typ === 'text').length < 6) { e.zahlT = N.t + 0.4; N.fx.push({ typ: 'text', x: e.x + 0.2, y: e.y - 0.5, text: `-${Math.round(dmg)}`, farbe: dmg >= 30 ? '#ff8a4a' : '#ffe680', t: 0.8 }); }
  N.schaden[quelle] = (N.schaden[quelle] || 0) + wirkt;
  if (N.T.gift && !tick) e.gift = 3;
  if (N.T.entropie && e.hp > 0 && e.hp < e.max * N.T.entropie && !istBoss(e)) { N.schaden.entropie = (N.schaden.entropie || 0) + e.hp; e.hp = 0; }
}

// Stillstehen (Betäuben, Einfrieren). Bosse nur kurz; Eis-Resistenz verkürzt Einfrieren.
function betaeube(e, s, eis = false) {
  const g = GEGNER[e.g];
  s *= (g.boss && !e.stunVoll ? 0.3 : e.chef && !e.stunVoll ? 0.5 : 1) * (eis ? 1 - (g.res.eis || 0) / 100 : 1) * (g.flink ? 0.5 : 1);   // 🦊 flink: schüttelt Betäuben schneller ab
  // 🪨 Abgehärtet (data.js haerte, erst bei höherem Ruhm): je länger ein Monster schon stillstand, desto kürzer wirkt das nächste Mal
  if (e.haerte) s /= 1 + e.haerte * (e.stunSumme || 0) * 0.5;
  if (s > e.stun) { e.stunSumme = (e.stunSumme || 0) + s - Math.max(0, e.stun); e.stun = s; }
}
// 💨 Zurückstoßen: jeder weitere Stoß beim selben Monster wirkt schwächer – sonst schieben zwei schnelle Kanonen alles
// endlos zurück und keine Nacht wird je schwer (gemessen: drei Viertel des Wegs wurden zurückgeschoben)
const STOSS_MUEDE = 0.25;
function stosse(e, weit) {
  e.d = Math.max(0, e.d - weit / (1 + STOSS_MUEDE * (e.stossN || 0)));
  e.stossN = (e.stossN || 0) + 1;
}
function bremse(e, s) {
  const dauer = s.bremse * (1 - (GEGNER[e.g].res.eis || 0) / 100) * (1 + e.bremsPlus);
  e.bremsF = e.bremse > 0 ? Math.min(e.bremsF, s.bremsFaktor) : s.bremsFaktor;
  e.bremse = Math.max(e.bremse, dauer);
}

function schiesse(N, tw) {
  const s = turmWerte(tw), art = turmArt(tw), q = tw.quelle || (tw.burg ? 'held' : String(tw.slot));
  // Ziele: wer am nächsten am Tor ist zuerst
  const inReichweite = N.feinde.filter((e) => {
    const d = Math.hypot(e.x - tw.x, e.y - tw.y);
    return e.hp > 0 && d <= s.reich && d >= (s.mindest || 0) && (tw.burg || !imPortalNebel(e.x, e.y))   // Katapult: nicht zu nah; 🌫️ im Portal-Nebel nur Held
      && (tw.art !== 'katapult' || amBoden(e));   // 🦇 Katapult trifft Flieger nur am Boden
  }).sort((a, b) => a.rest - b.rest);
  // 🗿 Riesenwurf und 🎯 Bossgift: lieber den Gegner mit dem meisten Leben
  if (s.riesen || s.bossgift) inReichweite.sort((a, b) => b.hp - a.hp);
  const ziel = inReichweite[0];
  if (!ziel) return false;
  const typ = tw.burg ? 'pfeil' : tw.art;
  tw.schuss = (tw.schuss || 0) + 1;
  const jedes = (n) => n && tw.schuss % n === 0;
  if (typ === 'katapult') {
    // Je Stein ein anderes Ziel; Schaden in der Fläche um den Einschlag
    for (const z of inReichweite.slice(0, s.steine || 1)) {
      const dmg = s.dmg * (s.riesen && z.gross ? 3 : 1);
      for (const e of nahe(N, z.x, z.y, s.flaeche).filter(amBoden)) {
        treffe(N, e, dmg, art, q);
        if (s.stun) betaeube(e, s.stun);
      }
      if (s.feuer) N.feuer.push({ x: z.x, y: z.y, r: s.flaeche * 0.8, t: 2.5, dps: s.feuer, q });
      // 🌋 Lavastein und 🧱 Splitterstein
      if (s.lava) N.feuer.push({ x: z.x, y: z.y, r: s.flaeche, t: 4, dps: s.lava, bremse: 0.6, art: 'lava', q });
      if (s.splitterstein) for (const o of naechste(N, z, 2.2, s.splitterstein)) {
        for (const e of nahe(N, o.x, o.y, 0.6).filter(amBoden)) treffe(N, e, s.dmg / 2, art, q);
        N.fx.push({ typ: 'stein', x1: z.x, y1: z.y, x2: o.x, y2: o.y, t: 0.35, klein: true, warte: 0.15 });
      }
      N.fx.push({ typ: 'stein', x1: tw.x, y1: tw.y, x2: z.x, y2: z.y, t: 0.55 }, { typ: 'staub', x: z.x, y: z.y, r: s.flaeche, t: 1, warte: 0.45 },
        { typ: 'text', x: z.x, y: z.y - 0.4, text: `-${Math.round(dmg)}`, farbe: '#f0d090', t: 1.3, warte: 0.45 });
    }
  } else if (typ === 'gift') {
    // 🧪 Giftturm: kleiner Treffer + Giftschicht (stapelt, Dauer frischt auf); 🎯 Bossgift legt 2 Schichten, ☁️ Giftwolke 1 Schicht im Umkreis
    treffe(N, ziel, s.dmg, art, q);
    vergifte(ziel, s, q, (s.bossgift ? 2 : 1) + (N.T.gift_schicht || 0));
    if (s.giftwolke) for (const o of nahe(N, ziel.x, ziel.y, s.giftwolke, ziel)) vergifte(o, s, q, 1);
    N.fx.push({ typ: 'magie', x1: tw.x, y1: tw.y - 0.5, x2: ziel.x, y2: ziel.y, t: 0.3, farbe: '#8cff5a' });
  } else if (typ === 'kanone') {
    // 💣 Doppellauf: zwei Kugeln auf verschiedene Ziele
    const ziele = s.doppellauf ? [ziel, inReichweite.find((e) => Math.hypot(e.x - ziel.x, e.y - ziel.y) > s.flaeche) || inReichweite[1]].filter(Boolean) : [ziel];
    const tote = [];
    for (const z of ziele) {
      const knall = (x, y, r, dmg) => {
        for (const e of nahe(N, x, y, r)) {
          treffe(N, e, dmg, art, q);
          if (e.hp <= 0) tote.push(e);
          if (s.stun) betaeube(e, s.stun);
          // 🌬️ Rückstoß
          if (s.rueckstoss && !istBoss(e)) { stosse(e, s.rueckstoss); e.unten = FLIEGER_UNTEN; }
        }
      };
      knall(z.x, z.y, s.flaeche, s.dmg);
      if (s.waffe) { knall(z.x, z.y, s.flaeche * 1.4, s.dmg); N.fx.push({ typ: 'boom', x: z.x, y: z.y, r: s.flaeche * 1.4, t: 0.9, warte: 0.45, farbe: '255, 110, 40' }); }   // 🌋 Kerkerwaffe: zweite Explosion
      if (s.feuer) N.feuer.push({ x: z.x, y: z.y, r: s.flaeche * 0.8, t: 2.5, dps: s.feuer, q });
      // 🎇 Streukugel: kleine Bomben rund um den Einschlag
      if (s.streu) for (let i = 0; i < s.streu; i++) {
        const w = i * Math.PI * 2 / s.streu + tw.schuss, x = z.x + Math.cos(w) * s.flaeche * 1.2, y = z.y + Math.sin(w) * s.flaeche * 1.2;
        knall(x, y, s.flaeche * 0.6, s.dmg / 2);
        N.fx.push({ typ: 'boom', x, y, r: s.flaeche * 0.6, t: 0.4, warte: 0.35 });
      }
      N.fx.push({ typ: 'kugel', x1: tw.x, y1: tw.y, x2: z.x, y2: z.y, t: 0.25 }, { typ: 'boom', x: z.x, y: z.y, r: s.flaeche, t: 0.45, warte: 0.2 },
        { typ: 'text', x: z.x, y: z.y - 0.4, text: `-${Math.round(s.dmg)}`, farbe: '#ffb37a', t: 1, warte: 0.2 });
    }
    if (s.waffe && tote.length) vulkanKette(N, tote, s, q);   // 🌋 Kerkerwaffe
  } else if (typ === 'pfeil') {
    const wucht = s.wucht && jedes(s.wucht);   // 🎯 Scharfschützen: jeder 5. Schuss dreifach
    const voll = s.volltreffer && jedes(s.volltreffer);   // 🎯 Volltreffer: jeder 4. Schuss vierfach
    const mal = (wucht ? 3 : 1) * (voll ? 4 : 1);
    for (const e of inReichweite.slice(0, s.pfeile || 1)) {
      treffe(N, e, s.dmg * mal, art, q, s.durchschlag);
      if (s.brandpfeil) brennen(e, 3, s.brandpfeil);   // 🔥 Brandpfeile
      if (mal > 1) N.fx.push({ typ: 'text', x: e.x, y: e.y - 0.5, text: `🎯 ${Math.round(s.dmg * mal)}`, farbe: '#ffd84a', t: 0.9 });
      // 🎱 Abpraller: noch ein zweiter Gegner
      if (s.abpraller) {
        const o = naechste(N, e, 2.2, 1)[0];
        if (o) { treffe(N, o, s.dmg, art, q, s.durchschlag); N.fx.push({ typ: 'pfeil', x1: e.x, y1: e.y, x2: o.x, y2: o.y, t: 0.2, warte: 0.1 }); }
      }
      N.fx.push({ typ: tw.burg ? 'magie' : 'pfeil', x1: tw.x, y1: tw.y, x2: e.x, y2: e.y, t: 0.25, gross: wucht });
    }
  } else if (typ === 'wind') {
    // 🌪️ Sturmturm: eine Böe um das Ziel (🌬️ Sturmfront: alle in Reichweite) pustet zurück – je Monster höchstens s.stoesse-mal
    const ziele = s.front ? inReichweite : nahe(N, ziel.x, ziel.y, s.flaeche).filter((e) => !imPortalNebel(e.x, e.y));
    for (const e of ziele) {
      treffe(N, e, s.dmg, art, q);
      if (!istBoss(e) && (e.gepustet || 0) < s.stoesse) { e.gepustet = (e.gepustet || 0) + 1; stosse(e, s.rueckstoss); e.unten = FLIEGER_UNTEN; }
      else if (fliegt(e)) e.unten = FLIEGER_UNTEN;   // 🌪️ der Wind drückt Flieger auch ohne Rückstoß kurz zu Boden
      if (s.stun) betaeube(e, s.stun);
      if (s.bremse) bremse(e, s);
    }
    N.fx.push({ typ: 'frostring', x: ziel.x, y: ziel.y, r: s.front ? 1.2 : s.flaeche, t: 0.5, farbe: '225, 255, 235' });
  } else if (typ === 'blitz') {
    // 🔋 Riesenblitz (jeder 5. Schuss), ♾️ Endloskette (doppelt so weit, doppelt so viele)
    const riese = jedes(s.riesenblitz), kette = (s.kette + (riese ? 3 : 0)) * (s.endlos ? 2 : 1), mal = riese ? 3 : 1;
    if (riese) N.fx.push({ typ: 'text', x: ziel.x, y: ziel.y - 0.6, text: '🔋 Riesenblitz!', farbe: '#ffe45a', t: 1 });
    // 🔱 Donnerzepter (Kerkerwaffe): ein zweiter Blitz startet bei einem anderen Gegner
    for (const start of s.waffe ? [ziel, inReichweite[Math.floor(inReichweite.length / 2)]] : [ziel]) {
    const getroffen = [start];
    let letzt = start;
    while (getroffen.length < kette) {
      let nah = null, nd = (N.T.supra ? 2.7 : 1.8) * (s.endlos ? 2 : 1);
      for (const e of N.feinde) {
        const d = Math.hypot(e.x - letzt.x, e.y - letzt.y);
        if (e.hp > 0 && !getroffen.includes(e) && d < nd) { nah = e; nd = d; }
      }
      if (!nah) break;
      getroffen.push(nah); letzt = nah;
    }
    getroffen.forEach((e, i) => {
      treffe(N, e, s.dmg * mal * (i === 0 && s.ersterDoppelt ? 3 : 1), art, q);
      if (fliegt(e)) e.unten = Math.max(e.unten || 0, BLITZ_UNTEN);   // 🌩️ der Schlag holt Flieger kurz herunter
      if (s.stun) betaeube(e, s.stun);
      if (s.magnet) bremse(e, { bremse: s.magnet, bremsFaktor: 0.5 });   // 🧲 Magnetfeld
    });
    N.fx.push({ typ: 'blitz', punkte: [{ x: tw.x, y: tw.y }, ...getroffen.map((e) => ({ x: e.x, y: e.y }))], t: riese ? 0.4 : 0.2, dick: riese });
    }
  } else {
    // Eis (🌨️ Schneesturm: mehrere Ziele)
    for (const z of inReichweite.slice(0, s.eisziele || 1)) {
      treffe(N, z, s.dmg, art, q);
      const ziele = s.eisfeld ? nahe(N, z.x, z.y, s.eisfeld) : [z];
      for (const e of ziele) {
        bremse(e, s);
        if (fliegt(e)) e.unten = Math.max(e.unten || 0, EIS_UNTEN);   // 🧊 vereiste Flügel: Flieger sinken kurz zu Boden (Katapult und Wache erreichen sie)
        if (s.sproede) { e.sproede = s.sproede; e.sproedeT = 3; }   // 💔 Sprödes Eis
      }
      // 🧊 Mürbes Eis (Talent): auch alle direkt daneben
      if (N.T.eis_sproede) for (const e of nahe(N, z.x, z.y, 1.1)) { e.sproede = (s.sproede || 0) + N.T.eis_sproede; e.sproedeT = 4; }
      if (s.frierJedes && tw.schuss % s.frierJedes === 0) { betaeube(z, 1.2, true); z.eis = true; }
      if (s.eisfeld) N.fx.push({ typ: 'frostring', x: z.x, y: z.y, r: s.eisfeld, t: 0.6 });
      N.fx.push({ typ, x1: tw.x, y1: tw.y, x2: z.x, y2: z.y, t: 0.22 });
    }
    // ❄️ Frostnova: jeder 4. Schuss friert alle ums Ziel ein
    if (jedes(s.nova)) {
      for (const e of nahe(N, ziel.x, ziel.y, 1.4)) { betaeube(e, 1, true); e.eis = true; }
      N.fx.push({ typ: 'frostring', x: ziel.x, y: ziel.y, r: 1.4, t: 0.7 });
    }
  }
  if (s.waffe) waffenSchuss(N, tw, s, inReichweite, art, q);   // ⚒️ Zusatzschuss der Kerkerwaffe
  return true;
}

// 👑 Turm-Fähigkeiten mit Abklingzeit: Pfeilsturm, Eisgefängnis, Gewittersturm. Mit 🤖 Auto wirken sie, sobald sie
// bereit sind; sonst wartet der Turm, bis man den Knopf über ihm antippt (turmVonHand).
const TURM_FAEHIG = { pfeilsturm: ['⛈️', 'Pfeilsturm'], gefaengnis: ['🧊', 'Eisgefängnis'], sturm: ['🌩️', 'Gewittersturm'], beben: ['🌍', 'Erdbeben'], feuermeer: ['🔥', 'Feuermeer'], tornado: ['🌪️', 'Tornado'] };
const turmFaehigArt = (tw) => !tw.burg && Object.keys(TURM_FAEHIG).find((k) => tw.w[k]);
function turmSchritt(N, tw) {
  const art = turmFaehigArt(tw);
  if (!art) return;
  if (tw.uhr === undefined) tw.uhr = turmCd(N, tw, art);
  if (tw.uhr > 0) { tw.uhr -= DT; return; }
  if (autoAn(N, 't' + tw.slot) && turmFaehig(N, tw)) tw.uhr = turmCd(N, tw, art);
}
// 🛠️ Meisterwerkstatt (großer Knoten): Turm-Fähigkeiten schneller bereit
const turmCd = (N, tw, art) => tw.w[art] * (1 - Math.min(0.6, N.T.turm_cd || 0));
function turmVonHand(N, tw) {
  const art = turmFaehigArt(tw);
  if (!art || tw.uhr > 0 || !turmFaehig(N, tw)) return false;
  tw.uhr = turmCd(N, tw, art);
  return true;
}
// Die Fähigkeit wirken lassen; false = gerade kein Ziel
function turmFaehig(N, tw) {
  const s = tw.w;
  const inReich = nahe(N, tw.x, tw.y, s.reich);
  if (s.pfeilsturm) {
    const e = groessteGruppe(N, 1.5, (o) => !inReich.includes(o));
    if (!e) return false;
    for (const o of nahe(N, e.x, e.y, 1.5)) treffe(N, o, s.dmg * 4, 'pfeil', String(tw.slot), s.durchschlag);
    N.fx.push({ typ: 'regen', x: e.x, y: e.y, r: 1.5, n: 24, gold: true, t: 1.0 });
  } else if (s.gefaengnis) {
    const e = inReich.sort((a, b) => b.hp - a.hp)[0];
    if (!e) return false;
    betaeube(e, 2.5, true); e.eis = true;
    N.fx.push({ typ: 'eisblock', x: e.x, y: e.y, r: 0.7, t: 2.5 });
  } else if (s.beben || s.feuermeer) {
    // 🌍 Erdbeben (Katapult) und 🔥 Feuermeer (Kanone): um die größte Gruppe in Reichweite (Katapult: nicht zu nah)
    const e = groessteGruppe(N, 1.5, (o) => !inReich.includes(o) || Math.hypot(o.x - tw.x, o.y - tw.y) < (s.mindest || 0) || !amBoden(o));
    if (!e) return false;
    if (s.beben) {
      for (const o of nahe(N, e.x, e.y, 2.5).filter(amBoden)) { betaeube(o, 1.5); treffe(N, o, s.dmg, 'stein', String(tw.slot)); }
      N.fx.push({ typ: 'beben', x: e.x, y: e.y, r: 2.5, t: 1.1 });
    } else {
      N.feuer.push({ x: e.x, y: e.y, r: 2, t: 5, dps: s.feuermeer, q: String(tw.slot) });
      N.fx.push({ typ: 'boom', x: e.x, y: e.y, r: 2, t: 0.6 });
    }
  } else if (s.tornado) {
    // 🌪️ Tornado (Sturmturm): wirft die größte Gruppe zurück, Anführer und Bosse halb so weit
    const e = groessteGruppe(N, 2, (o) => !inReich.includes(o) || imPortalNebel(o.x, o.y));
    if (!e) return false;
    for (const o of nahe(N, e.x, e.y, 2)) {
      if (imPortalNebel(o.x, o.y)) continue;
      stosse(o, istBoss(o) ? 1.25 : 2.5); betaeube(o, 0.5); o.unten = FLIEGER_UNTEN;
      treffe(N, o, s.dmg * 2, 'wind', String(tw.slot));
    }
    N.fx.push({ typ: 'frostring', x: e.x, y: e.y, r: 2, t: 0.9, farbe: '210, 255, 230' }, { typ: 'text', x: e.x, y: e.y - 0.7, text: '🌪️ Tornado!', farbe: '#dfffe8', t: 1 });
  } else if (s.sturm) {
    const ziele = N.feinde.filter((e) => e.hp > 0).sort((a, b) => a.rest - b.rest).slice(0, 5);
    if (!ziele.length) return false;
    ziele.forEach((e, i) => {
      treffe(N, e, s.dmg * 3, 'blitz', String(tw.slot));
      N.fx.push({ typ: 'wolke', x: e.x, y: e.y, t: 0.9 + i * 0.12, warte: i * 0.12 });
    });
  }
  return true;
}

// Wenn ein Gegner verpufft: Ansteckender Fluch, Glücksfunke (in nachtSchritt), Eisblume, Flammenkrone, Schattengewitter
function sterbeEffekte(N, e) {
  const T = N.T;
  if (T.fluch_spring && e.fluch > 0) {
    const weiter = naechste(N, e, 2.5, T.fluch_spring);
    for (const o of weiter) { o.fluch = Math.max(o.fluch || 0, 3); N.fx.push({ typ: 'magie', x1: e.x, y1: e.y, x2: o.x, y2: o.y, t: 0.3 }); }
  }
  if (T.eisblume && (e.bremse > 0 || (e.eis && e.stun > 0))) {
    for (const o of nahe(N, e.x, e.y, 1.2, e)) { betaeube(o, T.eisblume, true); o.eis = true; }
    N.fx.push({ typ: 'frostring', x: e.x, y: e.y, r: 1.2, t: 0.6 }, { typ: 'text', x: e.x, y: e.y - 0.3, text: '🌸', farbe: '#fff', t: 0.9 });
  }
  if (T.brand_spring && e.brand > 0) {
    const o = naechste(N, e, 2.5, 1)[0];
    if (o) { brennen(o, 3, Math.max(3, e.brandDps)); N.fx.push({ typ: 'magie', x1: e.x, y1: e.y, x2: o.x, y2: o.y, t: 0.3, gross: true }); }
  }
  if (T.schattengewitter && e.fluch > 0) {
    const weiter = naechste(N, e, 3, 2);
    for (const o of weiter) treffe(N, o, T.schattengewitter, 'blitz', 'schattengewitter');
    N.feuer.push({ x: e.x, y: e.y, r: 0.6, t: 2, dps: 3, q: 'schattengewitter' });
    if (weiter.length) { N.fx.push({ typ: 'blitz', punkte: [{ x: e.x, y: e.y }, ...weiter.map((o) => ({ x: o.x, y: o.y }))], t: 0.3 }); kombo(N, 'schattengewitter', e.x, e.y, 6); }
  }
}

// Fähigkeiten und Kombos, die regelmäßig von selbst wirken (Feuer am Gegner, Vulkan, Gletscher, Phönix …)
function talentSchritt(N) {
  const T = N.T, lebend = () => N.feinde.filter((e) => e.hp > 0), tor = () => lebend().sort((a, b) => a.rest - b.rest);
  // 🔥 Brennende Gegner
  for (const e of N.feinde) if (e.brand > 0 && e.hp > 0) {
    e.brand -= DT;
    treffe(N, e, e.brandDps * DT, 'feuer', 'brand', false, true);
    if (e.brand <= 0) e.brandDps = 0;
  }
  if (T.wolke) alle(N, 'wolke', 10, () => {
    const e = lebend().sort((a, b) => b.hp - a.hp)[0];
    if (!e) return false;
    treffe(N, e, T.wolke, 'blitz', 'wolke');
    N.fx.push({ typ: 'wolke', x: e.x, y: e.y, t: 1.0 });
  });
  if (T.glocke) alle(N, 'glocke', 15, () => {
    const nah = nahe(N, BURG.tor.x, BURG.y, 4.5);
    if (!nah.length) return false;
    for (const e of nah) betaeube(e, T.glocke);
    N.fx.push({ typ: 'glocke', x: BURG.tor.x, y: BURG.y, r: 4.5, t: 1.2 });
  });
  // --- Dreier-Kombos, die von selbst wirken ---
  if (T.irrlicht) alle(N, 'irrlicht', 8, () => {
    const ziele = lebend().sort((a, b) => (b.fluch > 0) - (a.fluch > 0) || a.rest - b.rest).slice(0, 3);
    if (!ziele.length) return false;
    for (const e of ziele) {
      treffe(N, e, T.irrlicht, 'magie', 'irrlicht');
      bremse(e, { bremse: 2, bremsFaktor: 0.5 }); e.fluch = Math.max(e.fluch || 0, 2);
      N.fx.push({ typ: 'flug', ico: '🔮', x1: HELD.x, y1: HELD.y, x2: e.x, y2: e.y, t: 0.7, farbe: ['#9fd8ff', '#ffb070'] });
    }
    kombo(N, 'irrlicht', ziele[0].x, ziele[0].y);
  });
  if (T.stern) alle(N, 'stern', 10, () => {
    const ziele = tor().slice(0, 3);
    if (!ziele.length) return false;
    ziele.forEach((e, i) => {
      for (const o of nahe(N, e.x, e.y, 0.8)) treffe(N, o, T.stern, 'feuer', 'stern');
      N.feuer.push({ x: e.x, y: e.y, r: 0.6, t: 2, dps: 3, q: 'stern' });
      N.fx.push({ typ: 'flug', ico: '🌠', x1: e.x + 2.5, y1: -1, x2: e.x, y2: e.y, t: 0.5 + i * 0.1, farbe: ['#fff6c0', '#ffd84a'] });
    });
    kombo(N, 'stern', ziele[0].x, ziele[0].y);
  });
  if (T.phoenix) alle(N, 'phoenix', 20, () => {
    const e = groessteGruppe(N, 1);
    if (!e) return false;
    for (const o of lebend()) if (Math.abs(o.y - e.y) < 1) { treffe(N, o, T.phoenix, 'feuer', 'phoenix'); brennen(o, 3, 3); o.fluch = Math.max(o.fluch || 0, 3); }
    N.fx.push({ typ: 'flug', ico: '🕊️', x1: BURG.tor.x, y1: e.y, x2: -1, y2: e.y, t: 1.2, gross: true, farbe: ['#ffd84a', '#ff7a3a', '#ff4a2a'] });
    kombo(N, 'phoenix', e.x, e.y);
  });
  if (T.polarlicht) alle(N, 'polarlicht', T.polarlicht, () => {
    if (!lebend().length) return false;
    for (const e of lebend()) { betaeube(e, 1.5); e.fluch = Math.max(e.fluch || 0, 2); }
    N.fx.push({ typ: 'licht', t: 0.6 });
    kombo(N, 'polarlicht', lebend()[0].x, lebend()[0].y);
  });
  if (T.nebel) alle(N, 'nebel', T.nebel, () => {
    if (!nahe(N, BURG.tor.x - 2, BURG.y, 3).length) return false;
    N.feuer.push({ x: BURG.tor.x - 2, y: BURG.y, r: 2.2, t: 4, dps: 0, bremse: 0.2, fluch: true, art: 'nebel', q: 'nebel' });
    kombo(N, 'nebel', BURG.tor.x - 2, BURG.y);
  });
  if (T.ableiter) alle(N, 'ableiter', 8, () => {
    let wirkt = false;
    for (const tw of N.tuerme) {
      const e = nahe(N, tw.x, tw.y, tw.w.reich + 1).sort((a, b) => a.rest - b.rest)[0];
      if (!e) continue;
      wirkt = true;
      treffe(N, e, T.ableiter, 'blitz', 'ableiter');
      N.fx.push({ typ: 'blitz', punkte: [{ x: tw.x, y: tw.y - 0.5 }, { x: e.x, y: e.y }], t: 0.3 });
    }
    if (!wirkt) return false;
    kombo(N, 'ableiter', N.held.x - 2, N.held.y);
  });
}

// Einen Gegner auf den Weg schicken (weg = Portal-Weg oder eigener Weg, z. B. für Minischleime)
// chef = 👑 Anführer: viel mehr Leben, etwas langsamer, dreifacher Torschaden, sechsfache XP
function feindNeu(N, art, weg, mehr = 1, chef = false) {
  const g = GEGNER[art], T = N.T, gross = chef || istGross(art), id = ++N.nr;
  // 🦇 Flieger nehmen die Luftlinie, kleine Flinke laufen querfeldein (nur vom Portal aus; Brut und Minischleime haben schon eigene Wege)
  if (weg.weg && weg.id !== 'brut' && weg.weg.length > 3 && !chef) weg = g.fliegt ? flugWeg(weg, id) : g.quer ? querWeg(weg, id) : weg;
  const hp = Math.round((chef ? CHEF_LEBEN(art) : g.hp) * mehr * (gross ? 1 - Math.min(0.6, T.boss_hp || 0) : 1));
  const e = { id, g: art, p: weg, hp, max: hp, d: 0, x: weg.weg[0][0], y: weg.weg[0][1], rest: 99, bremse: 0, bremsF: 1, stun: 0, rechts: true,
    gross, chef, stunVoll: !!T.boss_stun, bremsPlus: T.brems_dauer || 0, mehr, markiert: !!N.spaeher && (gross || g.hp >= SPAEHER_AB) };
  // 🛡️ Turmschild ab der ersten Endlosnacht (nicht für die kleine Brut der Bosse)
  const k = N.n - KAMPAGNE;
  e.turmschild = k >= 2 && weg.id !== 'brut' && (chef || id % turmschildJedes(k) === 0);
  e.anteil = N.anteil ?? 1;   // 💯 Anteil-Schaden wird bei hohem Ruhm kleiner (data.js anteilFaktor)
  e.haerte = k > 0 && !ENDLOS ? haerte() : 0;   // 🪨 Abgehärtet: erst nach der Kampagne
  // ⭐ Elite (data.js eliteAnteil, steigt mit Ruhm): ein fester Anteil der Monster, je Nacht eine Eigenschaft – nicht Brut, Anführer, Drache
  if (N.elite?.anteil && weg.id !== 'brut' && !chef && art !== 'drache' && ((id * 37) % 100) / 100 < N.elite.anteil) {
    e.elite = N.elite.art; e.max *= ELITE_LEBEN; e.hp = e.max;
  }
  N.feinde.push(e);
  if (chef || art === 'drache') N.fx.push({ typ: 'ansage', t: 3, text: BOSS_ART[art] ? `${chef ? '👑 ' + CHEF[art] : '🐉 Drache'}: ${BOSS_ART[art].kann}!` : `👑 ${CHEF[art]}!` });
  // 👾 Neues Monster (nur live): Karte im Monsterbuch, sobald gerade keine andere offen ist (nachtFrame)
  // (Minischleime gehören zum Schleim – dessen Karte erklärt sie schon, keine zweite Karte direkt hinterher)
  // Monsterkarte nur beim ersten Mal je Spieler (Durchlauf: in Burg 10 kamen Ratte, Wolf … noch einmal); im Monsterbuch der Burg steht es trotzdem
  if (N.live && !(P.monster ||= []).includes(art)) {
    P.monster.push(art); speichern();
    const kennt = (PROFIL.monster ||= []).includes(art);
    if (!kennt) { PROFIL.monster.push(art); profilSpeichern(); }
    if (art !== 'minischleim' && !kennt) (N.neueMonster ||= []).push(art);
  }
  return e;
}
const istBoss = (e) => GEGNER[e.g].boss || e.chef;   // lässt sich nicht wegpusten, kaum betäuben
// 👑 Dicke Bosse (Anführer, Trolle, Drachen) spucken immer wieder kleine Monster aus, die querfeldein aufs Tor rennen
const BRUT = { chef: { alle: 5, art: 'ratte', n: 2 }, troll: { alle: 7, art: 'minischleim', n: 2 }, drache: { alle: 4, art: 'wolf', n: 2 } };
// 👑🐉 Boss-Eigenheiten (Nutzerwunsch 2026-11-15: „Bosse sollen sich nicht nur wie ein Schadensschwamm anfühlen“):
// je Boss eine sichtbare Fähigkeit mit Konter. kann/hilft = Späherbericht und Ansage (je ein Satzteil).
const BOSS_ART = {
  ratte: { kann: 'ruft alle 5 s zwei Ratten', hilft: '🏹 Pfeilturm nah am Tor' },
  schleim: { kann: 'zerfällt bei halbem Leben in 4 Schleimklumpen', hilft: '💣 Kanone – trifft alle auf einmal' },
  wolf: { kann: 'heult alle 8 s – dann rennen alle Wölfe 3 s doppelt so schnell', hilft: '🧊 Eisturm bremst, 🛡️ Torwache hält fest' },
  ork: { kann: 'hebt alle 9 s den Schildwall: 4 s lang prallen Pfeile ab', hilft: '💣 Kanone, 🌩️ Blitz und Zauber treffen trotzdem' },
  geist: { kann: 'wird alle 8 s für 3 s zu Nebel – dann treffen Türme kaum', hilft: 'deine 🪄 Zauber treffen immer' },
  troll: { kann: 'heilt sich laufend, außer er brennt', hilft: '🔥 Feuer – 💣 Kanone oder ☄️ Meteor stoppt die Heilung' },
  drache: { kann: 'holt alle 10 s Luft und setzt dann den nächsten Turm 5 s außer Gefecht', hilft: '🧪 Giftturm schwächt ihn Stück für Stück; Türme verteilen; ❄️ Eisbombe, während er Luft holt, bricht den Feueratem ab' },
};
const bossArt = (e) => (e.chef ? (BOSS_ART[e.g] ? e.g : null) : e.g === 'drache' ? 'drache' : null);
const bossText = (g) => BOSS_ART[g] && `${g === 'drache' ? '🐉 Drache' : `👑 ${CHEF[g]}`}: ${BOSS_ART[g].kann}. Hilft: ${BOSS_ART[g].hilft}.`;
// ⭐ Elite-Monster (2026-11-15): Ruhm macht Monster nicht mehr endlos zäh, sondern bringt Eigenschaften, die man kontern muss.
// Je Nacht eine Art (n % 3), ein mit Ruhm wachsender Anteil der Monster (data.js eliteAnteil), ×ELITE_LEBEN Leben.
const ELITE_ARTEN = ['panzer', 'flink', 'zaeh'], ELITE_LEBEN = 1.5;
const ELITE_INFO = {
  panzer: { ico: '🛡️', name: 'gepanzert', kann: 'Türme machen 40 % weniger Schaden', hilft: '🧪 Gift und 🪄 Zauber treffen voll' },
  flink: { ico: '💨', name: 'flink', kann: 'laufen ein Drittel schneller', hilft: '🧊 Eisturm und ❄️ Eisbombe bremsen' },
  zaeh: { ico: '💚', name: 'zäh', kann: 'heilen sich langsam', hilft: '🔥 Feuer oder 🧪 Gift stoppt die Heilung' },
};
const eliteText = (n) => { const a = ELITE_INFO[ELITE_ARTEN[n % ELITE_ARTEN.length]], p = n <= KAMPAGNE ? 0 : Math.round(eliteAnteil() * 100); return p ? `⭐ Elite heute (${p} %): ${a.ico} ${a.name} – ${a.kann}. Hilft: ${a.hilft}.` : ''; };
function bossSchritt(N) {
  // ⭐💚 zähe Elite heilt sich, außer sie brennt oder ist vergiftet
  for (const e of N.feinde) if (e.elite === 'zaeh' && e.hp > 0 && e.hp < e.max && !(e.brand > 0) && !(e.gifS > 0) && !(e.feuerT > 0) && N.t - (e.trefferT ?? -9) > 2) e.hp = Math.min(e.max, e.hp + e.max * 0.03 * DT);
  for (const e of N.feinde) {
    const b = bossArt(e);
    if (!b || e.hp <= 0) continue;
    const ruhig = e.stun > 0;
    if (b === 'schleim' && !e.geteilt && e.hp < e.max / 2) {
      e.geteilt = true;
      for (let i = 0; i < 4; i++) {
        const seite = (i - 1.5) * 0.5, weg = [[e.x, e.y], [BURG.tor.x - 1.2, BURG.y + seite * 0.5], [BURG.tor.x, BURG.y]];
        let len = 0; for (let j = 1; j < weg.length; j++) len += Math.hypot(weg[j][0] - weg[j - 1][0], weg[j][1] - weg[j - 1][1]);
        feindNeu(N, 'minischleim', { id: 'brut', name: 'Brut', weg, len }, (e.mehr || 1) * 1.2);
      }
      N.fx.push({ typ: 'boom', x: e.x, y: e.y, r: 1, t: 0.5, farbe: '120, 220, 120' }, { typ: 'ansage', t: 2, text: '🟢 Der Schleimkönig zerfällt in Klumpen!' });
    }
    if (b === 'wolf' && !ruhig && (e.heul = (e.heul ?? 6) - DT) <= 0) {
      e.heul = 8;
      for (const o of N.feinde) if (o !== e && o.g === 'wolf' && o.hp > 0) o.rasend = 3;   // das ganze Rudel
      N.fx.push({ typ: 'frostring', x: e.x, y: e.y, r: 4, t: 0.6, farbe: '255, 120, 90' }, { typ: 'text', x: e.x, y: e.y - 0.8, text: '🐺 AUUUH!', farbe: '#ff9a7a', t: 1.2 });
    }
    if (b === 'ork') {
      if (e.schildwall > 0) e.schildwall -= DT;
      else if (!ruhig && (e.wallUhr = (e.wallUhr ?? 5) - DT) <= 0) { e.wallUhr = 9; e.schildwall = 4; N.fx.push({ typ: 'text', x: e.x, y: e.y - 0.8, text: '🛡️ Schildwall!', farbe: '#9fd0ff', t: 1.2 }); }
    }
    if (b === 'geist') {
      if (e.nebel > 0) e.nebel -= DT;
      else if ((e.nebelUhr = (e.nebelUhr ?? 4) - DT) <= 0) { e.nebelUhr = 8; e.nebel = 3; }
    }
    if (b === 'troll' && !(e.brand > 0) && !(e.feuerT > 0) && e.hp < e.max) {
      e.hp = Math.min(e.max, e.hp + e.max * 0.02 * DT);
      if ((e.heilFx = (e.heilFx || 0) - DT) <= 0) { e.heilFx = 1; N.fx.push({ typ: 'text', x: e.x, y: e.y - 0.7, text: '+💚', farbe: '#7dff9a', t: 0.8 }); }
    }
    if (e.feuerT > 0) e.feuerT -= DT;
    if (b === 'drache') {
      if (e.atem > 0) {
        if (ruhig) { e.atem = 0; N.fx.push({ typ: 'text', x: e.x, y: e.y - 0.9, text: '💨 Feueratem verpufft!', farbe: '#cfe8ff', t: 1.2 }); continue; }
        e.atem -= DT;
        if (e.atem <= 0) {
          const ziel = N.tuerme.filter((t) => !t.burg && !(t.verkohlt > 0)).sort((a, c) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(c.x - e.x, c.y - e.y))[0];
          if (ziel && Math.hypot(ziel.x - e.x, ziel.y - e.y) < 7) {
            ziel.verkohlt = 5;
            N.fx.push({ typ: 'boom', x: ziel.x, y: ziel.y, r: 1.1, t: 0.6, farbe: '255, 120, 40' }, { typ: 'text', x: ziel.x, y: ziel.y - 1, text: '🔥 5 s außer Gefecht', farbe: '#ffb070', t: 1.4 });
          }
        }
      } else if ((e.atemUhr = (e.atemUhr ?? 6) - DT) <= 0) {
        e.atemUhr = 10; e.atem = 2;
        N.fx.push({ typ: 'ansage', t: 1.8, text: '🐉 Der Drache holt Luft – jetzt ❄️ Eisbombe!' });
      }
    }
  }
  for (const tw of N.tuerme) if (tw.verkohlt > 0) tw.verkohlt -= DT;
}
// 🧪 Gift des Giftturms: Schichten stapeln bis giftMax, jeder Treffer frischt die Dauer auf; Schaden je Schicht und Sekunde
function vergifte(e, s, q, n = 1) {
  if (!e || e.hp <= 0) return;
  e.gifS = Math.min(Math.max(e.gifMax || 0, s.giftMax), (e.gifS || 0) + n);
  e.gifMax = Math.max(e.gifMax || 0, s.giftMax);
  e.gifT = s.giftDauer;
  e.gifDps = Math.max(e.gifDps || 0, s.gift + e.max * (s.giftProz || 0) * (e.anteil ?? 1));   // fester Teil + Anteil der max. Leben
  e.gifQ = q;
  if (s.aetzend) e.aetzend = Math.max(e.aetzend || 0, s.aetzend);
  if (s.laehm) e.laehm = Math.max(e.laehm || 0, s.laehm);
  if (s.todesgift) e.todesgift = true;
  if (s.seuche) e.seuche = s;
}
function giftSchritt(N) {
  for (const e of N.feinde) {
    if (!(e.gifS > 0) || e.hp <= 0) continue;
    e.gifT -= DT;
    if (e.gifT <= 0) { e.gifS = 0; continue; }
    const dmg = e.gifDps * e.gifS * (e.todesgift && e.gifS >= 8 ? 1.5 : 1) * DT;
    treffe(N, e, dmg, 'gift', e.gifQ, true, true);
  }
}
function brutSchritt(N) {
  for (const e of N.feinde.slice()) {
    // Brut: nur noch Rattenkönig, Troll und Drache – die anderen Anführer haben eigene Fähigkeiten (BOSS_ART)
    const b = e.chef ? (e.g === 'ratte' ? BRUT.chef : null) : BRUT[e.g];
    if (!b || e.hp <= 0 || e.stun > 0) continue;
    if ((e.brut ??= b.alle * 0.6) > 0) { e.brut -= DT; continue; }
    e.brut = b.alle;
    for (let i = 0; i < b.n; i++) {
      const seite = (i - (b.n - 1) / 2) * 0.6, weg = [[e.x, e.y], [BURG.tor.x - 1.2, BURG.y + seite * 0.5], [BURG.tor.x, BURG.y]];
      let len = 0; for (let j = 1; j < weg.length; j++) len += Math.hypot(weg[j][0] - weg[j - 1][0], weg[j][1] - weg[j - 1][1]);
      feindNeu(N, b.art, { id: 'brut', name: 'Brut', weg, len }, (e.mehr || 1) * 0.7);
    }
    N.fx.push({ typ: 'boom', x: e.x, y: e.y, r: 0.6, t: 0.4, farbe: '200, 120, 255' });
  }
}

function nachtSchritt(N) {
  if (N.ende) return;
  N.t += DT;
  N.wt += DT;
  while (N.si < N.spawns.length && N.spawns[N.si].t <= N.wt) {
    const s = N.spawns[N.si++], g = GEGNER[s.g];
    feindNeu(N, s.g, portal(s.p), s.mehr, s.chef);   // alle folgen dem Weg (querfeldein nur die Kleinen, die ein Boss ausspuckt)
  }
  wacheSchritt(N);
  // Felder am Boden: brennender Boden, Schnee und Nebel (bremse = Tempo darin, fluch = verflucht)
  for (const e of N.feinde) e.felder = 0;
  if (N.feuer.length > FEUER_STAPEL) N.feuer.sort((a, b) => (b.dps || 0) - (a.dps || 0));
  for (const f of N.feuer) {
    f.t -= DT;
    for (const e of N.feinde) {
      if (e.hp <= 0 || Math.hypot(e.x - f.x, e.y - f.y) > f.r || !amBoden(e)) continue;   // 🦇 Boden-Felder erreichen Flieger nicht
      if (f.dps && e.felder++ < FEUER_STAPEL) treffe(N, e, f.dps * DT, 'feuer', f.q, false, true);
      if (f.bremse) bremse(e, { bremse: 0.3, bremsFaktor: f.bremse });
      if (f.fluch) e.fluch = Math.max(e.fluch || 0, 0.5);
    }
  }
  N.feuer = N.feuer.filter((f) => f.t > 0);
  for (const e of N.feinde) {
    // 👑 Anführer stapfen langsamer (0,6): groß und schwer – so haben die Türme Zeit (der Leitwolf rannte sonst fast immer durchs Tor)
    let v = GEGNER[e.g].tempo * (e.chef ? 0.6 : 1) * (1 - Math.min(0.5, N.T.gegner_tempo || 0));
    // 🐉 Spieltest 2026-11-13: der Drache kam in jeder Drachennacht ans Tor. Jetzt wird er mit jedem Treffer müder:
    // bei vollem Leben volles Tempo, fast besiegt nur noch DRACHE_MUEDE davon (die Türme haben so mehr Zeit für ihn).
    if (e.g === 'drache') v *= DRACHE_MUEDE + (1 - DRACHE_MUEDE) * Math.max(0, e.hp / e.max);
    if (e.bremse > 0) { e.bremse -= DT; v *= e.bremsF; }
    if (e.rasend > 0) { e.rasend -= DT; v *= 2; }   // 🐺 vom Leitwolf angeheult
    if (e.laehm && e.gifS >= 5) v *= 1 - e.laehm;   // 🐌 Giftturm „Klebrig“
    if (e.elite === "flink") v *= 1.33;   // ⭐💨 flinke Elite
    v *= N.ruhmTempo || 1;   // Endlos: Ruhm macht Monster schneller (data.js RUHM_TEMPO)
    if (e.sturm) { e.stun = 0; e.bremse = 0; e.rueck = 0; e.gehalten = null; v = GEGNER[e.g].tempo * 3; }   // 🌅 Morgengrauen: Sturm aufs Tor
    if (e.unten > 0) e.unten -= DT;
    if (e.stun > 0) { e.stun -= DT; v = 0; } else e.eis = false;
    // von einem Soldaten festgehalten?
    if (e.gehalten && e.gehalten.ziel === e && e.gehalten.tot <= 0 && Math.hypot(e.gehalten.x - e.x, e.gehalten.y - e.y) < 0.7) v = 0;
    // 😵 Verwirrung: wer neu verflucht wird, läuft kurz rückwärts
    if (N.T.verwirrt && e.fluch > 0 && !e.warFluch && !istBoss(e)) e.rueck = N.T.verwirrt;
    e.warFluch = e.fluch > 0;
    if (e.rueck > 0) { e.rueck -= DT; v = -Math.abs(v) * 0.8; }
    e.d = Math.max(0, e.d + v * DT);
    const pt = wegPunkt(e.p, e.d), vor = wegPunkt(e.p, e.d + 0.05);
    // etwas seitlich versetzt (fest je Gegner), damit nicht alle genau auf einer Linie laufen
    // 🦊 Füchse nutzen die ganze Wegbreite und mehr (laufen weit verteilt)
    const dl = Math.hypot(vor.x - pt.x, vor.y - pt.y) || 1, quer = ((((e.id * 37) % 5) - 2) * (GEGNER[e.g].flink ? 0.22 : 0.11)) * Math.min(1, e.d, e.p.len - e.d);
    const nx = pt.x - ((vor.y - pt.y) / dl) * quer, ny = pt.y + ((vor.x - pt.x) / dl) * quer;
    if (Math.abs(nx - e.x) > 0.001) e.rechts = nx > e.x;   // Blickrichtung fürs Bild
    e.x = nx; e.y = ny; e.rest = e.p.len - e.d;
    // ⚠️ Anführer und Bosse kurz vor dem Tor: einmal warnen (Spieltest: die Niederlage kam sonst „aus dem Nichts“)
    if (N.live && !e.gewarnt && (e.chef || GEGNER[e.g].boss) && e.rest < 4 && e.hp > 0) {
      e.gewarnt = true;
      N.fx.push({ typ: 'ansage', t: 2.2, text: `⚠️ ${e.chef ? '👑 ' + CHEF[e.g] : GEGNER[e.g].name} ist gleich am Tor!` });
    }
    // 👑🐉 Bosse bleiben am Tor stehen und schlagen alle BOSS_TAKT s zu (betäubt/eingefroren nicht) – bis sie besiegt sind
    if (e.rest <= 0 && e.hp > 0 && istBoss(e)) {
      e.d = e.p.len;
      const name = e.chef ? CHEF[e.g] : GEGNER[e.g].name;
      if (!e.amMauer) {
        e.amMauer = true; e.torUhr = 0.6;
        e.durchEintrag = { name, dmg: 0, chef: e.chef, g: e.g, bleibt: true };
        (N.durch ||= []).push(e.durchEintrag);
        N.fx.push({ typ: 'ansage', t: 3, text: `${e.chef ? '👑' : '🐉'} ${name} schlägt aufs Tor ein: −${bossSchlag(e)} 🧱 alle ${BOSS_TAKT} s – besiege ihn!` });
      }
      if (!(e.stun > 0)) e.torUhr -= DT;
      if (e.torUhr <= 0) {
        e.torUhr = BOSS_TAKT;
        // 😡 Wut: jeder weitere Schlag +50 % – sonst steht ein riesiger Endlos-Drache minutenlang vor einer Mauer, die sich repariert
        e.torSchlaege = (e.torSchlaege || 0) + 1;
        const dmg = Math.max(1, Math.round(bossSchlag(e) * (1 + 0.5 * (e.torSchlaege - 1))) - (N.T.tor_schutz || 0));
        mauerTreffer(N, dmg, e);
        e.durchEintrag.dmg += dmg;
        N.wackeln = 0.3;
        N.fx.push({ typ: 'tor', t: 0.4 }, { typ: 'text', x: BURG.tor.x + 0.3, y: BURG.y - 0.6, text: `-${dmg} 🧱`, farbe: '#ff6b6b', t: 1 });
      }
    } else if (e.rest <= 0 && e.hp > 0) {
      const dmg = Math.max(1, GEGNER[e.g].schaden - (N.T.tor_schutz || 0));
      e.amTor = true;
      mauerTreffer(N, dmg, e);
      N.wackeln = 0.3;
      // 🚪 Durchgebrochen: das Monster rennt sichtbar ins Tor (statt einfach zu verschwinden), große Monster mit Ansage
      const name = e.chef ? CHEF[e.g] : GEGNER[e.g].name;
      (N.durch ||= []).push({ name, dmg, chef: e.chef, g: e.g });
      N.fx.push({ typ: 'tor', t: 0.4 }, { typ: 'text', x: BURG.tor.x + 0.3, y: BURG.y - 0.6, text: `-${dmg} 🧱`, farbe: '#ff6b6b', t: 1 },
        { typ: 'durch', g: e.g, x: e.x, y: e.y, chef: e.chef, t: 0.7 });
      if (istGross(e.g)) N.fx.push({ typ: 'ansage', t: 2.4, text: `🚪 ${name} bricht durchs Tor! −${dmg} 🧱` });
    }
  }
  if (N.wackeln > 0) N.wackeln -= DT;
  meteorSchritt(N); regenSchritt(N);
  const T = N.T, h = N.held;
  for (const e of N.feinde) {
    if (e.getroffen > 0) e.getroffen -= DT;
    if (e.sproedeT > 0) e.sproedeT -= DT;
    if (e.marke > 0) e.marke -= DT;
    if (e.fluch > 0) {
      e.fluch -= DT;
      // 🟣 Schattenflamme: Verfluchte brennen
      if (T.hoelle && e.hp > 0) { treffe(N, e, T.hoelle * DT, 'feuer', 'hoelle', false, true); if (!e.brennt) { e.brennt = true; kombo(N, 'hoelle', e.x, e.y); } }
    }
  }
  if (h.anim > 0) h.anim -= DT;
  if (N.ruf > 0) N.ruf -= DT;
  const turmEile = 1 + (T.wachposten && N.schild > 0 ? T.wachposten : 0) + (N.ruf > 0 ? T.kriegsruf || 0 : 0);
  if (T.wachposten && N.schild > 0 && N.feinde.length) kombo(N, 'wachposten', HELD.x - 1, HELD.y + 0.6, 15);
  for (const tw of N.tuerme) {
    // Türme schneller: 🗼 Wachposten (solange ein Schild liegt) und 📯 Kriegsruf (nach einem Zauber)
    tw.cd -= DT * turmEile;
    if (tw.verkohlt > 0) continue;   // 🐉 vom Feueratem getroffen: kurz außer Gefecht
    if (tw.cd <= 0 && schiesse(N, tw)) tw.cd = turmWerte(tw).takt;
    if (!tw.burg) turmSchritt(N, tw);
  }
  for (const z of N.zauber) {
    if (z.t > 0) z.t -= DT;
    // 🔋 Zweite Ladung: ist einer fertig, lädt der nächste schon
    if (z.t <= 0 && z.vorrat < Math.floor(T.ladung || 0)) { z.vorrat++; z.t = z.cd = zauberCd(T, z.name); }
    if (zauberBereit(z) && autoAn(N, z.name)) {
      const ort = autoZiel(N, z.name);
      if (ort && zaubere(N, z.name, ZAUBER[z.name].ziel ? ort : undefined)) { zauberVerbraucht(N, z, ZAUBER_SIM); if (T.echo) { z.echo = 1; z.ort = ort; } }
    }
    // 🔁 Echo: der Zauber kommt 1 s später noch einmal an derselben Stelle, halb so stark
    if (z.echo > 0 && (z.echo -= DT) <= 0) zaubere(N, z.name, ZAUBER[z.name].ziel ? z.ort : undefined, 0.5, true);
  }
  spezSchritt(N);
  talentSchritt(N);
  brutSchritt(N);
  bossSchritt(N);
  giftSchritt(N);
  if (N.live) funkeSchritt(N);
  // Besiegte Gegner: XP, 🎆 Funkenregen (kann weitere Gegner mitreißen)
  for (let runde = 0; runde < 5; runde++) {
    const tote = N.feinde.filter((e) => e.hp <= 0 && !e.amTor && !e.gezaehlt);
    if (!tote.length) break;
    for (const e of tote) {
      // 🦠 Seuche: die Giftschichten springen auf den nächsten Gegner
      if (e.seuche && e.gifS > 0) { const o = naechste(N, e, 2.5, 1)[0]; if (o) { vergifte(o, e.seuche, e.gifQ, e.gifS); N.fx.push({ typ: "text", x: o.x, y: o.y - 0.6, text: "🧪", farbe: "#8cff5a", t: 0.8 }); } }
      e.gezaehlt = true;
      N.besiegt++;
      if (N.T.chef_laden && (e.chef || GEGNER[e.g].boss)) for (const z of N.zauber) z.t = Math.min(z.t, 0);   // ⚡ Siegesrausch
      const xp = Math.round(((XP_GEGNER[e.g] || 1) * (e.chef ? CHEF_XP : 1) + (N.T.fluch_xp && e.fluch > 0 ? N.T.fluch_xp : 0)) * (N.ruhm || 1));   // ⭐ Ruhm: mehr XP
      N.xp += xp;
      nachtGold(N, (XP_GEGNER[e.g] || 1) * (e.chef ? CHEF_XP : 1) * N.goldJe, e.x, e.y);
      N.fx.push({ typ: 'tot', x: e.x, y: e.y, t: 0.5, ico: GEGNER[e.g].ico, g: e.g, chef: e.chef, links: e.rechts === false });   // Art und Blick nur fürs Bild (Umfallen)
      if (e.gross || (N.T.fluch_xp && e.fluch > 0)) N.fx.push({ typ: 'text', x: e.x, y: e.y - 0.5, text: `+${xp} XP`, farbe: '#c9b8ff', t: 1.2 });
      if (e.chef) N.fx.push({ typ: 'ansage', t: 2.2, text: `🏆 ${CHEF[e.g]} besiegt!` });
      // 💎 Beute: Anführer und Drachen füllen den Beutezähler (P.beute); ab 1 fällt ein Stein (Auswahl nach der Nacht)
      if (e.chef || GEGNER[e.g].boss) {
        N.beute = (N.beute || 0) + (GEGNER[e.g].boss ? BEUTE_DRACHE : BEUTE_ANFUEHRER) * (N.ruhm || 1);   // ⭐ Ruhm: öfter Beute
        if (N.live && !N.beuteAngesagt && P.beute + N.beute >= 1) {
          N.beuteAngesagt = true;
          N.fx.push({ typ: 'ansage', t: 2.6, warte: 1.2, text: '🪄 Ein Zauber fällt! Nach der Nacht darfst du wählen.' }, { typ: 'text', x: e.x, y: e.y - 0.7, text: '🪄', farbe: '#9fe8ff', t: 2 });
        }
      }
      sterbeEffekte(N, e);
      // 🎆 Funkenregen: wer selbst von Funken erledigt wurde, zerstiebt nicht noch einmal (sonst Kettenexplosion durch die ganze Welle)
      if (N.T.leiche && e.letzte !== 'leiche') {
        const r = 1 + (N.T.leiche_r || 0);
        // höchstens die 3 nächsten (Spieltest: in dichten späten Wellen machte der Funkenregen sonst fast ein Drittel des Schadens)
        N.feinde.filter((o) => o.hp > 0 && Math.hypot(o.x - e.x, o.y - e.y) <= r).sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y))
          .slice(0, 3).forEach((o) => treffe(N, o, e.max * N.T.leiche, 'chaos', 'leiche'));
        N.fx.push({ typ: 'boom', x: e.x, y: e.y, r, t: 0.3, farbe: '170, 80, 255' });
      }
      // 🟢 Schleim teilt sich: zwei kleine laufen von hier aus weiter aufs Tor zu (der Schleimkönig in zwei große)
      const kind = e.chef && GEGNER[e.g].teilt ? e.g : GEGNER[e.g].teilt;
      if (kind) for (const seite of [-0.35, 0.35]) {
        feindNeu(N, kind, { weg: [[e.x, e.y + seite], [BURG.tor.x - 1, BURG.y + seite], [BURG.tor.x, BURG.y]], len: Math.hypot(BURG.tor.x - 1 - e.x, BURG.y - e.y) + 1 }, e.mehr);
      }
    }
  }
  N.feinde = N.feinde.filter((e) => e.hp > 0 && !e.amTor);
  for (const f of N.fx) f.t -= DT;
  N.fx = N.fx.filter((f) => f.t > 0);
  if (N.hp <= 0) { N.hp = 0; N.ende = 'verloren'; return; }
  // 🌅 Morgengrauen (2026-11-15, gegen endlos lange Nächte): Hat eine Welle alles geschickt und dauert schon MORGEN_AB s,
  // stürmen die übrigen Monster das Tor – dreifaches Tempo, nicht mehr zu bremsen oder zu betäuben. So endet jede Welle bald,
  // und wer durchkommt, kostet trotzdem Mauer (einfach verschwinden lassen hätte Niederlagen verhindert).
  if (N.si >= N.spawns.length && N.feinde.length && N.wt > MORGEN_AB && N.sturmWelle !== N.welle) {
    N.sturmWelle = N.welle;
    // Kampagne (Nutzer: „dort soll es nicht hart werden“): die letzten Monster ziehen sich zurück; Endlos: sie stürmen das Tor
    if (N.n <= KAMPAGNE) {
      N.fx.push({ typ: 'ansage', t: 2.6, text: `🌅 Morgengrauen – die letzten ${N.feinde.length} Monster ziehen sich zurück.` });
      N.feinde = [];
    } else {
      for (const e of N.feinde) e.sturm = true;
      N.fx.push({ typ: 'ansage', t: 2.6, text: `🌅 Morgengrauen – die letzten ${N.feinde.length} Monster stürmen das Tor!` });
    }
  }
  // Welle ganz besiegt: Wellenbonus, dann Verschnaufpause (live) – oder die Nacht ist gehalten
  if (N.si >= N.spawns.length && !N.feinde.length) {
    if (N.welle >= N.wellen.length - 1) { N.ende = 'gehalten'; return; }
    if ((N.luecke += DT) < WELLE_ATEM) return;
    const wx = Math.round(welleXp(N.n) * (N.ruhm || 1));
    N.xp += wx;
    const wg = Math.round(welleXp(N.n) * N.goldJe);
    nachtGold(N, wg);
    N.fx.push({ typ: 'ansage', t: 2.4, text: `✅ Welle ${N.welle + 1} gehalten!${heldOffen() ? ` +${wx} XP` : ''}${wg ? ` · +${wg} 🪙` : ''}` });
    if (N.live) { N.zwischen = true; N.halt = true; return; }
    if (N.zwischenFn) N.zwischenFn(N);
    naechsteWelle(N);
  }
}

// Vorschau: dieselbe Nacht sofort durchrechnen. zwischen(N) = was in der Wellenpause passiert (Balance-Bot: Talente lernen)
function simNacht(n, zwischen) {
  const N = nachtZustand(n);
  N.zwischenFn = zwischen;
  while (!N.ende && N.t < 900) nachtSchritt(N);
  return N;
}
function risiko(n) {
  const N = simNacht(n), r = N.hp / N.max;
  if (N.ende === 'verloren') return { stufe: 'gefaehrlich', text: 'gefährlich' };
  if (r < 0.6) return { stufe: 'knapp', text: 'knapp' };
  return { stufe: 'sicher', text: 'sicher' };
}

// --- Live-Nacht ---
let N = null, nachtTempo = 1, nachtLetzt = 0, nachtRest = 0;

function nachtStart() {
  sockel();   // Grundzauber dieser Nacht (steine.js BASIS)
  if (erklaere('zauber', '', nachtStart)) return;   // vor der allerersten Nacht: so zaubert man
  // Ab der dritten Nacht kennt man alle Grundzauber: in jeder weiteren Burg hat man sie sofort (steine.js basisZahl)
  if (P.nacht >= BASIS.length && !WEIHNACHTEN && !PROFIL.gesehen?.zauberFrei) { (PROFIL.gesehen ||= {}).zauberFrei = true; profilSpeichern(); }
  P.phase = 'nacht';
  speichern();
  N = nachtZustand(P.nacht);
  N.live = true;   // nur hier werden Kombos entdeckt (nicht in der Vorschau)
  $('#scr-karte').innerHTML = '';   // Abend-Ansicht weg (sonst gäbe es #baupanel doppelt)
  zeigeScreen('nacht');
  uebergang('nacht');
  hud();
  nachtKnoepfe();
  nachtLetzt = performance.now();
  nachtRest = 0;
  nachtInfo();
  // Jederzeit: Turm antippen öffnet das Turmblatt (die Nacht steht still, solange es offen ist), freie Stelle = Bauplan
  const cv = $('#nachtCanvas');
  cv.onclick = (ev) => {
    if (!N || N.ende) return;
    const r = cv.getBoundingClientRect(), k = r.width / NFELD.w;
    const x = (ev.clientX - r.left) / k - 0.5, y = (ev.clientY - r.top) / k - 0.5;
    // ✨ Kombo-Funke getroffen?
    if (N.funke && !N.stand && Math.hypot(N.funke.x - x, N.funke.y - y) < 1.4) { funkeZuenden(N); return; }
    // 🎯 Zielen: der Zauber wirkt genau an der angetippten Stelle
    if (ZIELEN) {
      if (Math.hypot(x - HELD.x, y - HELD.y) > zauberReich(N.T, ZIELEN)) { toast('Zu weit weg – so weit wirft dein Held nicht (gelber Kreis).'); return; }
      if (!nahe(N, x, y, zauberR(N.T, ZIELEN) + ZAUBER_LEER).length) { toast('Dort ist kein Monster. Tippe näher an die Monster.'); return; }
      if (zauberVonHand(N, ZIELEN, { x, y })) { ZIELEN = null; $('#toast').classList.add('hidden'); }
      zauberLeiste();
      return;
    }
    // 👑 Bereite Turm-Fähigkeit über dem Turm angetippt?
    const tw = N.tuerme.find((t) => turmFaehigArt(t) && t.uhr <= 0 && Math.hypot(t.x - x, t.y - 0.95 - y) < 0.6);
    if (tw && !N.stand) { if (!turmVonHand(N, tw)) toast('Gerade kein Ziel in Reichweite.'); return; }
    feldTippen(x, y);   // Turm → Turmblatt; freie Stelle nur im Baumodus (Bauleiste rechts, karte.js)
  };
  BAU = null; BAUMODUS = null;
  bauSteuerung(cv);
  bauleisteRender(); bauOkZeigen();
  ZIELEN = null; ZIELPUNKT = null;
  // Beim Zielen folgt der Kreis der Maus bzw. dem Finger (nachtbild.js)
  if (!cv.dataset.zielt) {
    cv.dataset.zielt = '1';
    const merke = (ev) => { if (!ZIELEN) return; const r = cv.getBoundingClientRect(), k = r.width / NFELD.w; ZIELPUNKT = { x: (ev.clientX - r.left) / k - 0.5, y: (ev.clientY - r.top) / k - 0.5 }; };
    cv.addEventListener('pointermove', merke); cv.addEventListener('pointerdown', merke);
  }
  $('#zauberLeiste').innerHTML = '';
  N.leisteKey = null;
  zauberLeiste();
  requestAnimationFrame(nachtFrame);
}
// 👆 Erste Nacht: zeigt einmal, wie man zaubert (erst der Knopf, dann die Monster) – sobald eins in Reichweite kommt
const zauberMonster = () => N && naechsteAmTor(N).find((e) => Math.hypot(e.x - HELD.x, e.y - HELD.y) < zauberReich(N.T, 'meteor') - 0.5);
const naechsteAmTor = (N) => N.feinde.filter((e) => e.hp > 0).sort((a, b) => a.rest - b.rest);
function zauberFinger() {
  if (P.finger?.zaubern || FINGER || !zauberMonster() || !N.zauber.some((z) => z.name === 'meteor' && zauberBereit(z))) return;
  anleitung('zaubern', [
    { ziel: () => $('#zauberLeiste [data-z="meteor"]'), text: 'Tippe auf ☄️ Meteor', fertig: () => ZIELEN === 'meteor' || !!N?.gezaubert },
    { ziel: () => { const e = zauberMonster(); return e && { el: $('#nachtCanvas'), fx: (e.x + 0.5) / NFELD.w, fy: (e.y + 0.5) / NFELD.h }; }, text: 'Jetzt auf die Monster tippen!', fertig: () => !!N?.gezaubert },
  ], () => P.phase === 'nacht' && !!N && !N.ende);
}

// 🪄 Leiste unter dem Spielfeld: je Zauber und Turm-Fähigkeit ein Knopf mit Abklingring; Türme haben dazu einen 🤖 Auto-Schalter.
// Antippen, wenn bereit: Zauber mit Ziel wollen dann eine Stelle im Feld (ZIELEN – die Nacht läuft so lange in Zeitlupe), die anderen wirken sofort.
// Tasten 1–9 wie die Knöpfe. Gezeichnet wird nur neu, wenn sich die Liste ändert; sonst nur Ring und Zustand.
let ZIELEN = null, ZIELPUNKT = null;
const ZIEL_TEMPO = 0.3;
function leisteEintraege() {
  const zauber = N.zauber.map((z) => ({ key: z.name, ico: ZAUBER[z.name].ico, name: ZAUBER[z.name].name, rest: z.vorrat > 0 ? 0 : Math.max(0, z.t), voll: z.cd || zauberCd(N.T, z.name), mehr: z.vorrat > 0 && N.T.ladung ? z.vorrat + (z.t <= 0 ? 1 : 0) : 0, zauber: true }));
  const tuerme = N.tuerme.filter(turmFaehigArt).map((tw) => {
    const art = turmFaehigArt(tw);
    return { key: 't' + tw.slot, ico: TURM_FAEHIG[art][0], name: `${TURM_FAEHIG[art][1]} (Turm ${tw.slot + 1})`, rest: Math.max(0, tw.uhr ?? tw.w[art]), voll: tw.w[art], tw };
  });
  return [...zauber, ...tuerme];
}
function zauberLeiste() {
  const box = $('#zauberLeiste');
  if (!box || !N) return;
  const liste = leisteEintraege(), key = liste.map((e) => e.key).join(',');
  if (key !== N.leisteKey) {
    N.leisteKey = key;
    box.innerHTML = liste.map((e, i) => `<div class="zfeld"><button class="zknopf" data-z="${e.key}" title="Taste ${i + 1}"><span class="zring"></span><span class="zuhr"></span><span class="zico">${e.ico}</span><span class="zname">${esc(e.name)}</span><span class="ztaste">${i + 1}</span></button>
      ${e.zauber ? '' : `<label class="zauto"><input type="checkbox" data-auto="${e.key}" ${(P.zauberAuto || {})[e.key] !== false ? 'checked' : ''}> 🤖 Auto</label>`}</div>`).join('');
    for (const b of box.querySelectorAll('[data-z]')) b.onclick = () => leisteKlick(b.dataset.z);
    for (const c of box.querySelectorAll('[data-auto]')) c.onchange = () => { (P.zauberAuto ||= {})[c.dataset.auto] = c.checked; speichern(); };
  }
  for (const e of liste) {
    const b = box.querySelector(`[data-z="${e.key}"]`);
    if (!b) continue;
    b.style.setProperty('--p', e.voll ? 1 - e.rest / e.voll : 1);
    b.classList.toggle('bereit', e.rest <= 0);
    b.classList.toggle('zielt', ZIELEN === e.key);
    const uhr = e.rest > 0 ? String(Math.ceil(e.rest)) : e.mehr > 1 ? `×${e.mehr}` : '', u = b.querySelector('.zuhr');
    if (u.textContent !== uhr) u.textContent = uhr;
  }
}
function leisteKlick(key) {
  if (!N || N.ende || N.stand) return;
  const e = leisteEintraege().find((x) => x.key === key);
  if (!e) return;
  if (e.rest > 0) { toast(`${e.ico} ${e.name} lädt noch.`); return; }
  if (e.tw) { if (!turmVonHand(N, e.tw)) toast('Gerade kein Ziel in Reichweite.'); return; }
  if (ZAUBER[key].ziel) { ZIELEN = ZIELEN === key ? null : key; ZIELPUNKT = null; zauberLeiste(); if (ZIELEN) toast(key === 'meteor' ? '🎯 Wohin? Der ☄️ Meteor fällt fast eine Sekunde – ziele ein Stück VOR die Monster.' : `🎯 Tippe ins Feld: Wohin soll ${e.ico} ${e.name}?`); return; }
  if (!zauberVonHand(N, key)) toast('Gerade ist kein Monster auf dem Feld.');
}
document.addEventListener('keydown', (ev) => {
  if (!N || P.phase !== 'nacht' || karteOffen() || !/^[1-9]$/.test(ev.key)) return;
  const e = leisteEintraege()[+ev.key - 1];
  if (e) leisteKlick(e.key);
});

// Hauptknopf: Tempo (läuft) oder Weiter (⏸ angehalten); links ⏸ Pause und ✨ Talente
function nachtKnoepfe() {
  if (N && N.zwischen) {
    haupt(`▶ Welle ${N.welle + 2} 👑`, () => { N.halt = false; N.zwischen = false; naechsteWelle(N); nachtInfo(); nachtKnoepfe(); });
    // 👆 Erste Nacht (Nutzerwunsch 2026-11-15): zeigen, wo Welle 2 startet
    if (N.n === 1) anleitung('welle2', [{ ziel: () => $('#hauptBtn'), text: 'Bereit? Hier startest du Welle 2!', fertig: () => !N || !N.zwischen }], () => P.phase === 'nacht');
  }
  else if (N && N.halt) haupt('▶ Weiter', () => { N.halt = false; nachtInfo(); nachtKnoepfe(); });
  else haupt(`⏩<span class="lbl"> Tempo</span> ${nachtTempo}×`, () => {
    nachtTempo = nachtTempo >= 4 ? 1 : nachtTempo * 2;
    $('#hauptBtn').innerHTML = `⏩<span class="lbl"> Tempo</span> ${nachtTempo}×`;
  });
  const frei = punkteFrei() + Math.max(0, spezPunkte()), knoepfe = [];
  if (N && !N.halt) knoepfe.push({ label: '⏸<span class="lbl"> Pause</span>', title: 'Anhalten: Mauer reparieren, Torwache, bauen', fn: () => { N.halt = true; nachtInfo(); nachtKnoepfe(); }, cls: 'leise' });
  if ((P.xp && heldOffen()) || frei > 0) knoepfe.push({ label: `✨<span class="lbl"> Talente</span>${frei > 0 ? ` <span class="badge">${frei}</span>` : ''}`, title: 'Talentbaum (die Nacht wartet)', fn: talentBlatt, cls: frei > 0 ? 'gruen puls' : 'leise' });
  neben(knoepfe);
}

// ⏸ Angehalten: unter dem Spielfeld Mauer, Reparatur und Torwache (damit das Spielfeld nicht springt)
function nachtInfo() {
  $('#nachtInfo').innerHTML = '';
  if (!N || !N.halt) { $('#nachtBau').innerHTML = ''; return; }
  SEL = null; KAUF = null;
  const frei = punkteFrei();
  $('#nachtBau').innerHTML = `<div class="pausebrett">${N.zwischen
    ? `<b>✅ Welle ${N.welle + 1} gehalten!</b><span class="hinweis">${frei > 0 ? `Oben ✨ Talente: ${frei} Punkt${frei > 1 ? "e" : ""} frei. ` : ""}Bauen geht jetzt auch. Weiter mit „▶ Welle ${N.welle + 2}“ oben.</span>`
    : '<b>⏸ Pause</b><span class="hinweis">Turm antippen = ausbauen.</span>'}</div>
    <div class="baupanel" id="baupanel" style="margin-top:8px"></div>`;
  renderBau();
}

// Angehalten (⏸ oder ein offenes Blatt): XP gutschreiben, damit Talente gelernt werden können
function nachtAnhalten() {
  if (N.xp) { P.xp += N.xp; N.xp = 0; speichern(); hud(); }
}

function nachtFrame(now) {
  if (!N || P.phase !== 'nacht') return;
  const steht = N.halt || karteOffen();
  if (steht && !N.stand) { nachtAnhalten(); if (N.zwischen) { nachtKnoepfe(); nachtInfo(); } }
  // Weiter nach dem Anhalten: Gebautes und Gelerntes zählt sofort
  if (!steht && N.stand) { nachtAufstellen(N, false); SEL = null; nachtKnoepfe(); }
  N.stand = steht;
  // ⏩ Zeitraffer: solange kein Gegner in Reichweite eines Turms oder des Helden ist, läuft die Nacht 4× so schnell
  N.raffer = !N.funke && !N.feinde.some((e) => N.tuerme.some((tw) => Math.hypot(e.x - tw.x, e.y - tw.y) <= tw.w.reich + 0.5))
    && !N.feinde.some((e) => Math.hypot(e.x - HELD.x, e.y - HELD.y) <= 9)
    && !N.fx.some((f) => f.typ !== 'text' && (f.typ !== 'ansage' || f.banner));   // das Wellen-Banner soll man lesen können
  if (steht) nachtRest = 0;
  else nachtRest += Math.min(0.25, (now - nachtLetzt) / 1000) * (ZIELEN ? ZIEL_TEMPO : nachtTempo * (N.raffer ? 4 : 1));   // 🎯 beim Zielen Zeitlupe
  nachtLetzt = now;
  while (nachtRest >= DT && !N.ende && !N.halt) { nachtSchritt(N); nachtRest -= DT; }
  // Ein Zeichenfehler darf die Nacht nie anhalten (die Schleife bestellt das nächste Bild erst am Ende)
  try { zeichneNacht($('#nachtCanvas'), N, { sel: SEL, bauen: steht, plan: bauPlan() }); } catch (e) { console.error(e); }
  if (N.ende) { setTimeout(nachtEnde, 600); return; }
  // Kombo-Karten erst in der Wellenpause (Durchlauf: 4 Karten nacheinander mitten im Kampf); der Rest steht auf der Ergebniskarte
  if (N.neueKombos?.length && N.zwischen && !karteOffen()) { const ids = N.neueKombos.splice(0); komboKarte(ids[0], ids.slice(1)); }
  // 👾 Keine Monsterkarte mitten in der Nacht (Nutzerwunsch 2026-11-15: am Anfang unwichtig) – neue Monster stehen
  // im Monsterbuch, ab Nacht 3 nennt die Ergebniskarte sie mit dem Weg dorthin
  zauberLeiste();
  zauberFinger();
  // Aufstieg mitten in der Nacht: Talente-Knopf bekommt sein Abzeichen
  const lv = heldLevel(P.xp + N.xp).level;
  if (N.knopfLevel !== lv) { if (N.knopfLevel !== undefined && !steht) { P.xp += N.xp; N.xp = 0; speichern(); hud(); nachtKnoepfe(); } N.knopfLevel = lv; }
  requestAnimationFrame(nachtFrame);
}

// Für Tests im Hintergrund-Tab: Nacht sofort zu Ende rechnen
function nachtSofort() {
  while (N && !N.ende) nachtSchritt(N);
}

// 📊 Schadensbilanz nach der Nacht: drei Gruppen (Türme, Held, Talente & Wache) mit Balken, bester Turm und Tipp für den schwächsten
const BILANZ_NAMEN = { wache: '🛡️ Torwache', baum: '🌳 Uralter Baum', gift: '🧪 Zerfall', leiche: '🎆 Funkenregen', entropie: '🍂 Entropie',
  riss: '🌀 Chaosriss', dornen: '🌿 Dornen', hoelle: '🟣 Schattenflamme', gewitter: '⛈️ Gewitterschild', spiegel: '🪞 Spiegelschild', hinrichtung: '🌬️ Wegpusten',
  funken: '🎇 Funkenflug', feuerwall: '🏮 Feuerwall', glut: '🌠 Glutpfeile', blitzpfeile: '🌟 Blitzpfeile',
  brand: '🔥 Brennen', zuendgas: '💥 Zündgas', splitter: '💠 Splittereis', schnee: '🌨️ Schneefeld', donner: '💥 Donnerschlag',
  wolke: '☁️ Gewitterwolke', dornschild: '🌵 Dornenschild', splitterpfeil: '🪶 Splitterpfeile',
  dampf: '♨️ Dampfwolke', irrlicht: '🔮 Irrlichter', stern: '🌠 Sternschnuppen', feuerwerk: '🎆 Feuerwerk', schattengewitter: '🌩️ Schattengewitter',
  funke: '🔗 Kombo-Ausbruch', eule: '🦉 Wächtereule', drachling: '🐲 Drachling', phoenix: '🕊️ Phönix', kristall: '🔷 Kristallmauer', polarstrahl: '🔦 Polarstrahl', ableiter: '🗼 Blitzableiter', jagd: '🐺 Gewitterjagd' };
// mitTipp: den Hinweis auf einen schwachen Turm nur geben, wenn es auch eng war (Spieltest: ein Turm am Ende des Wegs trifft
// wenig, weil die anderen vorher alles erledigen – das ist gut so und kein Grund, ihn zu verkaufen)
function bilanzHtml(schaden, turmArt = {}, mitTipp = true, verloren = false) {
  // auch Türme, die gar nicht getroffen haben (0) – gerade die sind für den Tipp wichtig
  const eintraege = [...Object.entries(schaden).filter(([, d]) => d >= 1), ...Object.keys(turmArt).filter((q) => !(schaden[q] >= 1)).map((q) => [q, 0])];
  if (!eintraege.length) return '<p>–</p>';
  const gesamt = Math.max(1, eintraege.reduce((s, [, d]) => s + d, 0)), max = Math.max(1, ...eintraege.map(([, d]) => d));
  const gruppen = { turm: [], held: [], mehr: [] };
  for (const [q, d] of eintraege) {
    const art = turmArt[q] || P.tuerme[q]?.art;   // auch Türme, die in der Pause verkauft wurden
    if (art) gruppen.turm.push({ q, d, name: `${TUERME[art].ico} ${TUERME[art].name} <span class="hinweis">Nr. ${+q.split('~')[0] + 1}${P.tuerme[q.split('~')[0]]?.art === art && !q.includes('~') ? '' : ' · verkauft'}</span>` });
    else if (ZAUBER[q]) gruppen.held.push({ q, d, name: `${ZAUBER[q].ico} ${ZAUBER[q].name}` });
    else gruppen.mehr.push({ q, d, name: BILANZ_NAMEN[q] || q });
  }
  const anteil = (d) => Math.round((d / gesamt) * 100);
  const zeile = (z) => `<div class="bilzeile"><span class="bname">${z.name}</span><span class="bbalken"><i style="width:${Math.max(2, (z.d / max) * 100)}%"></i></span><span class="bwert">${Math.round(z.d)}</span></div>`;
  const block = (titel, liste) => {
    if (!liste.length) return '';
    const summe = liste.reduce((s, z) => s + z.d, 0);
    return `<div class="bgruppe"><div class="btitel"><b>${titel}</b><span>${anteil(summe)} %</span></div>${liste.sort((a, b) => b.d - a.d).map(zeile).join('')}</div>`;
  };
  // bester Turm und – wenn ein Turm kaum etwas getan hat – ein Tipp
  const tuerme = gruppen.turm.slice().sort((a, b) => b.d - a.d);
  let tipp = '';
  if (tuerme.length) tipp += `<p class="hinweis">⭐ Bester Turm: ${tuerme[0].name} mit ${anteil(tuerme[0].d)} % des Schadens.</p>`;
  const schwach = tuerme.length > 1 && tuerme[tuerme.length - 1];
  if (mitTipp && schwach && schwach.d < tuerme[0].d * 0.25) tipp += `<p class="hinweis">💡 ${schwach.name} hat wenig getroffen. Vielleicht passt dort eine andere Turmart oder ein Ausbau?</p>`;
  // Bei einer Niederlage: konkrete nächste Schritte (Spieltest 2026-11-13: „baue mehr Türme“ allein half nicht)
  if (verloren) {
    const schritte = [], arten = new Set(Object.values(P.tuerme || {}).map((t) => t.art)), zahl = Object.keys(P.tuerme || {}).length;
    const heldAnteil = anteil(gruppen.held.reduce((s, z) => s + z.d, 0));
    if (typeof punkteFrei === 'function' && punkteFrei() > 0) schritte.push(`Du hast ${punkteFrei()} Talentpunkt${punkteFrei() === 1 ? '' : 'e'} frei – lerne sie im ✨ Talentnetz.`);
    const drin = (P.sockel || []).filter((s) => s != null).length;
    if (drin < sockelZahl() && Object.keys(P.steine || {}).length > drin) schritte.push('Ein Zauberplatz ist leer – setze einen Zauber ein (✨ Talente → 🪄 Zauber).');
    if (zahl && arten.size === 1) schritte.push(`Du hast nur ${TUERME[[...arten][0]].ico} ${TUERME[[...arten][0]].name}. Jede Turmart hat Stärken und Schwächen – mische sie.`);
    const billigster = Object.values(P.tuerme || {}).filter((t) => turmStufe(t) < MAX_STUFE).map((t) => ausbauPreis(t.art, turmStufe(t))).sort((a, b) => a - b)[0];
    if (billigster && P.gold >= billigster) schritte.push(`Du hast ${P.gold} 🪙 – genug für einen Ausbau (Turm antippen).`);
    if (zahl && heldAnteil < 8 && !schritte.length) schritte.push('Du hast kaum gezaubert. Tippe nachts unten auf ☄️ oder ❄️ und dann auf die Monster – das hilft genau dann, wenn es eng wird.');
    if (schritte.length) tipp += `<p class="hinweis">🧭 <b>Was jetzt hilft:</b> ${schritte.slice(0, 3).join(' ')}</p>`;
  }
  return `<div class="bilanz">${block('🏰 Türme', gruppen.turm)}${block('🧙 Deine Zauber', gruppen.held)}${block('✨ Talente und Wache', gruppen.mehr)}</div>${tipp}`;
}

// 💡 Warum kam etwas durchs Tor – und was hilft? (Spieltest 2026-11-13: „4× Greif durchs Tor“ ohne Grund half nicht weiter)
// durch = N.durch; liefert HTML mit höchstens drei Tipps, passend zu den Monsterarten und den eigenen Türmen.
const LUFT_TUERME = ['pfeil', 'kanone', 'blitz', 'eis', 'wind', 'gift'];   // treffen Flieger (Katapult nur am Boden)
function durchTipps(durch) {
  if (!durch?.length) return '';
  const arten = new Set(durch.map((d) => (GEGNER[d.g]?.boss ? 'boss' : d.chef ? 'chef' : d.g)));
  const tuerme = Object.values(P.tuerme || {}).map((t) => t.art);
  const name = (a) => `${TUERME[a].ico} ${TUERME[a].name}`;
  const tipps = [];
  if ([...arten].some((g) => GEGNER[g]?.fliegt)) {
    const luft = tuerme.filter((a) => LUFT_TUERME.includes(a));
    if (!luft.length) {
      const billig = ['pfeil', 'blitz'].filter((a) => turmOffen(a)).sort((a, b) => turmPreis(a) - turmPreis(b))[0] || 'pfeil';
      const kat = tuerme.includes('katapult');
      const knapp = P.gold < turmPreis(billig);
      tipps.push(`🦇 <b>Flieger</b> fliegen über den Weg hinweg. ${kat ? 'Dein Katapult trifft sie nicht – ' : ''}keiner deiner Türme erreicht sie in der Luft. Baue einen ${name(billig)}${turmOffen('blitz') && billig !== 'blitz' ? ` oder ${name('blitz')}` : ''} nah am Tor${turmOffen('eis') ? `, ein ${name('eis')} holt sie zusätzlich zu Boden` : ''}.${knapp && kat ? ` Zu wenig Gold? Verkaufe ein Katapult (Turm antippen → Verkaufen) und baue dafür einen ${name(billig)}.` : ''}`);
    } else tipps.push(`🦇 <b>Flieger</b> nehmen die Luftlinie zum Tor. Nur ${luft.length === 1 ? 'ein Turm trifft' : `${luft.length} Türme treffen`} sie (${[...new Set(luft)].map(name).join(', ')}). Stelle ${luft.length === 1 ? 'einen zweiten' : 'sie'} nah ans Tor oder baue sie aus – ein ${name('eis')} holt sie zu Boden, dann helfen auch Katapult und Torwache.`);
  }
  if (arten.has('fuchs') || arten.has('ratte') || arten.has('wolf')) tipps.push('🦊 <b>Flinke Monster</b> (Füchse, Ratten, Wölfe) laufen schnell und oft querfeldein. Ein 🏹 Pfeilturm schießt schnell und trifft sie gut – stelle ihn nah ans Tor. Auch eine stärkere 🛡️ Torwache hält sie fest.');
  if (arten.has('chef') || arten.has('troll') || arten.has('ork') || arten.has('felsling')) tipps.push('👑 <b>Zähe Monster</b> (Anführer, Trolle, Orks) haben viel Leben. Hilfe: 💣 Kanone, Türme ausbauen (Turm antippen), 🧊 Eis bremst sie, eine stärkere Mauer hält mehr aus (🛡️ Burg stärken).');
  if (arten.has('boss')) tipps.push('🐉 <b>Der Drache</b> ist sehr zäh und Feuer prallt ab. Baue Türme entlang des ganzen Wegs aus, 🧊 Eis und Betäuben bremsen ihn – je mehr Leben er verliert, desto langsamer wird er. Türme am Anfang des Wegs lohnen sich gegen ihn.');
  return tipps.slice(0, 3).map((t) => `<p class="hinweis durchtipp">💡 ${t}</p>`).join('');
}

// 💪 „Deine Stärke“ (Wegknoten): was in dieser Nacht am meisten Schaden gemacht hat – Türme oder Zauber
function staerkeMerken(N) {
  const s = { turm: 0, zauber: 0 };
  for (const [q, d] of Object.entries(N.schaden || {})) {
    if (/^\d/.test(q)) s.turm += d;
    else if (ZAUBER[q]) s.zauber += d;
  }
  const best = Object.entries(s).sort((a, b) => b[1] - a[1])[0];
  if (best[1] > 0) P.staerke = best[0];
}

let nachtKombos = [];   // in der Nacht entdeckte Kombos, deren Karte noch nicht kam (stehen auf der Ergebniskarte)
function nachtEnde() {
  if (!N) return;   // schon abgerechnet
  ZIELEN = null;
  $('#zauberLeiste').innerHTML = '';
  const n = N.n, sieg = N.ende === 'gehalten';
  staerkeMerken(N);
  const bilanz = bilanzHtml(N.schaden, N.turmArt, N.ende !== 'gehalten' || !!(N.durch || []).length, N.ende !== 'gehalten');
  // 🚪 Wer kam durchs Tor? (damit klar ist, warum die Mauer Leben verloren hat)
  const durchGr = {};
  for (const d of (N.durch || []).filter((x) => x.dmg > 0)) { const x = (durchGr[d.name] ||= { n: 0, dmg: 0, chef: d.chef }); x.n++; x.dmg += d.dmg; }
  const durchListe = Object.entries(durchGr).sort((a, b) => b[1].dmg - a[1].dmg).map(([name, x]) => `${x.chef ? '👑 ' : ''}${x.n > 1 ? `${x.n}× ` : ''}${name} (−${x.dmg} 🧱)`).join(', ');
  const durchZeile = durchListe ? `<p class="hinweis">🚪 <b>Durchs Tor gekommen:</b> ${durchListe}. Kleine Monster rennen durchs Tor (einmal Schaden). 👑 Anführer und 🐉 Drachen bleiben am Tor und schlagen alle ${BOSS_TAKT} s zu – jedes Mal fester –, bis du sie besiegst. Ist die Mauer bei 0, fällt die Burg.</p>${durchTipps(N.durch)}` : '';
  // XP: je besiegtem Gegner, dazu ein Bonus für jede gehaltene Welle; verloren = halbe XP
  const xp = Math.round(sieg ? N.xp + welleXp(n) * (N.ruhm || 1) : N.xp / 2), vorher = N.levelStart ?? heldLevel().level;
  P.xp += xp;
  const neu = heldLevel().level - vorher;
  // 🪙 Nacht-Gold: Kopfgeld (live schon gezahlt) + Rest + Bonus für die letzte Welle, wenn gehalten
  const gold = Math.round(N.gold + (sieg ? welleXp(n) * N.goldJe : 0));
  P.gold += Math.max(0, gold - N.goldGezahlt);
  P.nachtVorschuss = 0;
  const voll = N.goldJe / (N.ruhm || 1) >= NACHT_GOLD, besiegt = N.besiegt;
  // ⭐ Ruhm: verloren = ein Teil weg (die nächsten Nächte werden leichter), gehalten = kommt zurück bzw. wächst (data.js)
  const rekVorher = ruhmRekord();
  const ruhmPlus = ruhmNachNacht(sieg, n, N), ruhmNach = ruhm();
  P.komboLadung = N.ausbruch ? KOMBO_LADUNG : Math.min(KOMBO_LADUNG, N.komboLadung || 0);
  // 🏅 neue Abzeichen: 🏆 Kampf (Ruhm-Rekord dieser Nacht) und ⭐ Programmieren (Sterne seit der letzten Nacht) – je mit Schatz (abzeichen.js)
  const sternVorher = P.abzSterne ?? 0;   // alte Stände: alle schon verdienten Programmier-Abzeichen einmal zeigen
  P.abzSterne = sternePunkte();
  const juwelNeu = juwelNachNacht(sieg, true);   // 💎 Juwel gefunden? (nur LK/Endlos, wenn eine Fassung gelernt ist)
  const abzZeile = abzNeuHtml('kampf', abzeichenNeu('kampf', rekVorher)) + (abzLeiterDa('stern') ? abzNeuHtml('stern', abzeichenNeu('stern', sternVorher)) : '')
    + (juwelNeu ? `<div class="abzneu"><i>${juwelNeu.ico}</i><div><b>Neues Juwel: ${esc(juwelNeu.name)}!</b><br><span class="hinweis">${esc(juwelNeu.text)} Einsetzen im ✨ Talentnetz an einer 💎 Fassung.</span></div></div>` : '');
  const ruhmZeile = ruhmPlus < 0 ? `<p class="hinweis">🏆 Ruhm −${-ruhmPlus} für die Niederlage (jetzt ${ruhmNach}): Die Monster der nächsten Nacht sind schwächer.</p>`
    : ruhmPlus > 0 ? `<p class="hinweis">🏆 Ruhm jetzt ${ruhmNach} (+${ruhmPlus} ${P.ruhmGrund ? `– ${P.ruhmGrund}! Die Kunde verbreitet sich, stärkere Monster kommen` : 'für den Sieg – er spricht sich herum'}).</p>` : '';
  // 💎 Beute: Zähler voll → ein Angebot aus zwei Steinen (bleibt gespeichert, bis gewählt)
  P.beute = (P.beute ?? 1) + (N.beute || 0);
  if (P.beute >= 1 && !P.beuteWahl) { P.beute -= 1; P.beuteWahl = beuteAngebot(); if (!P.beuteWahl.length) P.beuteWahl = null; }
  P.tag++;
  P.phase = 'morgen';
  nachtKombos = N.neueKombos || [];
  const neueMonster = n >= 3 ? (N.neueMonster || []).filter((a) => GEGNER[a]) : [];   // 👾 erst ab Nacht 3 erwähnen
  if (neueMonster.length) P.gesehen.monster = true;   // ab jetzt steht das Monsterbuch auch im Heft
  roboMorgen();   // 🤖 die Roboter arbeiten im Morgengrauen
  if (sieg) { P.nacht++; P.rekord = Math.max(P.rekord, n); P.niederlagen = 0; } else P.niederlagen++;
  speichern();
  N = null;
  const neuerPlatz = platzZahl(heldLevel().level) > platzZahl(vorher);   // 🪄 mit dem Level kommt ein Zauberplatz dazu
  const kopfgeldTipp = voll || ENDLOS || P.gesehen.kopfgeldTipp || !(P.gesehen.nachtgold || PROFIL.gesehen?.nachtgold) ? '' : '<p class="hinweis">💡 Volles Kopfgeld gibt es, wenn alle Aufgaben dieser Burg gelöst sind.</p>';
  const durchZahl = Object.values(durchGr).reduce((s, x) => s + x.n, 0);
  hud();   // Ruhm, Level und Gold oben gleich neu (Spieltest: nach einer Niederlage stand dort noch der alte Ruhm)
  if (!voll) P.gesehen.kopfgeldTipp = true;   // Spieltest: der Hinweis kam jede Nacht – einmal reicht
  // Gebündelt statt eigener Karten (Durchlauf: nach der Nacht kamen 3–4 Karten): neue Kombos und die Kopfgeld-Erklärung stehen hier
  const komboRest = (nachtKombos || []).map(komboById).filter(Boolean);
  const komboErst = komboRest.length && !PROFIL.komboErklaert;
  if (komboRest.length) { PROFIL.komboErklaert = true; profilSpeichern(); P.gesehen.kombo = true; }
  const komboZeile = komboRest.length ? `<p class="hinweis">🔗 Neu entdeckt: ${komboRest.map((k) => `${k.ico} ${esc(k.name)}`).join(', ')} – nachlesen im 📖 Kombo-Buch (✨ Talente).${komboErst ? ' Eine Kombo entsteht von selbst, wenn Zauber zweier Richtungen zusammen eingesetzt sind – sie wirkt in jeder Nacht.' : ''}</p>` : '';
  const kg = ERKL.find((x) => x.key === 'nachtgold');
  let kgZeile = '';
  if (kg && !ENDLOS && !P.gesehen.nachtgold && !PROFIL.gesehen?.nachtgold) { P.gesehen.nachtgold = true; (PROFIL.gesehen ||= {}).nachtgold = true; profilSpeichern(); speichern(); kgZeile = `<p class="hinweis">💡 <b>${kg.titel}:</b> ${kg.text}</p>`; }
  // Nutzerwunsch 2026-11-14 („nach dem Sieg weniger Text“): sichtbar nur Ergebnis, Belohnung in einer Zeile, Level/Abzeichen;
  // Ruhm-Erklärung, Tor-Liste mit Tipps, Kombos, Kopfgeld und Bilanz liegen unter „Mehr“ (Regeln stehen im 📓 Heft)
  const lohnTeile = [gold > 0 ? `+${gold} 🪙` : "", xp > 0 && heldOffen() ? `<span style="color:#c9b8ff">+${xp} XP</span>` : "", ruhmPlus ? `🏆 ${ruhmPlus > 0 ? "+" : "−"}${Math.abs(ruhmPlus)}` : ""].filter(Boolean);
  const lohnZeile = lohnTeile.length ? `<p class="lohn">${lohnTeile.join(" · ")}</p>` : "";
  const kurzZeilen = [
    neu && heldOffen() && P.gesehen.heldFrei ? `<p class="lohn" style="color:#c9b8ff">🧙 Level ${heldLevel().level}! +${neu} Talentpunkt${neu > 1 ? 'e' : ''}</p>` : '',
    neuerPlatz ? '<p class="lohn" style="color:#c9b8ff">🪄 Neuer Zauberplatz!</p>' : '',
    neueMonster.length ? `<p class="hinweis">👾 Neu: ${neueMonster.map((a) => GEGNER[a].name).join(", ")} – nachschauen: ☰ → 👾 Monsterbuch</p>` : "",
    komboRest.length ? `<p class="hinweis">🔗 Neue Kombo: ${komboRest.map((k) => `${k.ico} ${esc(k.name)}`).join(', ')}</p>` : '',
    durchZahl && sieg ? `<p class="hinweis">🚪 ${durchZahl} Monster kam${durchZahl > 1 ? 'en' : ''} durchs Tor – Tipps unter „Mehr“.</p>` : '',
  ].join('');
  const mehr = `<details class="mehr"><summary>${sieg ? 'Mehr: Bilanz und Tipps' : '💡 Was hilft? Tipps und Bilanz'}</summary>
    ${ruhmZeile}${durchZeile}${komboZeile}${kgZeile}${kopfgeldTipp}<h4>📊 Schadensbilanz</h4>${bilanz}
    <p class="hinweis">📓 Alle Regeln zum Nachlesen: ☰ → Mein Heft</p></details>`;
  karte(sieg
    ? `<h2>🌅 Nacht ${n} gehalten!</h2>${n === KAMPAGNE ? '<p>Ab jetzt wird es jede Nacht schwerer!</p>' : ''}
       ${lohnZeile}${kurzZeilen}${abzZeile}${mehr}`
    : `<h2>🔥 Die Burg ist gefallen</h2><p>Versuche Nacht ${n} noch einmal – ${ENDLOS ? 'baue um oder verteile Talente' : 'mit mehr Gold vom Tag'}.</p>
       ${lohnZeile}${kurzZeilen}${abzZeile}${mehr}`,
    [{ label: P.beuteWahl ? '🪄 Beute ansehen' : ENDLOS ? '🌇 Zum Abend' : '🌅 Neuer Morgen', fn: P.beuteWahl ? beuteZeigen : karteStart }]);
}
// Offenes Beute-Angebot zeigen (nach der Nacht oder nach dem Neuladen)
function beuteZeigen() {
  if (!P.beuteWahl) { karteStart(); return; }
  // Beim ersten Mal die Erklärung gleich mit in die Beute-Karte (Durchlauf: eigene Karte davor war eine zu viel)
  const e = ERKL.find((x) => x.key === 'beute');
  let erkl = '';
  // Erklärung steht im Heft – die Karte sagt selbst genug (Nutzerwunsch 2026-11-14: weniger Text)
  if (e) { P.gesehen.beute = true; (PROFIL.gesehen ||= {}).beute = true; profilSpeichern(); speichern(); }
  beuteKarte(P.beuteWahl, '🪄 Beute!', `Der Anführer hat etwas fallen lassen. Wähle eins:${erkl}`, karteStart);
}
