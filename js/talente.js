'use strict';
// --- ✨ Talentbaum (Path of Exile „lite“) ----------------------------------------------
// v11/v12 (2026-12-27, Nutzerwunsch): Der Held schießt nicht mehr von selbst, er wirkt nur gezielte Zauber mit Abklingzeit. Der Baum
// dreht sich darum um die Türme (je Turmart eigene Knoten), ihr Tempo, ihre Kosten – und um Abklingzeit und Wirkung der Zauber.
// Ein Netz um den Helden wie bei Path of Exile (v9): verteilte Gruppen (GRUPPEN, je ein großer Knoten mit drei kleinen),
// verbunden durch Wege (WEGKNOTEN), außen Schlüsseltalente mit Nachteil (SCHLUESSEL). Alles Gelernte wirkt immer.
// Die Zauber selbst bringen die 💎 Steine (steine.js); Kombos (2 Steine) und Dreier-Kombos (3 Steine) kosten nichts
// und werden entdeckt. Alles ist von Anfang an sichtbar. Dazu die Spezialisierungen (eigener kleiner Baum, Punkte aus ⚜️ Prüfungen).
// Der Baum steht nur in Daten (GRUPPEN, RING, SPEZ): größer machen = Einträge ergänzen.

const XP_GEGNER = { ratte: 1, schleim: 2, minischleim: 1, wolf: 2, ork: 4, geist: 3, troll: 10, drache: 60 };
// XP von Level l nach l+1: am Anfang fast jede Welle ein Level, später langsamer.
// Abgestimmt mit js/balance.js: etwa Level = Tag bei gutem Spiel
const xpFuerLevel = (l) => Math.round(20 + 2 * l * l + l * l * l / 20);
const resetPreis = (l) => Math.max(5, Math.round(0.4 * l * l / 5) * 5);

// Die 6 Zauber-Richtungen (Index = Stein in steine.js): Farben und Namen für Steine und Kombos
const THEMEN = [
  { ico: '🔥', name: 'Feuer', farbe: '#ff7a3a' }, { ico: '❄️', name: 'Frost', farbe: '#6fd0ff' }, { ico: '⚡', name: 'Blitz', farbe: '#ffe45a' },
  { ico: '🛡️', name: 'Schutz', farbe: '#6fe0a0' }, { ico: '🏹', name: 'Pfeile', farbe: '#e8a860' }, { ico: '🧿', name: 'Schatten', farbe: '#b67aff' },
];

// --- Das Netz (wie bei Path of Exile, v9): ein echtes Geflecht ohne Themen-Seiten. 24 Gruppen liegen verteilt in
// drei Ringen um den Helden: in der Mitte jeder Gruppe ein großer Knoten mit einer besonderen Kraft, um ihn drei kleine,
// die zu ihm passen. Wege aus kleinen Allround-Knoten verbinden die Gruppen kreuz und quer. Die Themen (Zauber, Kontrolle,
// Tempo, Burg, Held, Türme) sind gemischt – überall gibt es etwas, aber man erreicht nie alles. Ganz außen Schlüsseltalente.
// Nichts hängt am gewählten Stein: Alles Gelernte wirkt immer.
const ART_FARBE = { pfeil: '#e8a860', katapult: '#c9a27a', kanone: '#ff7a3a', eis: '#6fd0ff', blitz: '#ffe45a', gift: '#8cff5a' };
// Drei kleine Knoten je Turmart: Schaden, Tempo, Kosten (mod-Schlüssel '<art>_dmg' usw., ausgewertet in nacht.js nachtAufstellen und data.js turmRabatt)
const turmKlein = (art, viele) => [
  { ico: '⚔️', name: 'Mehr Wucht', text: `${viele} +12 % Schaden.`, mod: { [`${art}_dmg`]: 0.12 } },
  { ico: '⚙️', name: 'Flinker', text: `${viele} schießen 8 % schneller.`, mod: { [`${art}_tempo`]: 0.08 } },
  { ico: '🪙', name: 'Günstiger', text: `${viele} kosten 8 % weniger (Bauen und Ausbauen).`, mod: { [`${art}_preis`]: 0.08 } }];
const turmMeister = (art, viele) => [
  { ico: '⚔️', name: 'Schwere Geschosse', text: `${viele} +20 % Schaden.`, mod: { [`${art}_dmg`]: 0.2 } },
  { ico: '⚙️', name: 'Geübte Hände', text: `${viele} schießen 15 % schneller.`, mod: { [`${art}_tempo`]: 0.15 } },
  { ico: '🔭', name: 'Hoher Stand', text: `${viele} reichen 0,6 Felder weiter.`, mod: { [`${art}_reich`]: 0.6 } }];
// Symbol je Thema: kleines Abzeichen an den kleinen Knoten (sonst sehen Tempo-Knoten verschiedener Türme gleich aus)
const THEMA_ICO = { pfeil: '🏹', katapult: '🪨', kanone: '💣', eis: '🧊', blitz: '🌩️', gift: '🧪', meteor: '☄️', eisbombe: '❄️', schild: '🛡️', zauber: '🪄', tempo: '🏰', kosten: '🏰' };
const TURM_VIELE = { pfeil: 'Pfeiltürme', katapult: 'Katapulte', kanone: 'Kanonen', eis: 'Eistürme', blitz: 'Blitztürme', gift: 'Gifttürme' };
// klein = die kleinen Knoten eines Themas; welche zu einer Gruppe gehören, steht in GRUPPEN
const ART = {
  ...Object.fromEntries(Object.entries(ART_FARBE).map(([a, farbe]) => [a, { farbe, klein: turmKlein(a, TURM_VIELE[a]) }])),
  tempo: { farbe: '#7fe0d0', klein: [{ ico: '⚙️', name: 'Turmtakt', text: 'Alle Türme schießen 4 % schneller.', mod: { turm_tempo: 0.04 } }] },
  kosten: { farbe: '#ffd84a', klein: [{ ico: '🪙', name: 'Sparsam', text: 'Türme bauen und ausbauen kostet 3 % weniger.', mod: { turm_rabatt: 0.03 } }] },
  meteor: { farbe: '#ff8a4a', klein: [
    { ico: '🔥', name: 'Heißer Kern', text: 'Meteor +12 % Schaden.', mod: { met_dmg: 0.12 } },
    { ico: '⏳', name: 'Schneller Ruf', text: 'Meteor 8 % schneller bereit.', mod: { met_cd: 0.08 } },
    { ico: '💥', name: 'Größerer Krater', text: 'Meteor trifft eine 10 % größere Fläche.', mod: { met_flaeche: 0.1 } }] },
  eisbombe: { farbe: '#8fc8ff', klein: [
    { ico: '⏱️', name: 'Langer Frost', text: 'Eisbombe friert 0,3 s länger ein.', mod: { eb_dauer: 0.3 } },
    { ico: '⏳', name: 'Schnelle Kälte', text: 'Eisbombe 8 % schneller bereit.', mod: { eb_cd: 0.08 } },
    { ico: '🌊', name: 'Weite Kälte', text: 'Eisbombe trifft eine 10 % größere Fläche.', mod: { eb_flaeche: 0.1 } }] },
  schild: { farbe: '#6fe0a0', klein: [
    { ico: '🧱', name: 'Dicke Mauer', text: 'Die Mauer hat 1 Leben mehr.', mod: { mauer: 1 } },
    { ico: '⏳', name: 'Wacher Schild', text: 'Schild 10 % schneller bereit.', mod: { sz_cd: 0.1 } },
    { ico: '🛡️', name: 'Fester Schild', text: 'Der Schild fängt 1 Schaden mehr ab.', mod: { schutz_plus: 1 } }] },
  zauber: { farbe: '#b67aff', klein: [
    { ico: '⏳', name: 'Rasche Worte', text: 'Alle Zauber 4 % schneller bereit.', mod: { cd_alle: 0.04 } },
    { ico: '✨', name: 'Zauberkraft', text: 'Alle Zauber +8 % Schaden.', mod: { alle_dmg: 0.08 } },
    { ico: '💥', name: 'Weite Zauber', text: 'Alle Zauber treffen eine 6 % größere Fläche.', mod: { zauber_flaeche: 0.06 } }] },
};
// Die 24 Gruppen: zuerst die 6 inneren (bei 0°, 60° …), dann 12 mittlere (15°, 45° …), dann 6 äußere (30°, 90° …, die stärksten).
// v12 (2026-12-27, Nutzerwunsch „nicht alles zu einem Turm auf einer Seite … damit man mixt“): Jedes der 12 Themen hat genau zwei
// Gruppen, und die liegen sich im Netz (fast) gegenüber. Nachbarn passen zusammen und belohnen das Mischen:
//   oben Pfeil + Schild + Eis · rechts Meteor + Kanone + Katapult · unten Eisbombe + Echo + Blitz + Splittereis · links Kanone + Gift + Meteor + Rabatt
// klein = die drei kleinen Knoten [Thema, Nummer in ART]: zwei eigene, einer aus einem Nachbarthema (das kleine Netz nimmt nur einen davon)
const GRUPPEN = [
  { art: 'pfeil', klein: [['pfeil', 0], ['pfeil', 1], ['schild', 0]], ico: '🏹', name: 'Pfeilhagel', text: 'Pfeiltürme schießen einen Pfeil mehr.', mod: { pfeil_pfeile: 1 } },
  { art: 'meteor', klein: [['meteor', 0], ['meteor', 1], ['kanone', 0]], ico: '☄️', name: 'Glutkern', text: 'Meteor +50 % Schaden, und sein Krater brennt doppelt so lange.', mod: { met_dmg: 0.5, met_brand: 1 } },
  { art: 'tempo', klein: [['tempo', 0], ['blitz', 1], ['gift', 1]], ico: '🎪', name: 'Bunte Truppe', text: 'Je verschiedener Turmart, die du gebaut hast, schießen alle Türme 4 % schneller.', mod: { bunt: 0.04 } },
  { art: 'eisbombe', klein: [['eisbombe', 0], ['eisbombe', 1], ['schild', 1]], ico: '❄️', name: 'Tiefer Frost', text: 'Die Eisbombe friert 1 s länger ein und trifft eine 25 % größere Fläche.', mod: { eb_dauer: 1, eb_flaeche: 0.25 } },
  { art: 'kosten', klein: [['kosten', 0], ['kanone', 2], ['pfeil', 2]], ico: '🪙', name: 'Baumeister', text: 'Türme bauen und ausbauen kostet 12 % weniger.', mod: { turm_rabatt: 0.12 } },
  { art: 'katapult', klein: [['katapult', 0], ['katapult', 1], ['zauber', 0]], ico: '🪨', name: 'Steinregen', text: 'Katapulte werfen einen Stein mehr.', mod: { katapult_steine: 1 } },
  // mittlerer Ring
  { art: 'eis', klein: [['eis', 0], ['eis', 1], ['pfeil', 0]], ico: '🧊', name: 'Mürbes Eis', text: 'Wen ein Eisturm trifft, der nimmt 4 s lang 25 % mehr Schaden – von allem, und alle direkt daneben auch. Eistürme reichen 0,5 Felder weiter.', mod: { eis_sproede: 0.25, eis_reich: 0.5 } },
  { art: 'kanone', klein: [['kanone', 0], ['kanone', 1], ['eis', 2]], ico: '♨️', name: 'Heiß auf Kalt', text: 'Feuer (💣 Kanonen, ☄️ Meteor, brennender Boden) trifft gebremste und eingefrorene Monster 50 % stärker.', mod: { heiss_kalt: 0.5 } },
  { art: 'kosten', klein: [['kosten', 0], ['katapult', 2], ['meteor', 1]], ico: '💰', name: 'Kriegskasse', text: 'Je 100 🪙, die du bei Nachtbeginn übrig hast, machen alle Türme 2 % mehr Schaden (höchstens 20 %).', mod: { kriegskasse: 0.02 } },
  { art: 'gift', klein: [['gift', 0], ['gift', 1], ['katapult', 0]], ico: '🧪', name: 'Zähes Gift', text: 'Jeder Treffer der Gifttürme gibt eine Giftschicht mehr, und es passen 2 Schichten mehr auf ein Monster.', mod: { gift_schicht: 1, gift_max: 2 } },
  { art: 'blitz', klein: [['blitz', 0], ['blitz', 1], ['zauber', 1]], ico: '🌩️', name: 'Leitendes Eis', text: 'Blitztürme springen auf 2 Gegner mehr und treffen gebremste und eingefrorene Monster 30 % stärker.', mod: { blitz_kette: 2, blitz_kalt: 0.3 } },
  { art: 'schild', klein: [['schild', 0], ['schild', 1], ['blitz', 2]], ico: '🧱', name: 'Bollwerk', text: 'Die Mauer hat 4 Leben mehr.', mod: { mauer: 4 } },
  { art: 'eis', klein: [['eis', 0], ['eis', 2], ['eisbombe', 2]], ico: '💠', name: 'Splittereis', text: 'Trifft etwas einen eingefrorenen Gegner, fliegen Eissplitter: 8 Schaden an allen direkt daneben.', mod: { splitter: 8 } },
  { art: 'kanone', klein: [['kanone', 0], ['kanone', 2], ['pfeil', 1]], ico: '💣', name: 'Große Kugeln', text: 'Die Explosionen der Kanonen treffen 0,6 Felder weiter.', mod: { kanone_flaeche: 0.6 } },
  { art: 'gift', klein: [['gift', 0], ['gift', 2], ['meteor', 2]], ico: '💥', name: 'Zündgas', text: 'Trifft Feuer (💣 Kanone, ☄️ Meteor) ein vergiftetes Monster, explodiert das Gift und schadet allen daneben. Je mehr Giftschichten, desto stärker.', mod: { zuendgas: 1.2 } },
  { art: 'tempo', klein: [['tempo', 0], ['zauber', 0], ['katapult', 1]], ico: '📯', name: 'Kriegsruf', text: 'Nach jedem Zauber schießen alle Türme 5 s lang 40 % schneller.', mod: { kriegsruf: 0.4 } },
  { art: 'zauber', klein: [['zauber', 0], ['zauber', 2], ['blitz', 0]], ico: '🎯', name: 'Zielmarke', text: 'Wen ein Zauber trifft, der nimmt danach 5 s lang 40 % mehr Schaden von Türmen.', mod: { zauber_marke: 0.4 } },
  { art: 'schild', klein: [['schild', 0], ['schild', 2], ['pfeil', 1]], ico: '🌵', name: 'Stachelschild', text: 'Der Schild fängt 2 Schaden mehr ab. Fängt er etwas ab, nehmen alle Gegner am Tor 10 Schaden.', mod: { schutz_plus: 2, dornschild: 10 } },
  // äußerer Ring
  { art: 'eisbombe', klein: [['eisbombe', 0], ['eisbombe', 2], ['eis', 1]], ico: '🌸', name: 'Eisblume', text: 'Verpufft ein gebremster oder gefrorener Gegner, frieren alle direkt um ihn 1 s ein.', mod: { eisblume: 1 } },
  { art: 'katapult', klein: [['katapult', 0], ['katapult', 2], ['gift', 0]], ico: '⛰️', name: 'Felssturz', text: 'Steine der Katapulte treffen 0,4 Felder weiter, und Getroffene stehen 0,4 s still.', mod: { katapult_flaeche: 0.4, katapult_stun: 0.4 } },
  { art: 'zauber', klein: [['zauber', 0], ['zauber', 1], ['eisbombe', 1]], ico: '🔁', name: 'Echo', text: 'Jeder Zauber wirkt 1 s später an derselben Stelle noch einmal, halb so stark.', mod: { echo: true } },
  { art: 'pfeil', klein: [['pfeil', 0], ['pfeil', 2], ['kanone', 1]], ico: '🎯', name: 'Scharfschützen', text: 'Jeder 5. Schuss der Pfeiltürme trifft dreifach, und Rüstung hält ihre Pfeile nicht mehr auf.', mod: { pfeil_wucht: 5 } },
  { art: 'meteor', klein: [['meteor', 0], ['meteor', 2], ['gift', 0]], ico: '🌠', name: 'Meteorschauer', text: 'Neben dem Meteor schlagen zwei kleine ein (je halber Schaden).', mod: { met_neben: 2 } },
  { art: 'blitz', klein: [['blitz', 0], ['blitz', 2], ['tempo', 0]], ico: '🗼', name: 'Blitzableiter', text: 'Alle 8 s schießt jeder Turm zusätzlich einen Blitz (12 Schaden).', mod: { ableiter: 12 } },
];
// Wege zwischen den Gruppen: kleine Knoten (reihum), die jedem Spielstil helfen (2026-11-13, Nutzerwunsch: „die anderen
// Punkte passten nicht zu meinem Build“). Ausgewertet in talentWerte/nacht.js.
const WEGKNOTEN = [
  { ico: '🏰', name: 'Lieblingsturm', text: 'Die Turmart, die du am häufigsten gebaut hast, macht 8 % mehr Schaden.', mod: { lieb_turm: 0.08 } },
  { ico: '⚙️', name: 'Turmtakt', text: 'Alle Türme schießen 3 % schneller.', mod: { turm_tempo: 0.03 } },
  { ico: '⏳', name: 'Rasche Worte', text: 'Alle Zauber 3 % schneller bereit.', mod: { cd_alle: 0.03 } },
  { ico: '💪', name: 'Deine Stärke', text: 'Was in deiner letzten Nacht am meisten Schaden gemacht hat – Türme oder Zauber –, macht 6 % mehr.', mod: { staerke: 0.06 } },
  { ico: '🪙', name: 'Sparsam', text: 'Türme bauen und ausbauen kostet 2 % weniger.', mod: { turm_rabatt: 0.02 } },
  { ico: '🎯', name: 'Erzfeind', text: '8 % mehr Schaden gegen die Monsterart, die in dieser Nacht am häufigsten kommt.', mod: { erzfeind: 0.08 } },
];
const STAERKE_NAME = { turm: '🏰 Türme', zauber: '🪄 Zauber' };

// 🏅 Meisterschaft (wie in Path of Exile): Wer eine Gruppe GANZ lernt (großer Knoten + alle 3 kleinen), wählt dort eine von drei
// Meisterschaften – kostenlos und jederzeit wechselbar (P.meister[gruppe] = Index). Je Thema dieselben drei. Nur im großen Netz.
const MEISTER = {
  ...Object.fromEntries(Object.entries(TURM_VIELE).map(([a, viele]) => [a, turmMeister(a, viele)])),
  tempo: [{ ico: '⚙️', name: 'Schnelle Mechanik', text: 'Alle Türme schießen 8 % schneller.', mod: { turm_tempo: 0.08 } },
    { ico: '🗼', name: 'Turmkraft', text: 'Alle Türme +12 % Schaden.', mod: { turm_dmg: 0.12 } },
    { ico: '🛠️', name: 'Werkmeister', text: 'Die 🪄 Fähigkeiten der Türme sind 20 % schneller bereit.', mod: { turm_cd: 0.2 } }],
  kosten: [{ ico: '🪙', name: 'Gutes Handwerk', text: 'Türme bauen und ausbauen kostet 8 % weniger.', mod: { turm_rabatt: 0.08 } },
    { ico: '💰', name: 'Kopfgeldjäger', text: 'Das Kopfgeld der Nacht ist 15 % höher.', mod: { kopfgeld: 0.15 } },
    { ico: '🗼', name: 'Solide gebaut', text: 'Alle Türme +10 % Schaden.', mod: { turm_dmg: 0.1 } }],
  meteor: [{ ico: '🔥', name: 'Weißglut', text: 'Meteor +25 % Schaden.', mod: { met_dmg: 0.25 } },
    { ico: '⏳', name: 'Sternenruf', text: 'Meteor 15 % schneller bereit.', mod: { met_cd: 0.15 } },
    { ico: '🎯', name: 'Riesenjagd', text: '+15 % Schaden gegen große Gegner und Anführer.', mod: { boss_dmg: 0.15 } }],
  eisbombe: [{ ico: '⏳', name: 'Eishauch', text: 'Eisbombe 15 % schneller bereit.', mod: { eb_cd: 0.15 } },
    { ico: '🐢', name: 'Sumpfboden', text: 'Alle Monster 5 % langsamer.', mod: { gegner_tempo: 0.05 } },
    { ico: '⏱️', name: 'Lange Kälte', text: 'Bremsen halten 25 % länger – auch die der Eistürme.', mod: { brems_dauer: 0.25 } }],
  schild: [{ ico: '🧱', name: 'Steinmetz', text: 'Die Mauer hat 4 Leben mehr.', mod: { mauer: 4 } },
    { ico: '🛡️', name: 'Morgenschild', text: 'Jede Nacht beginnt mit einem Schild auf der Mauer, der 4 Schaden abfängt.', mod: { schild: 4 } },
    { ico: '⚕️', name: 'Heilender Schild', text: 'Wirkst du den Schild, heilt die Mauer 2 Leben.', mod: { schutz_heil: 2 } }],
  zauber: [{ ico: '✨', name: 'Zauberkern', text: 'Alle Zauber +15 % Schaden.', mod: { alle_dmg: 0.15 } },
    { ico: '⏳', name: 'Zauberfluss', text: 'Alle Zauber 10 % schneller bereit.', mod: { cd_alle: 0.1 } },
    { ico: '💥', name: 'Große Zauber', text: 'Alle Zauber treffen eine 15 % größere Fläche.', mod: { zauber_flaeche: 0.15 } }],
};
const gruppeKomplett = (gid, gelernt = P.talente) => !NETZ_KLEIN && gelernt.includes(gid) && [0, 1, 2].every((j) => gelernt.includes(`${gid}_${j}`));
const meisterMods = () => Object.entries(P.meister || {}).filter(([g, i]) => TALENTE[g] && gruppeKomplett(g) && MEISTER[TALENTE[g].art]?.[i]).map(([g, i]) => MEISTER[TALENTE[g].art][i].mod);

// ✦ Wunder ganz außen zwischen den äußeren Gruppen (Nutzerwunsch: „Neues statt Zahlen, damit es sich lohnt, bis raus zu gehen“):
// jedes schaltet etwas frei, das es sonst nicht gibt. Nur im großen Netz. Wirkung über mod-Schlüssel (steine.js, data.js, nacht.js).
const WUNDER = [
  { ico: '🪄', name: 'Weiterer Zauberplatz', text: 'Dein Held bekommt einen Zauberplatz mehr – egal, welches Level er hat. Mehr Zauber, mehr 🔗 Kombos.', mod: { zauberplatz: 1 } },
  { ico: '🔋', name: 'Zweite Ladung', text: 'Jeder Zauber speichert eine zweite Ladung: Du kannst ihn zweimal direkt nacheinander wirken.', mod: { ladung: 1 } },
  { ico: '🌪️', name: 'Sturmturm', text: 'Neue Turmart: Der Sturmturm pustet Monster auf dem Weg ein Stück zurück – sie müssen die Kurven noch einmal laufen.', mod: { turm_wind: true } },
  { ico: '🦉', name: 'Wächtereule', text: 'Eine Eule kreist über der Burg und greift überall auf dem Feld an – auch im Nebel am Portal. Sie wird mit deinem Level stärker.', mod: { eule: 0.6 } },
  { ico: '🔔', name: 'Riesenglocke', text: 'Neuer Zauber (braucht keinen Zauberplatz): Die Riesenglocke dröhnt, und alle Monster stehen 2 s still (Anführer kürzer). Bereit alle 30 s.', mod: { zauber: 'riesenglocke' } },
  { ico: '🔆', name: 'Leuchtfeuer', text: 'Ein Leuchtfeuer auf dem Torturm vertreibt Nebel: Dein Bauland ist 2 Felder größer.', mod: { bauland_plus: 2 } },
];
// ✧ Funde (2026-11-13, Nutzer: „die Talente waren schnell wieder langweilig – es muss mehr Gutes an verschiedenen Stellen geben“):
// 12 kleine Knoten mit einer eigenen Kraft am mittleren Ring, je einer zwischen zwei mittleren Gruppen, als Abstecher (1 Punkt).
// Kleine Ausgaben von Kräften, die sonst nur Kombos oder Spezialisierungen haben – so findet jeder Weg etwas Neues.
// Ihre Zahlen wachsen mit dem Level des Helden (FUND_JE_LEVEL), damit sie auch spät noch zählen. Nur im großen Netz.
const FUND_JE_LEVEL = 0.05;
const FUNDE = [
  { ico: '☠️', name: 'Bitteres Gift', text: 'Das Gift der Gifttürme wirkt 25 % stärker.', mod: { gift_dmg: 0.25 } },
  { ico: '🔋', name: 'Kondensator', text: 'Blitztürme schießen 18 % schneller.', mod: { blitz_tempo: 0.18 } },
  { ico: '🪶', name: 'Doppelsehne', text: 'Pfeiltürme schießen 18 % schneller.', mod: { pfeil_tempo: 0.18 } },
  { ico: '🌿', name: 'Dornenranken', text: 'Alle Monster auf dem Feld nehmen 1 Schaden pro Sekunde.', mod: { dornen: 1 }, wachsen: ['dornen'] },
  { ico: '🔥', name: 'Nachglühen', text: 'Wo eine Kanonenkugel einschlägt, brennt der Boden 2,5 s weiter.', mod: { kanone_feuer: 2 }, wachsen: ['kanone_feuer'] },
  { ico: '🗼', name: 'Funkenturm', text: 'Alle 8 s schießt jeder Turm zusätzlich einen kleinen Blitz (5 Schaden).', mod: { ableiter: 5 }, wachsen: ['ableiter'] },
  { ico: '⚙️', name: 'Mehrfachlader', text: 'Katapulte werfen 18 % schneller.', mod: { katapult_tempo: 0.18 } },
  { ico: '🛠️', name: 'Meisterwerkstatt', text: 'Die 🪄 Fähigkeiten der Türme (Meisterstufe) sind 25 % schneller bereit.', mod: { turm_cd: 0.25 } },
  { ico: '🔔', name: 'Glöckchen', text: 'Alle 15 s klingelt ein Glöckchen: Monster nahe der Burg stehen 0,6 s still.', mod: { glocke: 0.6 } },
  { ico: '❄️', name: 'Eisnadeln', text: 'Eistürme +50 % Schaden und 0,4 Felder mehr Reichweite.', mod: { eis_dmg: 0.5, eis_reich: 0.4 } },
  { ico: '🍂', name: 'Mürbe', text: 'Monster unter 6 % Leben zerfallen sofort (nicht Bosse und Anführer).', mod: { entropie: 0.06 } },
  { ico: '🎆', name: 'Funkenregen', text: 'Besiegte Monster zerstieben in Funken: 3 % ihres Lebens als Schaden an bis zu 3 Monstern daneben.', mod: { leiche: 0.03 } },
];
// ✦ Kraft-Funde (Nutzerwunsch im selben Spieltest: „wirklich was zu den Spells oder Kombos, besser gegen Bosse, mehr AoE,
// mehr Reichweite für Spells oder Attacken, weniger Kosten für Türme“): 12 weitere Abstecher zwischen innerem und mittlerem Ring.
const KRAFT_FUNDE = [
  { ico: '🎯', name: 'Naher Wurf', text: 'Katapulte treffen jetzt auch ganz nahe Gegner.', mod: { katapult_nah: true } },
  { ico: '🔗', name: 'Kombo-Kraft', text: '🔗 Kombo-Ausbrüche machen 35 % mehr Schaden.', mod: { kombo_kraft: 0.35 } },
  { ico: '⬆️', name: 'Gute Pläne', text: 'Ausbauten kosten 12 % weniger.', mod: { ausbau_rabatt: 0.12 } },
  { ico: '🔭', name: 'Weite Zauber', text: 'Dein Held kann Zauber 2 Felder weiter werfen.', mod: { zauber_reich: 2 } },
  { ico: '💫', name: 'Wuchtiger Einschlag', text: 'Wen der Meteor trifft, der steht 1 s still.', mod: { met_stun: 1 } },
  { ico: '🏗️', name: 'Großbaustelle', text: 'Ab dem 5. Turm wird jeder weitere langsamer teurer.', mod: { turm_teurer: 0.12 } },
  { ico: '🔭', name: 'Hohe Türme', text: 'Alle Türme reichen 0,4 Felder weiter.', mod: { turm_reich: 0.4 } },
  { ico: '⚡', name: 'Siegesrausch', text: 'Jeder besiegte Anführer und Drache macht alle Zauber sofort bereit.', mod: { chef_laden: true } },
  { ico: '🔋', name: 'Kombo-Leiste', text: 'Die 🔗 Kombo-Leiste lädt 25 % schneller – öfter ein Kombo-Ausbruch.', mod: { kombo_laden: 0.25 } },
  { ico: '🏹', name: 'Weitschuss', text: 'Pfeiltürme reichen 0,8 Felder weiter.', mod: { pfeil_reich: 0.8 } },
  { ico: '👑', name: 'Königsjagd', text: '+12 % Schaden gegen große Monster, Anführer und Drachen.', mod: { boss_dmg: 0.12 } },
  { ico: '💥', name: 'Große Zauber', text: 'Alle Zauber und der 🔗 Kombo-Ausbruch treffen eine 20 % größere Fläche.', mod: { zauber_flaeche: 0.2 } },
];
const fundFaktor = () => 1 + FUND_JE_LEVEL * (heldLevel().level - 1);
// Hat der Held ein Talent mit diesem mod-Schlüssel? (ohne talentWerte – für sockelZahl und baulandR, die talentWerte selbst braucht)
const talentHat = (key) => (P?.talente || []).some((id) => TALENTE[id]?.mod?.[key]);
// 🏰 Lieblingsturm = häufigste Turmart (bei Gleichstand die zuerst gebaute)
function lieblingsturm() {
  const z = {};
  for (const t of Object.values(P.tuerme || {})) z[t.art] = (z[t.art] || 0) + 1;
  return Object.entries(z).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
}

// 🔗 Kombos: Jedes Paar aus zwei Richtungen hat eine (15 Stück). Sie kosten keinen Punkt: Sobald Zauber
// beider Richtungen in den Zauberplätzen stecken, ist die Kombo aktiv. Löst sie in der Nacht zum
// ersten Mal aus, ist sie entdeckt (P.kombos) und steht im 📖 Kombo-Buch.
const KOMBO = [
  { id: 'thermo', paar: [0, 1], ico: '💨', name: 'Thermoschock', text: 'Gebremste oder gefrorene Gegner nehmen 50 % mehr Feuerschaden – auch von der Kanone.', mod: { thermo: 0.5 } },
  { id: 'funken', paar: [0, 2], ico: '🎇', name: 'Funkenflug', text: 'Wo der Kettenblitz einschlägt, glüht kurz der Boden (3 Schaden/s).', mod: { funkenflug: 3 } },
  { id: 'feuerwall', paar: [0, 3], ico: '🏮', name: 'Feuerwall', text: 'Wenn der Schild wirkt, brennt der Boden vor dem Tor 5 s lang.', mod: { feuerwall: 8 } },
  { id: 'glut', paar: [0, 4], ico: '🌠', name: 'Glutpfeile', text: 'Der Pfeilregen setzt den Boden in Brand (6 Schaden pro Sekunde).', mod: { glutpfeile: 6 } },
  { id: 'hoelle', paar: [0, 5], ico: '🟣', name: 'Schattenflamme', text: 'Verfluchte Gegner brennen (3 Schaden/s). Der Meteor verflucht alle Getroffenen.', mod: { hoelle: 3 } },
  { id: 'supra', paar: [1, 2], ico: '🧲', name: 'Supraleiter', text: 'Gebremste Gegner nehmen 40 % mehr Blitzschaden, und Blitze springen weiter.', mod: { supra: 0.4 } },
  { id: 'eispanzer', paar: [1, 3], ico: '💎', name: 'Eispanzer', text: 'Fängt der Schild etwas ab, frieren der Angreifer und alle um ihn 1,2 s ein.', mod: { eispanzer: 1.2 } },
  { id: 'frostpfeile', paar: [1, 4], ico: '🌨️', name: 'Frostpfeile', text: 'Wen der Pfeilregen trifft, der läuft 2 s lang nur halb so schnell.', mod: { frostpfeile: 2 } },
  { id: 'eisfluch', paar: [1, 5], ico: '🌫️', name: 'Eisiger Fluch', text: 'Die Eisbombe verflucht alle Getroffenen, und der Fluch bremst stärker.', mod: { eisfluch: true } },
  { id: 'gewitter', paar: [2, 3], ico: '⛈️', name: 'Gewitterschild', text: 'Trifft ein Gegner die Mauer, schlägt ein Blitz in die 3 nächsten Gegner (10 Schaden).', mod: { gewitter: 10 } },
  { id: 'blitzpfeile', paar: [2, 4], ico: '🌟', name: 'Blitzpfeile', text: 'Der Pfeilregen endet mit einem Blitz, der über 5 Gegner springt.', mod: { blitzpfeile: 5 } },
  { id: 'schattenblitz', paar: [2, 5], ico: '🌌', name: 'Schattenblitz', text: 'Der Kettenblitz verflucht alle Getroffenen 2 s lang.', mod: { schattenblitz: 2 } },
  { id: 'wachposten', paar: [3, 4], ico: '🗼', name: 'Wachposten', text: 'Solange ein Schild auf der Mauer liegt, schießen alle Türme 25 % schneller.', mod: { wachposten: 0.25 } },
  { id: 'schattenschild', paar: [3, 5], ico: '🌘', name: 'Schattenschild', text: 'Fängt der Schild etwas ab, werden alle Gegner am Tor 3 s verflucht.', mod: { schattenschild: 3 } },
  { id: 'wegpusten', paar: [4, 5], ico: '🌬️', name: 'Wegpusten', text: 'Der Pfeilregen pustet verfluchte Gegner mit weniger als 20 % Leben sofort weg (nicht Bosse).', mod: { hinrichtung: 0.2 } },
];
// 🔗🔗 Dreier-Kombos: jede Dreiergruppe aus Richtungen hat eine (20 Stück). Aktiv, sobald Steine aller drei
// Richtungen im Sockel stecken. Ebenfalls kostenlos und zu entdecken.
const DREIER = [
  { id: 'elementar', paar: [0, 1, 2], ico: '🌈', name: 'Elementarsturm', text: 'Wirkst du Meteor, Eisbombe oder Kettenblitz, kommen die beiden anderen halb so stark an derselben Stelle dazu.', mod: { elementar: 0.5 } },
  { id: 'dampf', paar: [0, 1, 3], ico: '♨️', name: 'Dampfwolke', text: 'Der Schild lässt vor dem Tor 5 s lang heißen Dampf aufsteigen: bremst stark, 6 Schaden pro Sekunde.', mod: { dampf: 6 } },
  { id: 'wechsel', paar: [0, 1, 4], ico: '🌗', name: 'Glut und Reif', text: 'Der Pfeilregen wechselt sich ab: Feuerpfeile (brennen) und Eispfeile (frieren 0,4 s ein).', mod: { wechselpfeile: true } },
  { id: 'irrlicht', paar: [0, 1, 5], ico: '🔮', name: 'Irrlichter', text: 'Alle 8 s schweben 3 Irrlichter zu den Gegnern: je 10 Schaden, sie bremsen und verfluchen.', mod: { irrlicht: 10 } },
  { id: 'stern', paar: [0, 2, 3], ico: '🌠', name: 'Sternschnuppen', text: 'Alle 10 s fallen 3 Sternschnuppen auf die Gegner nahe dem Tor: je 15 Schaden, der Boden glüht.', mod: { stern: 15 } },
  { id: 'donnerpfeil', paar: [0, 2, 4], ico: '🎆', name: 'Feuerwerk', text: 'Der Pfeilregen endet mit einem Feuerwerk: Explosion (30 Schaden) und Blitze auf 3 weitere Gegner.', mod: { feuerwerk: 30 } },
  { id: 'schattengewitter', paar: [0, 2, 5], ico: '🌩️', name: 'Schattengewitter', text: 'Verpufft ein verfluchter Gegner, schlagen Blitze in 2 Nachbarn (8 Schaden) und der Boden glüht.', mod: { schattengewitter: 8 } },
  { id: 'brandmauer', paar: [0, 3, 4], ico: '🧯', name: 'Brandmauer', text: 'Solange ein Schild auf der Mauer liegt, setzen alle Türme Gegner in Brand.', mod: { brandmauer: 4 } },
  { id: 'laterne', paar: [0, 3, 5], ico: '🏮', name: 'Laternenwache', text: 'Die Torwache trägt Laternen: Wen sie trifft, der brennt und ist verflucht.', mod: { laterne: 5 } },
  { id: 'phoenix', paar: [0, 4, 5], ico: '🕊️', name: 'Phönix', text: 'Alle 20 s fliegt ein Feuervogel quer übers Feld: 25 Schaden an allen auf seiner Bahn, sie brennen und sind verflucht.', mod: { phoenix: 25 } },
  { id: 'kristall', paar: [1, 2, 3], ico: '🔷', name: 'Kristallmauer', text: 'Fängt der Schild etwas ab, schießt die Mauer Eisblitze auf 4 Gegner: 10 Schaden, 1 s eingefroren.', mod: { kristall: 10 } },
  { id: 'polarstrahl', paar: [1, 2, 4], ico: '🔦', name: 'Polarstrahl', text: 'Der Pfeilregen endet mit einem Eisstrahl vom Helden: Alle Gegner in der Linie nehmen 20 Schaden und frieren ein.', mod: { polarstrahl: 20 } },
  { id: 'polarlicht', paar: [1, 2, 5], ico: '🌌', name: 'Polarlicht', text: 'Alle 15 s leuchtet ein Polarlicht: Alle Gegner stehen 1,5 s still und sind verflucht.', mod: { polarlicht: 15 } },
  { id: 'eisfestung', paar: [1, 3, 4], ico: '🏔️', name: 'Eisfestung', text: 'Solange ein Schild auf der Mauer liegt, friert der Pfeilregen Gegner 0,5 s ein.', mod: { eisfestung: 0.5 } },
  { id: 'nebel', paar: [1, 3, 5], ico: '🌫️', name: 'Nebelmauer', text: 'Alle 12 s legt sich kalter Nebel vor das Tor: Wer darin ist, schleicht und ist verflucht.', mod: { nebel: 12 } },
  { id: 'mond', paar: [1, 4, 5], ico: '🌙', name: 'Mondpfeile', text: 'Die letzte Salve des Pfeilregens friert alle Getroffenen 1 s ein und verflucht sie.', mod: { mondpfeil: 1 } },
  { id: 'ableiter', paar: [2, 3, 4], ico: '🗼', name: 'Blitzableiter', text: 'Alle 8 s schießt jeder Turm zusätzlich einen Blitz (10 Schaden).', mod: { ableiter: 10 } },
  { id: 'sturmglocke', paar: [2, 3, 5], ico: '🔔', name: 'Sturmglocke', text: 'Trifft ein Gegner die Mauer, stehen alle Gegner nahe dem Tor 1 s still und sind verflucht.', mod: { sturmglocke: true } },
  { id: 'jagd', paar: [2, 4, 5], ico: '🐺', name: 'Gewitterjagd', text: 'Verpufft ein Gegner im Pfeilregen, springt ein Blitz auf 3 weitere (12 Schaden).', mod: { gewitterjagd: 12 } },
  { id: 'schattenwache', paar: [3, 4, 5], ico: '🥷', name: 'Schattenwache', text: 'Die Torwache macht doppelten Schaden, verflucht, wen sie trifft, und steht doppelt so schnell wieder auf.', mod: { schattenwache: true } },
];
const komboById = (id) => KOMBO.find((k) => k.id === id) || DREIER.find((k) => k.id === id);
// Aktive Kombos: Steine beider (bzw. aller drei) Richtungen im Sockel – Element-Stützsteine zählen mit
const kombosAktiv = () => {
  const el = aktiveElemente(), da = (k) => k.paar.every((t) => el.has(t));
  return [...KOMBO.filter(da), ...DREIER.filter(da)];
};

// 👑 Schlüsseltalente ganz außen (je Bereich eins): stark, aber mit Nachteil
const SCHLUESSEL = [
  { ico: '🏹', name: 'Schützenkönig', text: 'Pfeiltürme machen 70 % mehr Schaden. Nachteil: alle anderen Türme 20 % weniger.', mod: { turm_dmg: -0.2, pfeil_dmg: 0.9 } },
  { ico: '💥', name: 'Schwere Geschütze', text: 'Katapulte und Kanonen machen doppelten Schaden. Nachteil: Alle Türme schießen 15 % langsamer.', mod: { katapult_dmg: 1, kanone_dmg: 1, turm_tempo: -0.15 } },
  { ico: '👑', name: 'Turmherr', text: 'Türme +40 % Schaden. Nachteil: Alle Zauber brauchen 50 % länger.', mod: { turm_dmg: 0.4, cd_alle: -0.5 } },
  { ico: '🌀', name: 'Erzmagier', text: 'Alle Zauber 35 % schneller bereit und +30 % Schaden. Nachteil: Türme schießen 15 % langsamer.', mod: { cd_alle: 0.35, alle_dmg: 0.3, turm_tempo: -0.15 } },
  { ico: '🏯', name: 'Festung', text: 'Die Mauer hat 50 % mehr Leben. Nachteil: Alle Zauber brauchen 25 % länger.', mod: { mauer_mal: 0.5, cd_alle: -0.25 } },
  { ico: '☄️', name: 'Weltenbrand', text: 'Der Meteor macht doppelten Schaden auf einer viel größeren Fläche. Nachteil: Er braucht 60 % länger.', mod: { met_dmg: 1, met_flaeche: 0.5, met_cd: -0.6 } },
];

// 🌌 Sternenring (2026-11-13, Nutzerwunsch: „für den Leistungskurs das Netz noch größer, starke Sachen mit Vor- und Nachteilen weiter außen“):
// nur im LK (und im ♾️ Endlos-Modus) ein vierter Ring hinter den ✦ Wundern: Erzschlüssel o{i}, je einer hinter Wunder i.
// Sehr stark, aber mit einem Nachteil, der den ganzen Spielstil ändert. Wirkung über mod-Schlüssel (nacht.js, nachtbild.js).
const ERZSCHLUESSEL = [
  { ico: '🎯', name: 'Scharfschützenburg', text: 'Alle Türme +60 % Schaden. Nachteil: Du kannst höchstens 5 Türme haben.', mod: { turm_dmg: 0.6, turm_max: 5 } },
  { ico: '⏳', name: 'Zeitschleife', text: 'Alle Zauber 45 % schneller bereit. Nachteil: Türme machen 25 % weniger Schaden.', mod: { cd_alle: 0.45, turm_dmg: -0.25 } },
  { ico: '❄️', name: 'Ewiger Winter', text: 'Alle Monster 25 % langsamer. Nachteil: Deine Türme schießen 20 % langsamer.', mod: { gegner_tempo: 0.25, turm_tempo: -0.2 } },
  { ico: '🪙', name: 'Goldgier', text: 'Doppeltes Kopfgeld in der Nacht. Nachteil: Die Mauer hat 30 % weniger Leben.', mod: { kopfgeld: 1, mauer_mal: -0.3 } },
  { ico: '🦅', name: 'Luftherrschaft', text: 'Alles macht +60 % Schaden gegen 🦇 Flieger und holt sie bei jedem Treffer kurz zu Boden. Nachteil: −15 % Schaden gegen alle anderen.', mod: { luft: 0.6 } },
  { ico: '🎲', name: 'Glücksritter', text: 'Jeder 10. Treffer macht vierfachen Schaden. Nachteil: alle anderen Treffer −30 % (im Schnitt etwa gleich viel, aber mit großen Glückstreffern).', mod: { gluecks: true } },
];
// 💎 Juwel-Fassungen (wie in PoE): Abstecher im Netz (Knoten j{i}, nur LK/Endlos). Ein eingesetztes Juwel verändert alle
// gelernten Knoten in seinem Umkreis (JUWEL_R Felder, im Netz als Kreis gezeichnet). Juwelen findet man nach gehaltenen Nächten
// (juwelNachNacht), das erste gibt es zur ersten gelernten Fassung. Einsetzen/Tauschen kostenlos (P.juwelIn[fassung] = Juwel-Index).
const JUWEL_R = 2.8;
const JUWELEN = [
  { ico: '🔍', name: 'Linse', text: 'Kleine Knoten und ✧ Funde im Kreis wirken 50 % stärker.', mal: (t) => (t.typ === 'klein' || t.typ === 'fund' ? 1.5 : 1) },
  { ico: '🌗', name: 'Mondstein', text: 'Große Knoten im Kreis wirken 40 % stärker, kleine nur halb.', mal: (t) => (t.typ === 'gross' ? 1.4 : t.typ === 'klein' ? 0.5 : 1) },
  { ico: '🏰', name: 'Turmstein', text: 'Je gelerntem Knoten im Kreis: Türme +3 % Schaden.', je: { turm_dmg: 0.03 } },
  { ico: '✨', name: 'Sternsplitter', text: 'Je gelerntem Knoten im Kreis: Zauber +3 % Schaden.', je: { alle_dmg: 0.03 } },
  { ico: '⚙️', name: 'Uhrwerkstein', text: 'Je gelerntem Knoten im Kreis: Türme schießen 1,5 % schneller.', je: { turm_tempo: 0.015 } },
  { ico: '⏳', name: 'Sanduhrstein', text: 'Je gelerntem Knoten im Kreis: Zauber 1,5 % schneller bereit.', je: { cd_alle: 0.015 } },
];
let NETZ_GROSS = false;   // Sternenring und Juwel-Fassungen da?
// 🎯 Scharfschützenburg: höchstens so viele Türme (0 = keine Grenze); in platzPruefen (nachtbild.js)
const turmMax = () => (P?.talente || []).map((id) => TALENTE[id]?.mod?.turm_max).find(Boolean) || 0;
const juwelImKreis = (j, t) => t.id !== j.id && t.id !== 'mitte' && t.typ !== 'juwel' && Math.hypot(t.x - j.x, t.y - j.y) <= JUWEL_R;
// Juwel einer gelernten Fassung (oder null)
const juwelVon = (fid) => (P.talente.includes(fid) && P.juwelIn?.[fid] !== undefined ? JUWELEN[P.juwelIn[fid]] : null);
// Nach einer gehaltenen Nacht: Juwel-Glück wächst (Anführer mehr); ist es voll, gibt es ein Juwel, das man noch nicht hat
function juwelNachNacht(sieg, chef) {
  if (!NETZ_GROSS || !sieg || !P.talente.some((id) => TALENTE[id]?.typ === 'juwel')) return null;
  P.juwelen ||= [];
  P.juwelGlueck = (P.juwelGlueck || 0) + (chef ? 0.45 : 0.25);
  if (P.juwelGlueck < 1) return null;
  P.juwelGlueck -= 1;
  return juwelGeben();
}
function juwelGeben() {
  P.juwelen ||= [];
  const neu = JUWELEN.map((_, i) => i).filter((i) => !P.juwelen.includes(i));
  if (!neu.length) return null;
  const i = neu[(P.nacht * 7 + P.juwelen.length * 3) % neu.length];
  P.juwelen.push(i);
  return JUWELEN[i];
}

// --- ⚜️ Spezialisierungen: eigener kleiner Baum neben dem Netz, Punkte nur aus Prüfungen ---
// Kern unten, darüber zwei Äste mit je zwei Knoten. Wirkungen über mod-Schlüssel wie im Netz (nacht.js).
const SPEZ = {
  chaos: { ico: '🌀', name: 'Chaos', farbe: '#c070ff', text: 'Gift, Zerfall und Explosionen. Gegner gehen von selbst kaputt.', knoten: {
    k: { ico: '🧪', name: 'Zerfall', text: 'Jeder Treffer lässt Gegner bröckeln: 4 Schaden pro Sekunde, 3 s lang.', mod: { gift: 4 } },
    // Spieltest 2026-11-10: mit 30 % + 30 % machte der Funkenregen 60 % des Schadens – jetzt 10 % + 8 %
    a1: { ico: '🎆', name: 'Funkenregen', text: 'Besiegte Gegner zerstieben in Funken: 10 % ihres Lebens als Schaden an bis zu 3 Gegnern daneben.', mod: { leiche: 0.1 } },
    a2: { ico: '🔗', name: 'Kettenreaktion', text: 'Der Funkenregen ist größer und stärker (+8 %).', mod: { leiche: 0.08, leiche_r: 0.6 } },
    b1: { ico: '🍂', name: 'Entropie', text: 'Gegner unter 15 % Leben zerfallen sofort (nicht Bosse).', mod: { entropie: 0.15 } },
    b2: { ico: '🌀', name: 'Chaosriss', text: 'Alle 10 s verliert der stärkste Gegner ein Drittel seines Lebens.', mod: { riss: true } },
  } },
  licht: { ico: '☀️', name: 'Licht', farbe: '#ffe27a', text: 'Heilen, schützen, blenden. Die Burg hält einfach länger.', knoten: {
    k: { ico: '✨', name: 'Heiliges Licht', text: 'Die Mauer heilt sich: +1 alle 6 s.', mod: { mauer_regen: 6 } },
    a1: { ico: '😵', name: 'Blenden', text: 'Alle 10 s sind alle Gegner nahe der Burg 1,5 s geblendet (stehen still).', mod: { blenden: true } },
    a2: { ico: '🔆', name: 'Strahlende Türme', text: 'Türme +20 % Schaden, gegen Geister sogar doppelten.', mod: { turm_dmg: 0.2, licht_geist: true } },
    b1: { ico: '🛡️', name: 'Lichtschild', text: 'Die ersten 8 Schaden an der Mauer jede Nacht prallen ab.', mod: { schild: 8 } },
    b2: { ico: '🕊️', name: 'Wiedergeburt', text: 'Einmal pro Nacht: Fällt die Mauer, steht sie mit halber Kraft wieder auf.', mod: { wiedergeburt: true } },
  } },
  natur: { ico: '🌿', name: 'Natur', farbe: '#6fe07a', text: 'Dornen, Ranken und ein uralter Baum, der mitkämpft.', knoten: {
    k: { ico: '🌿', name: 'Dornenweg', text: 'Alle Gegner auf dem Weg nehmen 1,5 Schaden pro Sekunde.', mod: { dornen: 1.5 } },
    a1: { ico: '🪢', name: 'Wurzelgriff', text: 'Alle 5 s hält eine Wurzel den Gegner am Tor 2 s fest.', mod: { wurzel: true } },
    a2: { ico: '🌳', name: 'Uralter Baum', text: 'Ein Baum neben der Burg kämpft mit: 10 Schaden, große Reichweite.', mod: { baum: true } },
    b1: { ico: '🌱', name: 'Rankentürme', text: 'Jeder 6. Turmtreffer hält den Gegner 0,5 s mit Ranken fest.', mod: { turm_ranken: 0.5 } },
    b2: { ico: '🟫', name: 'Sumpfland', text: 'Alle Gegner 20 % langsamer.', mod: { gegner_tempo: 0.2 } },
  } },
  zeit: { ico: '⏳', name: 'Zeit', farbe: '#7fd8ff', text: 'Langsamer, schneller, nochmal. Wer die Zeit beherrscht, beherrscht die Nacht.', knoten: {
    k: { ico: '🐢', name: 'Zeitlupe', text: 'Alle Gegner 12 % langsamer.', mod: { gegner_tempo: 0.12 } },
    a1: { ico: '⏩', name: 'Beschleunigung', text: 'Alle Zauber 30 % schneller bereit.', mod: { cd_alle: 0.3 } },
    a2: { ico: '🔁', name: 'Echo', text: 'Jeder Zauber wirkt 1 s später an derselben Stelle noch einmal, halb so stark.', mod: { echo: true } },
    b1: { ico: '⏸️', name: 'Zeitstopp', text: 'Alle 15 s bleiben alle Gegner 1,5 s stehen.', mod: { zeitstopp: true } },
    b2: { ico: '⏪', name: 'Rückspulen', text: 'Alle 20 s werden alle Gegner 1,5 Felder zurückgeworfen.', mod: { rueckspulen: true } },
  } },
};
const SPEZ_KANTEN = [['k', 'a1'], ['a1', 'a2'], ['k', 'b1'], ['b1', 'b2']];
const SPEZ_POS = { k: [0, 1.4], a1: [-1.2, 0.2], a2: [-1.6, -1.1], b1: [1.2, 0.2], b2: [1.6, -1.1] };
const spezKnoten = (id) => { const [s, k] = id.split('_'); return SPEZ[s]?.knoten[k]; };
const spezPunkte = () => Object.keys(P.pruefungen).length - P.spezTal.length;
function spezSperre(k) {
  const id = `${P.spez}_${k}`;
  if (P.spezTal.includes(id)) return 'Schon gelernt.';
  if (k !== 'k' && !SPEZ_KANTEN.some(([a, b]) => b === k && P.spezTal.includes(`${P.spez}_${a}`))) return 'Erst den Knoten davor lernen.';
  if (spezPunkte() < 1) return 'Kein Spezialisierungspunkt frei. Bestehe die nächste ⚜️ Prüfung.';
  return null;
}

// Baum aufbauen: Knoten {id, x, y, ico, name, text, mod, typ, farbe, teilVon}, Nachbarn in nb
// Gruppe i: großer Knoten `n{i}`, kleine `n{i}_0..2` im Dreieck darum. Wege `w{k}`, Schlüsseltalente `k{i}`.
const TALENTE = { mitte: { id: 'mitte', x: 0, y: 0, ico: '🧙', name: 'Dein Held', typ: 'mitte', nb: [] } };
// Lage der Gruppen [Abstand vom Helden, Winkel in Grad, 0 = oben]: innen 6, Mitte 12, außen 6; Schlüssel hinter den äußeren
const RING = { innen: [3.6, 0, 60, 6], mitte: [6.9, 15, 30, 12], aussen: [10.2, 30, 60, 6], schluessel: 12.6, wunder: 11.6, stern: 14.6 };
// Schlüsseltalent hinter der äußeren Gruppe i – bewusst nicht beim gleichen Thema (v12): Eisblume → Erzmagier, Felssturz → Schützenkönig,
// Echo → Festung, Scharfschützen → Weltenbrand, Meteorschauer → Schwere Geschütze, Blitzableiter → Turmherr
const SCHLUESSEL_AN = [3, 0, 4, 5, 1, 2];
// klein = kompaktes Netz für Burg 7 (Nutzerwunsch 2026-11-09: weniger Talente, alle großen Kräfte und Schlüsseltalente
// bleiben, man kommt schneller hin und überblickt es besser): je Gruppe nur EIN kleiner Knoten (der zum Helden zeigt),
// keine Wegknoten, enger zusammen. Ids bleiben gleich (n{i}, n{i}_0, k{i}) – weggefallene Knoten geben ihren Punkt zurück.
// Aufgerufen beim Laden (volles Netz) und in main.js nach dem Laden des Spielstands mit der richtigen Burg.
let NETZ_KLEIN = false;
function baueBaum(klein = false, gross = false) {
  NETZ_KLEIN = klein; NETZ_GROSS = gross && !klein;
  for (const id of Object.keys(TALENTE)) if (id !== 'mitte') delete TALENTE[id];
  TALENTE.mitte.nb = [];
  const kante = (a, b) => { if (!TALENTE[a].nb.includes(b)) { TALENTE[a].nb.push(b); TALENTE[b].nb.push(a); } };
  const mass = klein ? 0.72 : 1, kleine = klein ? 1 : 3;
  const polar = (r, grad) => ({ x: Math.sin(grad * Math.PI / 180) * r * mass, y: -Math.cos(grad * Math.PI / 180) * r * mass });
  const knoten = (id, daten, p) => { TALENTE[id] = { ...daten, id, x: p.x, y: p.y, nb: [] }; };
  let wk = 0;
  // Weg von Knoten a nach b; ist er lang, liegen kleine Wegknoten dazwischen (etwa alle 1,8 Felder) – im kleinen Netz keine
  const weg = (a, b) => {
    const A = TALENTE[a], B = TALENTE[b], d = Math.hypot(B.x - A.x, B.y - A.y), n = klein ? 0 : Math.max(0, Math.ceil(d / 1.8) - 1);
    let vor = a;
    for (let i = 1; i <= n; i++) {
      const id = `w${wk}`;
      knoten(id, { ...WEGKNOTEN[wk++ % WEGKNOTEN.length], typ: 'klein' }, { x: A.x + (B.x - A.x) * i / (n + 1), y: A.y + (B.y - A.y) * i / (n + 1) });
      kante(vor, id); vor = id;
    }
    kante(vor, b);
  };
  // Gruppen setzen
  const lagen = [];
  for (const [r, start, schritt, n] of [RING.innen, RING.mitte, RING.aussen]) for (let i = 0; i < n; i++) lagen.push({ r, grad: start + i * schritt });
  GRUPPEN.forEach((g, i) => {
    const { r, grad } = lagen[i], c = polar(r, grad), a = ART[g.art], id = `n${i}`;
    knoten(id, { ...g, klein: undefined, typ: 'gross', farbe: a.farbe }, c);
    // drei kleine im Dreieck (im kleinen Netz nur einer), einer zeigt zum Helden
    for (let j = 0; j < kleine; j++) {
      const [ka, kn] = g.klein[klein && i >= 6 ? 1 : j], kl = ART[ka].klein[kn];   // zwei eigene, einer aus einem Nachbarthema; kleines Netz: innen der erste, sonst der zweite (dort stecken Tempo und Kosten)
      const w = (grad + 180 + j * 120) * Math.PI / 180;
      knoten(`${id}_${j}`, { ...kl, typ: 'klein', farbe: ART[ka].farbe, thema: ka, teilVon: id }, { x: c.x + Math.sin(w) * 0.9, y: c.y - Math.cos(w) * 0.9 });
      kante(`${id}_${j}`, id);
    }
    if (kleine > 1) for (let j = 0; j < kleine; j++) kante(`${id}_${j}`, `${id}_${(j + 1) % kleine}`);
  });
  // Verbindungen zwischen Gruppen: vom kleinen Knoten der einen, der der anderen am nächsten ist
  // (im kleinen Netz gibt es je Gruppe nur den einen kleinen Knoten: jede große Kraft kostet so genau 2 Punkte)
  const naechster = (i, zu) => (klein ? [`n${i}_0`] : [0, 1, 2].map((j) => `n${i}_${j}`)).sort((p, q) => Math.hypot(TALENTE[p].x - zu.x, TALENTE[p].y - zu.y) - Math.hypot(TALENTE[q].x - zu.x, TALENTE[q].y - zu.y))[0];
  const verbinde = (i, j) => weg(naechster(i, TALENTE[`n${j}`]), naechster(j, TALENTE[`n${i}`]));
  for (let i = 0; i < 6; i++) { weg('mitte', naechster(i, TALENTE.mitte)); verbinde(i, (i + 1) % 6); }   // innen: zum Helden und im Kreis
  for (let i = 0; i < 6; i++) { verbinde(i, 6 + ((2 * i + 11) % 12)); verbinde(i, 6 + 2 * i); }          // innen → die zwei mittleren daneben
  for (let i = 0; i < 12; i++) verbinde(6 + i, 6 + ((i + 1) % 12));                                       // Mitte: im Kreis
  for (let i = 0; i < 6; i++) { verbinde(18 + i, 6 + 2 * i); verbinde(18 + i, 6 + 2 * i + 1); }          // außen → die zwei mittleren davor
  // Schlüsseltalente hinter den äußeren Gruppen
  for (let i = 0; i < 6; i++) {
    knoten(`k${i}`, { ...SCHLUESSEL[SCHLUESSEL_AN[i]], typ: 'key' }, polar(RING.schluessel, RING.aussen[1] + i * RING.aussen[2]));
    weg(klein ? `n${18 + i}` : naechster(18 + i, TALENTE[`k${i}`]), `k${i}`);   // Schlüsseltalent hinter dem großen Knoten
  }
  // ✦ Wunder zwischen je zwei äußeren Gruppen (nur im großen Netz): Wunder i liegt bei Winkel 60·i, die Nachbarn bei ±30°
  if (!klein) for (let i = 0; i < 6; i++) {
    knoten(`x${i}`, { ...WUNDER[i], typ: 'wunder' }, polar(RING.wunder, i * 60));
    weg(naechster(18 + ((i + 5) % 6), TALENTE[`x${i}`]), `x${i}`);
    weg(naechster(18 + i, TALENTE[`x${i}`]), `x${i}`);
  }
  // ✧ Funde als Abstecher vom mittleren Ring (zuletzt angelegt, damit die Ids der Wegknoten alter Spielstände gleich bleiben)
  if (!klein) for (let i = 0; i < 12; i++) {
    const grad = RING.mitte[1] + (i + 0.5) * RING.mitte[2], ziel = polar(RING.mitte[0] - 0.4, grad);
    const an = Object.values(TALENTE).filter((t) => t.id[0] === 'w').sort((p, q) => Math.hypot(p.x - ziel.x, p.y - ziel.y) - Math.hypot(q.x - ziel.x, q.y - ziel.y))[0];
    const r = Math.hypot(an.x, an.y) + 1.05, w = Math.atan2(an.x, -an.y);
    knoten(`f${i}`, { ...FUNDE[i], typ: 'fund' }, { x: Math.sin(w) * r, y: -Math.cos(w) * r });
    kante(an.id, `f${i}`);
  }
  // ✦ Kraft-Funde zwischen innerem und mittlerem Ring: Abstecher seitlich vom Wegknoten, der dem Ziel am nächsten liegt
  if (!klein) for (let i = 0; i < 12; i++) {
    const ziel = polar(5.3, RING.mitte[1] + i * RING.mitte[2] + 15);
    const an = Object.values(TALENTE).filter((t) => t.id[0] === 'w' && Math.hypot(t.x, t.y) < 6.2).sort((p, q) => Math.hypot(p.x - ziel.x, p.y - ziel.y) - Math.hypot(q.x - ziel.x, q.y - ziel.y))[0];
    let dx = ziel.x - an.x, dy = ziel.y - an.y, d = Math.hypot(dx, dy);
    if (d < 0.3) { dx = an.x; dy = an.y; d = Math.hypot(dx, dy); }   // liegt fast drauf: nach außen schieben
    knoten(`v${i}`, { ...KRAFT_FUNDE[i], typ: 'fund', kraft: true }, { x: an.x + dx / d * 0.95, y: an.y + dy / d * 0.95 });
    kante(an.id, `v${i}`);
  }
  if (!NETZ_GROSS) return;
  // 🌌 Sternenring (LK/Endlos): Erzschlüssel o{i} hinter Wunder i (ein Wegknoten dazwischen)
  for (let i = 0; i < 6; i++) {
    knoten(`o${i}`, { ...ERZSCHLUESSEL[i], typ: 'key', erz: true }, polar(RING.stern, i * 60));
    weg(`x${i}`, `o${i}`);
  }
  // 💎 Juwel-Fassungen: zwischen mittlerem und äußerem Ring an der freiesten Stelle um Winkel 60·i, als Abstecher vom nächsten Knoten
  const alle = () => Object.values(TALENTE);
  for (let i = 0; i < 6; i++) {
    let best = null, bd = -1;
    for (let r = 8.2; r <= 9.8; r += 0.2) for (let gr = i * 60 - 14; gr <= i * 60 + 14; gr += 2) {
      const p = polar(r, gr), d = Math.min(...alle().map((t) => Math.hypot(t.x - p.x, t.y - p.y)));
      if (d > bd) { bd = d; best = p; }
    }
    const an = alle().filter((t) => !['key', 'wunder', 'juwel', 'mitte'].includes(t.typ)).sort((p, q) => Math.hypot(p.x - best.x, p.y - best.y) - Math.hypot(q.x - best.x, q.y - best.y))[0];
    knoten(`j${i}`, { ico: '💎', name: 'Juwel-Fassung', text: `Setze ein Juwel ein: Es verändert alle gelernten Knoten im Kreis darum (${String(JUWEL_R).replace('.', ',')} Felder). Juwelen findest du nach gehaltenen Nächten.`, typ: 'juwel' }, best);
    kante(an.id, `j${i}`);
  }
}
baueBaum();

// Lernbare Knoten auf dem kürzesten Weg zu ziel (für „Weg dorthin“ und den Balance-Bot).
// Knoten, die einen noch nicht gelernten Cluster brauchen, werden umgangen – fehlt dem Ziel selbst
// sein Cluster, geht der Weg erst dorthin.
function talentWeg(ziel, gelernt = P.talente) {
  const vor = {}, q = [], hat = (id) => gelernt.includes(id);
  for (const id of gelernt) { vor[id] = null; q.push(id); }
  const t = TALENTE[ziel];
  if (t.braucht && !hat(t.braucht)) {
    const erst = talentWeg(t.braucht, gelernt);
    return erst.length ? erst.concat(talentWeg(ziel, [...gelernt, ...erst])) : [];
  }
  while (q.length) {
    const id = q.shift();
    if (id === ziel) break;
    for (const n of TALENTE[id].nb) {
      // Wahl-Knoten sind Sackgassen: nur betreten, wenn sie selbst das Ziel sind
      if (n in vor || (TALENTE[n].gruppe && n !== ziel) || (TALENTE[n].braucht && !hat(TALENTE[n].braucht))) continue;
      vor[n] = id; q.push(n);
    }
  }
  if (!(ziel in vor)) return [];
  const weg = [];
  for (let x = ziel; x && !hat(x); x = vor[x]) weg.unshift(x);
  return weg;
}

// --- XP und Level ---
function heldLevel(xp = P.xp) {
  let l = 1;
  while (xp >= xpFuerLevel(l)) { xp -= xpFuerLevel(l); l++; }
  return { level: l, rest: xp, noetig: xpFuerLevel(l) };
}
const punkteFrei = () => (heldOffen() ? heldLevel().level - 1 + (P.erbePunkt || 0) - (P.talente.length - 1) : 0);   // vor HELD_AB: noch keine Punkte (XP zählen still mit)

// Summe aus Steinen im Sockel, allen gelernten Talenten (wirken immer) und aktiven Kombos
function talentWerte(liste = [...P.talente, ...P.spezTal]) {
  const T = { zauber: [] };
  // ✧ Funde wachsen mit dem Level
  const fund = (t) => { if (!t?.wachsen) return t?.mod; const f = fundFaktor(), m = { ...t.mod }; for (const k of t.wachsen) m[k] *= f; return m; };
  // 💎 Juwelen: eingesetzte Juwelen in gelernten Fassungen verändern die gelernten Knoten in ihrem Kreis
  const fassungen = NETZ_GROSS ? liste.filter((id) => TALENTE[id]?.typ === 'juwel' && juwelVon(id)).map((id) => [TALENTE[id], juwelVon(id)]) : [];
  const mal = (id, m) => {
    const t = TALENTE[id];
    if (!m || !t || !fassungen.length) return m;
    let f = 1;
    for (const [j, J] of fassungen) if (J.mal && juwelImKreis(j, t)) f *= J.mal(t);
    if (f === 1) return m;
    const n = {};
    for (const [k, v] of Object.entries(m)) n[k] = typeof v === 'number' && k !== 'turm_max' ? v * f : v;
    return n;
  };
  const juwelJe = fassungen.filter(([, J]) => J.je).map(([j, J]) => {
    const n = liste.filter((id) => TALENTE[id] && juwelImKreis(j, TALENTE[id])).length, m = {};
    for (const [k, v] of Object.entries(J.je)) m[k] = v * n;
    return m;
  });
  for (const m0 of [...steinMods(), ...liste.map((id) => mal(id, fund(TALENTE[id])) || spezKnoten(id)?.mod), ...juwelJe, ...meisterMods(), ...kombosAktiv().map((k) => k.mod), ...schatzMods()]) {   // 🏅 Schätze aus den Abzeichen (abzeichen.js)
    const m = m0 || {};
    for (const [k, v] of Object.entries(m)) {
      if (k === 'zauber') T.zauber.push(v);
      else if (typeof v === 'number') T[k] = (T[k] || 0) + v;
      else T[k] = v;
    }
  }
  T.zauber = [...new Set(T.zauber)];   // derselbe Zauber aus Wunder und Schatz zählt einmal
  // 💪 Deine Stärke: auf das, was in der letzten Nacht am meisten Schaden gemacht hat (P.staerke, nacht.js staerkeMerken)
  if (T.staerke) { const k = P.staerke === 'zauber' ? 'alle_dmg' : 'turm_dmg'; T[k] = (T[k] || 0) + T.staerke; }
  return T;
}

// Abstand (Schritte) jedes Knotens zum nächsten gelernten Knoten
function talentAbstand() {
  const d = {}, q = [...P.talente];
  for (const id of q) d[id] = 0;
  while (q.length) {
    const id = q.shift();
    for (const n of TALENTE[id].nb) if (d[n] === undefined) { d[n] = d[id] + 1; q.push(n); }
  }
  return d;
}

// Warum kann ein Knoten (nicht) gelernt werden? null = geht
function talentSperre(id) {
  const t = TALENTE[id];
  if (P.talente.includes(id)) return 'Schon gelernt.';
  if (!t.nb.some((n) => P.talente.includes(n))) {
    const s = talentAbstand()[id];
    return s > 1 ? `Noch ${s - 1} Talent${s - 1 === 1 ? '' : 'e'} auf dem Weg dorthin.` : 'Erst einen Nachbarn lernen.';
  }
  if (t.gruppe && P.talente.some((x) => TALENTE[x].gruppe === t.gruppe)) return 'Du hast hier schon die andere Möglichkeit gewählt.';
  if (t.braucht && !P.talente.includes(t.braucht)) return `Braucht zuerst ${TALENTE[t.braucht].ico} ${TALENTE[t.braucht].name}.`;
  // 🎯 Scharfschützenburg: nur, wenn höchstens so viele Türme stehen, wie sie erlaubt
  const tmax = t.mod?.turm_max, zahl = Object.keys(P.tuerme || {}).length;
  if (tmax && zahl > tmax) return `Hier dürfen höchstens ${tmax} Türme stehen – du hast ${zahl}. Verkaufe erst ${zahl - tmax} Turm${zahl - tmax === 1 ? '' : 'e'} (Turm antippen → Verkaufen).`;
  if (punkteFrei() < 1) return 'Kein Talentpunkt frei. Halte Nächte, um Level aufzusteigen.';
  return null;
}

// --- Ansicht: Blatt mit dem Baum ---
let TSEL = 'mitte', RESET_WARTE = false, TTAB = 'netz', SSEL = 'k', SPEZ_WARTE = null;

function talentBlatt(tab = TTAB) {
  TTAB = tab;
  // Beim allerersten Öffnen erst die Erklärkarte zum Talentnetz (kam sonst erst am 2. Abend), danach das Blatt
  if (typeof erklaere === 'function' && erklaere('talente', '', () => talentBlatt(tab))) return;
  karte('<div class="ttabs" id="ttabs"></div><div id="talentBaum"></div><div id="talentInfo"></div>', [{ label: 'Fertig', fn: () => { if (P.phase === 'abend') abendStart(); else if (P.phase === 'nacht' && N) { nachtKnoepfe(); nachtInfo(); } } }]);   // Abzeichen „✨ 1“ und Pausetext neu
  $('#overlay .sheet').classList.add('breit');
  talentRender();
}

function talentRender() {
  const sp = spezPunkte(), np = punkteFrei();
  $('#ttabs').innerHTML = `<button data-tab="steine" class="${TTAB === 'steine' ? 'an' : ''}">🪄 Zauber</button>
    <button data-tab="netz" class="${TTAB === 'netz' ? 'an' : ''}">🌐 Talentnetz${np > 0 ? ` <span class="badge">${np}</span>` : ''}</button>
    <button data-tab="spez" class="${TTAB === 'spez' ? 'an' : ''}">⚜️ Spezialisierung${sp > 0 ? ` <span class="badge">${sp}</span>` : ''}</button>
    <button data-tab="buch" class="${TTAB === 'buch' ? 'an' : ''}">📖 Kombo-Buch <span class="hinweis">${P.kombos.length}/${KOMBO.length + DREIER.length}</span></button>`;
  for (const b of document.querySelectorAll('#ttabs button')) b.onclick = () => { TTAB = b.dataset.tab; talentRender(); };
  if (TTAB === 'spez') spezRender(); else if (TTAB === 'buch') buchRender(); else if (TTAB === 'steine') steinRender(); else netzRender();
}

// --- 📖 Kombo-Buch: 15 Paare und 20 Dreier; entdeckt = in einer Nacht ausgelöst ---
function buchRender() {
  const aktiv = kombosAktiv().map((k) => k.id), da = (liste) => liste.filter((k) => P.kombos.includes(k.id)).length;
  const karte = (k, wie) => {
    const ist = P.kombos.includes(k.id), an = aktiv.includes(k.id);
    return `<div class="kkarte ${ist ? 'da' : ''} ${an ? 'an' : ''}">
      <div class="kpaar">${k.paar.map((t) => THEMEN[t].ico).join(' + ')}${an ? ' <span class="kaktiv">aktiv</span>' : ''}</div>
      ${ist ? `<div class="kname">${k.ico} ${esc(k.name)}</div><div class="ktext">${esc(k.text)}</div>`
        : `<div class="kname">❔ ???</div><div class="ktext">${an ? 'Wirkt schon – löse sie in der Nacht aus!' : `${k.paar.map((t) => THEMEN[t].name).join(' + ')}: ${wie}`}</div>`}</div>`;
  };
  $('#talentBaum').innerHTML = `<div class="tkopf"><h2>📖 Kombo-Buch</h2><span><b>${P.kombos.length} von ${KOMBO.length + DREIER.length}</b> entdeckt</span></div>
    <p class="hinweis">Kombos kosten nichts: Sie wirken von selbst, sobald die richtigen 🪄 Zauber zusammen eingesetzt sind. Entdeckt ist eine Kombo, wenn sie in einer Nacht zum ersten Mal auslöst.</p>
    <h3 class="kabschnitt">🔗 Zweier-Kombos <span class="hinweis">${da(KOMBO)}/${KOMBO.length} · Zauber zweier Richtungen</span></h3>
    <div class="kombobuch">${KOMBO.map((k) => karte(k, 'Zauber beider Richtungen zusammen einsetzen.')).join('')}</div>
    <h3 class="kabschnitt">🔗🔗 Dreier-Kombos <span class="hinweis">${da(DREIER)}/${DREIER.length} · Zauber dreier Richtungen</span></h3>
    <div class="kombobuch">${DREIER.map((k) => karte(k, 'Zauber aller drei Richtungen zusammen einsetzen.')).join('')}</div>`;
  $('#talentInfo').innerHTML = '';
}

function netzRender() {
  // Das ganze Netz ist von Anfang an sichtbar – so kann man seinen Weg planen.
  // Was noch weit weg ist, ist nur etwas blasser.
  const d = talentAbstand(), U = 60;
  const sichtbar = Object.values(TALENTE);
  const xs = sichtbar.map((t) => t.x), ys = sichtbar.map((t) => t.y);
  const x0 = Math.min(...xs) - 1.4, y0 = Math.min(...ys) - 1.4, w = Math.max(...xs) + 1.4 - x0, h = Math.max(...ys) + 1.4 - y0;
  const vis = new Set(sichtbar.map((t) => t.id));
  // Zarte Ringe hinter den Gruppen (innen, Mitte, außen)
  const stuecke = [RING.innen[0], RING.mitte[0], RING.aussen[0]].map((r) => `<circle r="${r * U}" fill="none" stroke="#3a4a80" stroke-opacity=".35" stroke-width="2" stroke-dasharray="4 10"/>`).join('');
  // Weg vom Gelernten zum gewählten Knoten (gestrichelt)
  const weg = TSEL && !P.talente.includes(TSEL) ? talentWeg(TSEL) : [];
  const wegSet = new Set(weg);
  // Große Knoten mit zartem Kreis dahinter
  // 🏅 Meisterschaft: goldener Ring = gewählt, pulsierend = Gruppe fertig, Meisterschaft noch frei
  const cluster = sichtbar.filter((t) => t.typ === 'gross').map((t) => {
    const fertig = gruppeKomplett(t.id), m = fertig && P.meister?.[t.id] !== undefined;
    return `<circle cx="${t.x * U}" cy="${t.y * U}" r="${(fertig ? 1.35 : 0.7) * U}" class="tcluster ${P.talente.includes(t.id) ? 'an' : ''} ${m ? 'meister' : fertig ? 'meisterfrei' : ''}"/>`;
  }).join('');
  // 💎 Kreis jeder Juwel-Fassung (gefüllt, wenn ein Juwel darin steckt); 🌌 Sternenring als zarter Kreis
  const juwelKreise = (NETZ_GROSS ? `<circle r="${RING.stern * U}" fill="none" stroke="#b07aff" stroke-opacity=".35" stroke-width="2" stroke-dasharray="2 8"/>` : '')
    + sichtbar.filter((t) => t.typ === 'juwel').map((t) => `<circle cx="${t.x * U}" cy="${t.y * U}" r="${JUWEL_R * U}" class="jkreis ${juwelVon(t.id) ? 'an' : ''} ${TSEL === t.id ? 'sel' : ''}"/>`).join('');
  let kanten = '';
  for (const t of sichtbar) for (const n of t.nb) {
    if (n < t.id || !vis.has(n)) continue;
    const an = P.talente.includes(t.id) && P.talente.includes(n);
    const plan = (wegSet.has(t.id) || P.talente.includes(t.id)) && (wegSet.has(n) || P.talente.includes(n)) && !an;
    kanten += `<line x1="${t.x * U}" y1="${t.y * U}" x2="${TALENTE[n].x * U}" y2="${TALENTE[n].y * U}" class="tk ${an ? 'an' : ''} ${plan ? 'plan' : ''}"/>`;
  }
  const vorschlag = talentVorschlag();   // 🤖 goldener Ring: empfohlener nächster Knoten
  const r = { mitte: 0.5, key: 0.5, wunder: 0.52, fund: 0.36, gross: 0.42, wahl: 0.36, faehig: 0.34, klein: 0.3, juwel: 0.44 };
  const knoten = sichtbar.map((t) => {
    const an = P.talente.includes(t.id), geht = !an && !talentSperre(t.id) && t.id !== 'mitte';
    const fern = !an && d[t.id] > 1 && TSEL !== t.id && !wegSet.has(t.id);
    const farbe = t.farbe ? ` style="--farbe:${t.farbe}"` : '';
    return `<g class="tn ${t.typ} ${t.erz ? 'erz' : ''} ${an ? 'an' : ''} ${geht ? 'geht' : ''} ${fern ? 'fern' : ''} ${wegSet.has(t.id) ? 'plan' : ''} ${TSEL === t.id ? 'sel' : ''} ${t.id === vorschlag ? 'vorschlag' : ''}" data-t="${t.id}"${farbe} transform="translate(${t.x * U},${t.y * U})">
      <circle r="${r[t.typ] * U}"/>
      <text style="font-size:${r[t.typ] * U * 0.95}px">${t.typ === 'juwel' ? juwelVon(t.id)?.ico || t.ico : t.ico}</text>${t.thema ? `<g class="tmarke" transform="translate(${0.27 * U},${0.24 * U})"><circle r="${0.16 * U}"/><text style="font-size:${0.2 * U}px">${THEMA_ICO[t.thema]}</text></g>` : ''}</g>`;
  }).join('');
  const L = heldLevel();
  $('#talentBaum').innerHTML = `<div class="tkopf"><h2>✨ Talente</h2><span>🧙 Level ${L.level} · ${L.rest}/${L.noetig} XP · <b>${punkteFrei()} Punkt${punkteFrei() === 1 ? '' : 'e'} frei</b></span>${vorschlag ? '<button class="btn gold klein" id="talentAuto" title="Lernt alle freien Punkte nach einem Vorschlag – der goldene Ring zeigt den nächsten">🤖 Für mich verteilen</button>' : ''}</div>
    ${steinZeile()}
    <div class="netzrahmen"><svg class="talentsvg ganz" preserveAspectRatio="xMidYMid meet">${stuecke}${juwelKreise}${cluster}${kanten}${knoten}</svg>
      <div class="zoomknoepfe"><button data-z="1.4" title="Näher heran">➕</button><button data-z="0.7" title="Weiter weg">➖</button><button data-z="0" title="Ganzes Netz">🧭</button></div>
      <div id="netzInfo" class="netzinfo"></div></div>`;
  $('#talentInfo').innerHTML = '';   // Info schwebt im Netz, direkt beim angetippten Knoten (Nutzerwunsch: Knopf nah an der Auswahl)
  netzZoom({ x0, y0, w, h, U });
  $('#zuSteinen').onclick = () => { TTAB = 'steine'; talentRender(); };
  if ($('#talentAuto')) $('#talentAuto').onclick = talenteVerteilen;
  // 📱 Nutzerwunsch 2026-11-15: am Handy liegt der Lernen-Knopf weit unten – den gewählten Knoten nochmal antippen = lernen
  for (const g of document.querySelectorAll('#talentBaum [data-t]')) g.onclick = () => {
    if (TZ.gezogen) return;
    const id = g.dataset.t;
    if (TSEL === id && talentLernbar(id)) { talentLernen(id); return; }
    TSEL = id; RESET_WARTE = false; talentRender();
    if (talentLernbar(id) && (P.gesehen.nochmalTippen || 0) < 3) { P.gesehen.nochmalTippen = (P.gesehen.nochmalTippen || 0) + 1; toast('👆 Nochmal antippen = lernen'); }
  };
  talentInfo();
}

// 🔍 Netz zoomen und verschieben: Knöpfe, Mausrad, Ziehen (Maus und Finger). TZ bleibt beim Neuzeichnen erhalten.
let TZ = { s: 1.8, cx: 0, cy: 0, gezogen: false };
function netzZoom({ x0, y0, w, h, U }) {
  const svg = $('#talentBaum svg');
  const setze = () => {
    TZ.s = Math.max(1, Math.min(4, TZ.s));
    const vw = w / TZ.s, vh = h / TZ.s;
    TZ.cx = Math.max(x0 + vw / 2, Math.min(x0 + w - vw / 2, TZ.cx));
    TZ.cy = Math.max(y0 + vh / 2, Math.min(y0 + h - vh / 2, TZ.cy));
    svg.setAttribute('viewBox', `${(TZ.cx - vw / 2) * U} ${(TZ.cy - vh / 2) * U} ${vw * U} ${vh * U}`);
    netzInfoLage();
  };
  setze();
  for (const b of document.querySelectorAll('.zoomknoepfe button')) b.onclick = () => {
    const z = +b.dataset.z;
    if (z) TZ.s *= z; else Object.assign(TZ, { s: 1, cx: 0, cy: 0 });
    setze();
  };
  // Mausrad scrollt das Blatt; Zoomen mit Strg + Mausrad (oder ➕ ➖), damit man die Infokarte darunter erreicht
  svg.onwheel = (ev) => { if (!ev.ctrlKey) return; ev.preventDefault(); TZ.s *= ev.deltaY < 0 ? 1.15 : 1 / 1.15; setze(); };
  let start = null;
  svg.onpointerdown = (ev) => { start = { x: ev.clientX, y: ev.clientY, cx: TZ.cx, cy: TZ.cy }; TZ.gezogen = false; };
  svg.onpointermove = (ev) => {
    if (!start) return;
    const dx = ev.clientX - start.x, dy = ev.clientY - start.y;
    if (!TZ.gezogen && Math.hypot(dx, dy) < 6) return;
    TZ.gezogen = true;
    const k = (w / TZ.s) / svg.clientWidth;   // Einheiten pro Bildschirmpixel (ungefähr)
    TZ.cx = start.cx - dx * k; TZ.cy = start.cy - dy * k;
    setze();
  };
  svg.onpointerup = svg.onpointerleave = () => { start = null; setTimeout(() => { TZ.gezogen = false; }, 0); };
}

// Die schwebende Info liegt oben, wenn der gewählte Knoten in der unteren Hälfte des Netzes ist, sonst unten
function netzInfoLage() {
  const box = $('#netzInfo'), svg = $('#talentBaum svg'), t = TALENTE[TSEL];
  if (!box || !svg || !t) return;
  const r = svg.getBoundingClientRect(), p = svg.createSVGPoint();
  p.x = t.x * 60; p.y = t.y * 60;
  // Ecke gegenüber dem Knoten: oben/unten und links/rechts, damit Knoten und Mitte frei bleiben
  const m = svg.getScreenCTM(), q = m ? p.matrixTransform(m) : null;
  const y = q ? q.y - r.top : r.height / 2, x = q ? q.x - r.left : r.width / 2;
  box.classList.toggle('oben', y > r.height / 2);
  box.classList.toggle('rechts', x < r.width / 2 - 20);
}

function talentInfo() {
  const t = TALENTE[TSEL], box = $('#netzInfo') || $('#talentInfo');
  setTimeout(netzInfoLage, 0);
  if (t.id === 'mitte') {
    const L = heldLevel().level, preis = resetPreis(L), gelernt = P.talente.length - 1 + P.spezTal.length;
    box.innerHTML = figurText(`<h3>🧙 Dein Held</h3><p class="hinweis">Tippe einen Knoten an – hier erscheint, was er kann, und der Knopf zum Lernen.</p>
      <details><summary class="hinweis">❓ Wie funktioniert das Netz?</summary><p class="hinweis">Hier beginnt jeder Weg. Überall im Netz liegen Gruppen: ein großer Knoten mit einer besonderen Kraft und drei kleine, die zu ihm passen. Wege verbinden die Gruppen, ganz außen warten Schlüsseltalente mit Nachteil.${NETZ_KLEIN ? '' : ' Zwischen ihnen liegen ✦ Wunder, die etwas ganz Neues freischalten (neuer Turm, neue Zauber, Eule …). Lernst du eine Gruppe ganz, wählst du dort eine 🏅 Meisterschaft.'} Alles erreichst du nie – plane deinen Weg! Alles Gelernte wirkt immer – egal, welche 🪄 Zauber gerade eingesetzt sind. Ziehen verschiebt das Netz, ➕ ➖ zoomen. Türme, Mauer und Torwache kaufst du mit Gold.${NETZ_KLEIN ? '' : ' Kleine ✧ Funde am Rand der Wege bringen eigene Kräfte: Sternschnuppen, Feuervogel, weite Zauber, Kombo-Kraft, günstigere Türme …'}${NETZ_GROSS ? ' Ganz außen liegt der 🌌 Sternenring mit sechs Erzschlüsseln: sehr stark, aber jeder ändert deinen Spielstil mit einem großen Nachteil – lies ihn genau. 💎 Juwel-Fassungen sind Abstecher: Ein eingesetztes Juwel verstärkt alle gelernten Knoten in seinem Kreis. Juwelen findest du nach gehaltenen Nächten und kannst sie kostenlos tauschen.' : ''}</p></details>
      ${gelernt || P.spez ? `<button class="btn ${RESET_WARTE ? 'warn' : 'leise'}" id="resetBtn" ${P.gold < preis ? 'disabled' : ''}>${RESET_WARTE ? 'Wirklich? Nochmal tippen!' : `🔄 Alles zurücksetzen (${gelernt} Punkte) · ${preis} 🪙`}${fehlt(preis)}</button>
      <p class="hinweis">Setzt auch die Spezialisierung zurück. Der Preis steigt mit deinem Level.</p>` : ''}`);
    const b = $('#resetBtn');
    if (b) b.onclick = () => {
      if (!RESET_WARTE) { RESET_WARTE = true; talentInfo(); return; }
      goldDazu(-preis); P.talente = ['mitte']; P.spezTal = []; P.spez = null; P.meister = {}; RESET_WARTE = false; speichern(); talentRender();
    };
    return;
  }
  const sperre = talentSperre(t.id), an = P.talente.includes(t.id);
  const bereich = t.teilVon ? ` · gehört zu ${TALENTE[t.teilVon].ico} ${TALENTE[t.teilVon].name}` : '';
  const art = { key: t.erz ? '🌌 Erzschlüssel im Sternenring: sehr stark, mit großem Nachteil' : '👑 Schlüsseltalent: stark, aber mit Nachteil', juwel: '💎 Juwel-Fassung', wunder: '✦ Wunder: schaltet etwas Neues frei', fund: t.kraft ? '✧ Fund: macht etwas Bestimmtes stärker' : '✧ Fund: eine eigene kleine Kraft', gross: '⭐ Großer Knoten', klein: '• Kleiner Knoten' }[t.typ] + bereich;
  const weg = an ? [] : talentWeg(t.id);
  const wegText = !an && weg.length > 1 ? `<p class="hinweis">🧭 Weg dorthin: ${weg.length} Punkte (gestrichelt markiert).</p>` : '';
  // 💪 anpassende Knoten: sagen, worauf sie gerade wirken
  const jetzt = t.mod?.staerke ? `<p class="hinweis">Gerade: ${STAERKE_NAME[P.staerke] || STAERKE_NAME.turm}</p>`
    : t.mod?.lieb_turm && lieblingsturm() ? `<p class="hinweis">Gerade: ${TUERME[lieblingsturm()].ico} ${TUERME[lieblingsturm()].name}</p>`
    : t.wachsen ? `<p class="hinweis">📈 Wächst mit deinem Level – gerade ×${String(Math.round(fundFaktor() * 100) / 100).replace('.', ',')}.</p>`
    // ✦ Wunder mit einem Zauber, den es auch als 🏅 Schatz gibt (z. B. ☄️ Meteor): schon gekauft? Dann bringt das Wunder nichts Neues
    : t.mod?.zauber && typeof SCHAETZE !== 'undefined' && Object.keys(SCHAETZE).some((s) => SCHAETZE[s].mod?.zauber === t.mod.zauber && schatzHat(s))
      ? `<p class="hinweis">⚠️ Diesen Zauber hast du schon als 🏅 Schatz – das Wunder bringt ihn nicht ein zweites Mal.</p>` : '';
  // 🏅 Meisterschaft der Gruppe (am großen Knoten und an seinen kleinen)
  const gid = t.typ === 'gross' ? t.id : t.teilVon, mliste = gid && !NETZ_KLEIN && MEISTER[TALENTE[gid].art];
  let meister = '';
  if (mliste) {
    const fertig = gruppeKomplett(gid), gew = P.meister?.[gid];
    meister = `<div class="meisterbox"><h4>🏅 Meisterschaft</h4><p class="hinweis">${fertig ? 'Die ganze Gruppe ist gelernt! Wähle eine Meisterschaft – kostenlos, du kannst jederzeit wechseln.'
      : `Lerne die ganze Gruppe (${TALENTE[gid].ico} und die 3 kleinen Knoten darum), dann wählst du hier eine davon – kostenlos.`}</p>
      <div class="meisterwahl">${mliste.map((m, i) => `<button data-meister="${i}" class="${gew === i && fertig ? 'sel' : ''}" ${fertig ? '' : 'disabled'}><b>${m.ico} ${esc(m.name)}</b><span class="hinweis">${esc(m.text)}</span></button>`).join('')}</div></div>`;
  }
  // 💎 Juwel-Fassung: eigene Juwelen zum Einsetzen (antippen = einsetzen bzw. tauschen, kostenlos; ein Juwel steckt höchstens in einer Fassung)
  let juwel = '';
  if (t.typ === 'juwel') {
    const drin = P.juwelIn?.[t.id], liste = P.juwelen || [];
    const wo = (i) => Object.entries(P.juwelIn || {}).find(([f, x]) => x === i && f !== t.id)?.[0];
    const imKreis = Object.values(TALENTE).filter((o) => juwelImKreis(t, o));
    juwel = `<div class="meisterbox"><h4>💎 Juwelen</h4>
      <p class="hinweis">Im Kreis liegen ${imKreis.length} Knoten, davon ${imKreis.filter((o) => P.talente.includes(o.id)).length} gelernt.${an ? '' : ' Lerne die Fassung, dann kannst du ein Juwel einsetzen.'}</p>
      ${liste.length ? `<div class="meisterwahl">${liste.map((i) => `<button data-juwel="${i}" class="${drin === i ? 'sel' : ''}" ${an ? '' : 'disabled'}><b>${JUWELEN[i].ico} ${esc(JUWELEN[i].name)}${drin === i ? ' · steckt hier' : wo(i) ? ' · steckt woanders' : ''}</b><span class="hinweis">${esc(JUWELEN[i].text)}</span></button>`).join('')}</div>`
        : '<p class="hinweis">Du hast noch kein Juwel. Das erste bekommst du, sobald du eine Fassung lernst – weitere nach gehaltenen Nächten.</p>'}
      ${drin !== undefined && an ? '<button class="btn leise" id="juwelRaus">Juwel herausnehmen</button>' : ''}</div>`;
  }
  box.innerHTML = `<div class="tart">${art}</div><h3>${t.ico} ${esc(t.name)}</h3><p>${esc(t.text)}</p>${jetzt}${wegText}
    ${an ? '<p class="hinweis">✅ Gelernt</p>' : sperre ? (wegText && sperre.startsWith('Noch') ? '' : `<p class="hinweis">${esc(sperre)}</p>`) : '<button class="btn gold" id="lernBtn">Lernen (1 Punkt)</button><span class="hinweis"> oder Knoten nochmal antippen</span>'}${meister}${juwel}`;
  for (const mb of box.querySelectorAll('[data-meister]')) mb.onclick = () => { (P.meister ||= {})[gid] = +mb.dataset.meister; speichern(); talentRender(); };
  for (const jb of box.querySelectorAll('[data-juwel]')) jb.onclick = () => {
    const i = +jb.dataset.juwel;
    P.juwelIn ||= {};
    for (const f of Object.keys(P.juwelIn)) if (P.juwelIn[f] === i) delete P.juwelIn[f];   // aus der alten Fassung nehmen
    P.juwelIn[t.id] = i; speichern(); talentRender();
  };
  const jr = $('#juwelRaus');
  if (jr) jr.onclick = () => { delete P.juwelIn[t.id]; speichern(); talentRender(); };
  const b = $('#lernBtn');
  if (b) b.onclick = () => talentLernen(t.id);
}
// Lernbar = nicht die Mitte, noch nicht gelernt, nichts sperrt (Punkt frei, angrenzend …)
const talentLernbar = (id) => id !== 'mitte' && !!TALENTE[id] && !P.talente.includes(id) && !talentSperre(id);
// 🤖 Talent-Vorschlag (Nutzerwunsch 2026-11-15: niemanden mit dem Netz überfordern, ohne Stufenwahl am Start):
// Der empfohlene nächste Knoten leuchtet golden, „🤖 Für mich verteilen“ lernt alle freien Punkte nach dem Vorschlag.
// Ziele der Reihe nach (große Knoten), jeweils der nächste lernbare Schritt dorthin; sonst ein Knoten nah an der Mitte.
const VORSCHLAG_ZIELE = ['Pfeilhagel', 'Bunte Truppe', 'Steinregen', 'Glutkern', 'Große Kugeln', 'Baumeister', 'Heiß auf Kalt', 'Kriegsruf', 'Zündgas', 'Leitendes Eis', 'Tiefer Frost', 'Zielmarke', 'Meteorschauer', 'Mürbes Eis', 'Felssturz', 'Scharfschützen', 'Bollwerk'];
// Talente für eine Turmart nur empfehlen, wenn so ein Turm steht
const talentPasst = (t) => !TUERME[t.art] || Object.values(P.tuerme || {}).some((tw) => tw.art === t.art);
function talentVorschlag() {
  if (punkteFrei() <= 0) return null;
  for (const name of VORSCHLAG_ZIELE) {
    const z = Object.values(TALENTE).find((t) => t.typ === 'gross' && t.name === name);
    if (!z || P.talente.includes(z.id) || !talentPasst(z)) continue;
    const schritt = talentWeg(z.id).find((id) => talentLernbar(id));
    if (schritt) return schritt;
  }
  return Object.values(TALENTE).filter((t) => t.typ !== 'key' && talentLernbar(t.id)).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0]?.id || null;
}
function talenteVerteilen() {
  const gelernt = [];
  for (let id = talentVorschlag(); id && gelernt.length < 99; id = talentVorschlag()) { P.talente.push(id); gelernt.push(TALENTE[id]); }
  if (!gelernt.length) return;
  speichern();
  talentRender();
  toast(`🤖 ${gelernt.length} Punkt${gelernt.length === 1 ? '' : 'e'} verteilt: ${gelernt.map((t) => `${t.ico} ${t.name}`).join(', ')}`, 4500);
}
function talentLernen(id) {
  const t = TALENTE[id];
  P.talente.push(id);
  // 💎 die erste Fassung bringt gleich ein Juwel mit (und setzt es ein)
  let extra = '';
  if (t.typ === 'juwel' && !(P.juwelen || []).length) {
    const J = juwelGeben();
    if (J) { (P.juwelIn ||= {})[id] = JUWELEN.indexOf(J); extra = ` · 💎 Dein erstes Juwel: ${J.ico} ${J.name}!`; }
  }
  speichern();
  talentRender();
  toast(`✨ ${t.ico} ${t.name} gelernt!${extra}`);   // am Handy liegt die Info oft außer Sicht – kurze Bestätigung
}

// --- ⚜️ Spezialisierung ---
function pruefungListe() {
  const L = heldLevel().level;
  if (!burgPruefungen().length) return '<p class="hinweis">⚜️ Prüfungen gibt es ab der Burg 8 – wenn du Verzweigungen (if) kannst.</p>';
  return `<div class="pliste">${burgPruefungen().map((p) => {
    const st = P.pruefungen[p.id] ? '✅ bestanden' : p.bald ? `📘 kommt mit dem Kapitel „${p.bald}“` : L >= p.level ? '🔓 jetzt im ⚜️ Prüfungsturm (Karte)' : `🔒 ab Level ${p.level}`;
    return `<div class="zeile"><span>⚜️ ${esc(p.titel)}</span><span class="hinweis">${st}</span></div>`;
  }).join('')}</div>`;
}

function spezRender() {
  const sp = spezPunkte();
  const kopf = `<div class="tkopf"><h2>⚜️ Spezialisierung</h2><span>Prüfungen: ${Object.keys(P.pruefungen).length}/${burgPruefungen().length} · <b>${sp} Punkt${sp === 1 ? '' : 'e'} frei</b></span></div>`;
  // Noch keine Prüfung bestanden
  if (!P.spez && !Object.keys(P.pruefungen).length) {
    $('#talentBaum').innerHTML = `${kopf}<p>In den ⚜️ Prüfungen beweist du, wie gut du programmierst. Jede bestandene Prüfung bringt einen Spezialisierungspunkt.
      Nach der ersten wählst du deinen Weg: ${Object.values(SPEZ).map((s) => `${s.ico} ${s.name}`).join(', ')}.</p>`;
    $('#talentInfo').innerHTML = pruefungListe();
    return;
  }
  // Prüfung bestanden, aber noch kein Weg gewählt
  if (!P.spez) {
    $('#talentBaum').innerHTML = `${kopf}<p>Wähle deinen Weg. Er gilt, bis du alles zurücksetzt.</p><div class="spezwahl">${Object.entries(SPEZ).map(([id, s]) => `
      <button data-spez="${id}" class="${SPEZ_WARTE === id ? 'sel' : ''}" style="--farbe:${s.farbe}"><span class="sico">${s.ico}</span><b>${s.name}</b>
        <span class="hinweis">${s.text}</span><span class="sknoten">${Object.values(s.knoten).map((k) => `${k.ico} ${k.name}`).join(' · ')}</span>
        ${SPEZ_WARTE === id ? '<span class="p">Nochmal tippen zum Wählen!</span>' : ''}</button>`).join('')}</div>`;
    $('#talentInfo').innerHTML = '';
    for (const b of document.querySelectorAll('[data-spez]')) b.onclick = () => {
      if (SPEZ_WARTE !== b.dataset.spez) { SPEZ_WARTE = b.dataset.spez; spezRender(); return; }
      P.spez = b.dataset.spez; SPEZ_WARTE = null; SSEL = 'k'; speichern(); talentRender();
    };
    return;
  }
  // Kleiner Baum der gewählten Spezialisierung
  const s = SPEZ[P.spez], U = 60, an = (k) => P.spezTal.includes(`${P.spez}_${k}`);
  const kanten = SPEZ_KANTEN.map(([a, b]) => `<line x1="${SPEZ_POS[a][0] * U}" y1="${SPEZ_POS[a][1] * U}" x2="${SPEZ_POS[b][0] * U}" y2="${SPEZ_POS[b][1] * U}" class="tk ${an(a) && an(b) ? 'an' : ''}"/>`).join('');
  const knoten = Object.entries(s.knoten).map(([k, n]) => {
    const [x, y] = SPEZ_POS[k], geht = !an(k) && !spezSperre(k);
    return `<g class="tn spez ${an(k) ? 'an' : ''} ${geht ? 'geht' : ''} ${SSEL === k ? 'sel' : ''}" data-k="${k}" transform="translate(${x * U},${y * U})" style="--farbe:${s.farbe}">
      <circle r="${(k === 'k' ? 0.55 : 0.48) * U}"/><text style="font-size:${0.48 * U}px">${n.ico}</text></g>`;
  }).join('');
  $('#talentBaum').innerHTML = `${kopf}<svg viewBox="${-2.6 * U} ${-2 * U} ${5.2 * U} ${4.2 * U}" class="talentsvg spezsvg">
    <circle r="${2.3 * U}" cx="0" cy="${0.1 * U}" fill="none" stroke="${s.farbe}" stroke-opacity=".25" stroke-width="3"/>
    <text y="${-1.75 * U}" style="font-size:${0.32 * U}px;fill:${s.farbe};font-family:'Lilita One'">${s.ico} ${s.name}</text>${kanten}${knoten}</svg>`;
  for (const g of document.querySelectorAll('#talentBaum [data-k]')) g.onclick = () => { SSEL = g.dataset.k; spezRender(); };
  const n = s.knoten[SSEL], sperre = spezSperre(SSEL);
  $('#talentInfo').innerHTML = `<div class="tart">${s.ico} ${s.name}</div><h3>${n.ico} ${esc(n.name)}</h3><p>${esc(n.text)}</p>
    ${an(SSEL) ? '<p class="hinweis">✅ Gelernt</p>' : sperre ? `<p class="hinweis">${esc(sperre)}</p>` : '<button class="btn gold" id="spezLernBtn">Lernen (1 Spezialisierungspunkt)</button>'}
    <details><summary>⚜️ Prüfungen</summary>${pruefungListe()}</details>`;
  const b = $('#spezLernBtn');
  if (b) b.onclick = () => { P.spezTal.push(`${P.spez}_${SSEL}`); speichern(); talentRender(); };
}
