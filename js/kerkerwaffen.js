'use strict';
// --- ⚒️ Kerkerwaffen: die Beute der Kerkerbosse (Nutzerwunsch: „ein richtig krasses Upgrade für eine Turmart“) ------
// Für jeden der 3 Bosse einer Burg gibt es beim ersten Sieg eine Waffe. Sie gehört einer TURMART: alle Türme dieser Art
// tragen sie. Umrüsten geht jeden Morgen kostenlos im Kerker (keine Reue). Jeder weitere Sieg hebt die Schmiedestufe:
// +WAFFE_JE_STUFE Schaden für alle Türme mit Kerkerwaffe. Stand: P.kerker.waffen = [Turmart …], P.kerker.siege
const KERKERWAFFEN = {
  pfeil: { ico: '🐉', name: 'Drachenbogen', text: 'Nach jedem 3. Schuss fliegt zusätzlich ein Drachenpfeil: Er durchbohrt alle Monster in einer Linie mit dreifachem Schaden.' },
  katapult: { ico: '☄️', name: 'Sternenschleuder', text: 'Nach jedem 2. Wurf stürzt zusätzlich ein Meteor ab: fünffacher Schaden auf großer Fläche – trifft auch Flieger.' },
  kanone: { ico: '🌋', name: 'Vulkanrohr', text: 'Jede Kugel explodiert zweimal, beim zweiten Mal größer. Und besiegte Monster explodieren gleich mit – das kann eine Kette werden!' },
  eis: { ico: '👑', name: 'Winterkrone', text: 'Jeder 4. Schuss trifft alle Monster in Reichweite und friert sie 0,8 s ein.' },
  gift: { ico: '🐍', name: 'Hydrazahn', text: 'Vergiftet mit jedem Schuss drei Monster statt eins, und 3 Schichten mehr sind möglich.' },
  blitz: { ico: '🔱', name: 'Donnerzepter', text: 'Schleudert jedes Mal zwei Blitze statt einem, und jeder springt auf ein Monster mehr.' },
  wind: { ico: '🌀', name: 'Auge des Sturms', text: 'Jede 3. Böe trifft alle Monster in Reichweite mit fünffachem Schaden und hält sie 1 s fest.' },
};
const WAFFE_JE_STUFE = 0.05, WAFFE_STUFE_MAX = 10;

const waffenPlaetze = () => Object.values(P.kerker?.besiegt || {}).filter(Boolean).length;
const waffenListe = () => (P.kerker?.waffen || []).slice(0, waffenPlaetze());
const kerkerwaffe = (art) => (P.kerker?.waffen?.length && waffenListe().includes(art) ? KERKERWAFFEN[art] : null);
const waffeFrei = () => waffenPlaetze() > waffenListe().length;
const schmiedeStufe = () => Math.min(WAFFE_STUFE_MAX, Math.max(0, (P.kerker?.siege || 0) - waffenPlaetze()));
const schmiedeProzent = (s = schmiedeStufe()) => Math.round(s * WAFFE_JE_STUFE * 100);
// Werte eines Turms mit Waffe (data.js turmWerteAus)
function waffenWerte(s, art) {
  if (!kerkerwaffe(art)) return s;
  s.waffe = art;
  const m = 1 + schmiedeStufe() * WAFFE_JE_STUFE;
  s.dmg *= m;
  if (art === 'gift') { s.gift *= m; s.giftProz *= m; s.giftMax += 3; }
  if (art === 'blitz') s.kette += 1;
  return s;
}
const waffenZeile = (art) => { const w = kerkerwaffe(art); return w ? `<p class="waffenzeile">⚒️ <b>${w.ico} ${w.name}</b>: ${w.text}${schmiedeStufe() ? ` · +${schmiedeProzent()} % Schaden` : ''}</p>` : ''; };

// Zusatzschuss in der Nacht (nacht.js schiesse, nach dem normalen Schuss). da = Gegner in Reichweite, vorderster zuerst
function waffenSchuss(N, tw, s, da, art, q) {
  const n = tw.schuss, ziel = da[0];
  if (s.waffe === 'pfeil' && n % 3 === 0) {
    const l = Math.hypot(ziel.x - tw.x, ziel.y - tw.y) || 1, rx = (ziel.x - tw.x) / l, ry = (ziel.y - tw.y) / l, weit = s.reich + 1.5;
    for (const e of N.feinde) {
      const dx = e.x - tw.x, dy = e.y - tw.y, vor = dx * rx + dy * ry;
      if (e.hp > 0 && vor > 0 && vor <= weit && Math.abs(dx * ry - dy * rx) < 0.5) treffe(N, e, s.dmg * 3, art, q, true);
    }
    const ex = tw.x + rx * weit, ey = tw.y + ry * weit;
    N.fx.push({ typ: 'drachenpfeil', x1: tw.x, y1: tw.y - 0.4, x2: ex, y2: ey, t: 0.6 }, { typ: 'boom', x: ex, y: ey, r: 0.7, t: 0.7, warte: 0.35, farbe: '255, 130, 60' });
  } else if (s.waffe === 'katapult' && n % 2 === 0) {
    const r = Math.max(1.8, s.flaeche * 1.5);
    for (const e of nahe(N, ziel.x, ziel.y, r)) treffe(N, e, s.dmg * 5, art, q);
    N.fx.push({ typ: 'feuerball', x1: ziel.x + 1.6, y1: ziel.y - 5, x2: ziel.x, y2: ziel.y, r, t: 0.9, steil: true });
  } else if (s.waffe === 'eis' && n % 4 === 0) {
    for (const e of da) { treffe(N, e, s.dmg, art, q); bremse(e, s); betaeube(e, 0.8, true); e.eis = true; if (fliegt(e)) e.unten = Math.max(e.unten || 0, EIS_UNTEN); }
    N.fx.push({ typ: 'frostring', x: tw.x, y: tw.y, r: s.reich, t: 0.8 });
  } else if (s.waffe === 'gift') {
    for (const e of da.slice(1, 3)) {
      treffe(N, e, s.dmg, art, q);
      vergifte(e, s, q, (s.bossgift ? 2 : 1) + (N.T.gift_schicht || 0));
      N.fx.push({ typ: 'magie', x1: tw.x, y1: tw.y - 0.5, x2: e.x, y2: e.y, t: 0.3, farbe: '#8cff5a' });
    }
  } else if (s.waffe === 'wind' && n % 3 === 0) {
    for (const e of da) { treffe(N, e, s.dmg * 5, art, q); betaeube(e, 1); }
    N.fx.push({ typ: 'frostring', x: tw.x, y: tw.y, r: s.reich, t: 0.7, farbe: '200, 255, 220' });
  }
}
// 🌋 Vulkanrohr: Besiegte explodieren, die Explosion kann weitere besiegen (höchstens 12 je Schuss)
function vulkanKette(N, tote, s, q) {
  for (let i = 0; i < tote.length && i < 12; i++) {
    const t = tote[i];
    for (const e of nahe(N, t.x, t.y, 1.3)) { treffe(N, e, s.dmg, 'feuer', q); if (e.hp <= 0) tote.push(e); }
    N.fx.push({ typ: 'boom', x: t.x, y: t.y, r: 1.3, t: 0.65 + i * 0.05, warte: 0.25 + i * 0.05, farbe: '255, 110, 40' });
  }
}

// --- Schmiede: Waffen einer Turmart geben (Vorraum des Kerkers und Karte nach dem Sieg) ---
function schmiedeHtml() {
  const n = waffenPlaetze(), hat = waffenListe();
  if (!n) return `<div class="kkinfo kkschmiede"><h3>⚒️ Kerkerschmiede</h3><p>Besiege einen 👑 Boss, und der Schmied baut dir eine <b>Kerkerwaffe</b> für eine Turmart deiner Wahl. Jeder der 3 Bosse bringt eine. Zum Beispiel:</p>
    <p>${['pfeil', 'kanone'].map((a) => `${TUERME[a].ico} ${TUERME[a].name}: ${KERKERWAFFEN[a].ico} <b>${KERKERWAFFEN[a].name}</b> – ${KERKERWAFFEN[a].text}`).join('<br>')}</p></div>`;
  return `<div class="kkinfo kkschmiede"><h3>⚒️ Kerkerschmiede · ${hat.length} von ${n} ${n === 1 ? 'Waffe' : 'Waffen'} vergeben</h3>
    <p>${waffeFrei() ? '<b>Tippe an, welche Turmart eine Kerkerwaffe bekommt.</b> Alle Türme dieser Art tragen sie.' : `Umrüsten kostet nichts: ${n === 1 ? 'Tippe eine andere Turmart an.' : 'Tippe erst eine Waffe ab, dann eine andere an.'}`}</p>
    <div class="kkrelikte">${Object.entries(KERKERWAFFEN).filter(([a]) => turmOffen(a) || hat.includes(a)).map(([a, w]) => {
    const steht = Object.values(P.tuerme).filter((t) => t.art === a).length;
    return `<button class="kkrelikt ${hat.includes(a) ? 'sel' : ''}" data-waffe="${a}" aria-pressed="${hat.includes(a)}"><span class="kkico">${w.ico}</span><b>${hat.includes(a) ? '✅ ' : ''}${w.name}</b><span>${TUERME[a].ico} ${TUERME[a].name}${steht ? ` · ${steht}× gebaut` : ''}</span><small>${w.text}</small></button>`;
  }).join('')}</div>
    <p class="hinweis">🔨 Schmiedestufe ${schmiedeStufe()} von ${WAFFE_STUFE_MAX}${schmiedeStufe() ? `: Türme mit Kerkerwaffe machen +${schmiedeProzent()} % Schaden` : ''}. ${schmiedeStufe() < WAFFE_STUFE_MAX ? `Jeder weitere Sieg über einen besiegten Boss: noch +${schmiedeProzent(1)} %.` : 'Mehr geht nicht!'}</p></div>`;
}
function schmiedeKnoepfe(danach) {
  for (const b of document.querySelectorAll('[data-waffe]')) b.onclick = () => {
    const a = b.dataset.waffe, hat = waffenListe(), K = kerkerStand();
    if (hat.includes(a)) K.waffen = hat.filter((x) => x !== a);
    else if (waffeFrei()) K.waffen = [...hat, a];
    else if (waffenPlaetze() === 1) K.waffen = [a];
    else { toast('⚒️ Alle Waffen sind vergeben. Tippe erst eine ab.'); return; }
    if (K.waffen.includes(a)) toast(`⚒️ ${KERKERWAFFEN[a].ico} ${KERKERWAFFEN[a].name} für ${TUERME[a].ico} ${TUERME[a].name}!`);
    speichern();
    danach();
  };
}
function schmiedeKarte(knoepfe) {
  const zeig = (oben = 0) => {
    karte(schmiedeHtml(), knoepfe);
    $('#overlay .sheet').classList.add('breit');
    $('#overlay .sheet').scrollTop = oben;
    schmiedeKnoepfe(() => zeig($('#overlay .sheet').scrollTop));
  };
  zeig();
}
