'use strict';
// --- 🎓 Neues sauber einführen (Nutzerwunsch 2026-12-27): erklären → vorhersagen → verändern → selbst schreiben ---------
// Wird nach allen Aufgabendateien geladen und ergänzt deren Lernkarten (h.merke):
//   NEU_MERKE   – Lernkarten für Aufgaben, in denen etwas Neues vorkam, das bisher nur im Tipp stand
//   NEU_BEFEHLE – kleine Befehle, die eine Aufgabe zum ersten Mal braucht: [Schreibweise, was sie macht]
//   PROBE       – 🔮 eine Vorhersagefrage auf der Lernkarte (PRIMM), wo ein Kapitel direkt mit Schreiben beginnt:
//                 { code?, frage, optionen: [richtige zuerst], erkl } – kostet nichts, zählt nicht, hilft nur beim Verstehen
// Vorhersagefragen dürfen auch direkt im merke der Aufgabe stehen (merke.probe).
// Alle Lernkarten stehen danach im 📓 Heft unter „Neu gelernt“ (heftNeues in heft.js).

const NEU_MERKE = {
  // Burg 8
  i8: { titel: 'Ist hier ein Loch?', text: 'is_hole() ist wahr, wenn der Bauer auf einem Loch steht. Damit kann er mit if erst nachsehen und dann place() benutzen – genau wie bei can_harvest() und harvest().', code: 'if is_hole():\n    place()' },
  // Burg 9
  d11: { titel: 'Nach einem Muster suchen: LIKE', text: "LIKE vergleicht einen Text mit einem Muster. Das Zeichen % ist ein Platzhalter: Dort darf alles stehen, auch gar nichts. 'G%' heißt also: fängt mit G an.", code: "SELECT name\nFROM monster\nWHERE name LIKE '%er'   -- hört mit er auf" },
  // Burg 10
  xf4: { titel: '✂️ Teile eines Textes', text: 'text[0:2] schneidet ein Stück heraus: von Platz 0 bis vor Platz 2 – das Ende gehört nicht dazu. text[2] ist ein einzelnes Zeichen. isdigit() ist wahr, wenn ein Text nur aus Ziffern besteht.', code: 'zeit = "18:30"\nprint(zeit[0:2])            # 18\nprint(zeit[2])              # :\nprint(zeit[3:5].isdigit())  # True' },
  // Leistungskurs
  sk5: { titel: '💪 SSE und Ellbogen', text: 'Die SSE ist die Summe der quadrierten Abstände aller Punkte zu ihrem Zentrum: je kleiner, desto enger liegen die Gruppen. Mit mehr Gruppen sinkt sie immer. Man sucht das k, ab dem sie kaum noch sinkt – dort knickt die Kurve wie ein Ellbogen.' },
  da2v: { titel: '🥞 Stapel und 🚶 Schlange', text: 'Stapel (Stack), LIFO: push legt oben drauf, pop nimmt das Oberste weg. Schlange (Queue), FIFO: enqueue stellt hinten an, dequeue nimmt den Vordersten heraus.', code: 'stapel: push A, push B, pop      → B\nschlange: enqueue A, enqueue B, dequeue → A' },
  de1: { titel: '👑 Das N-Damen-Problem', text: 'In jeder Zeile steht eine Figur, spalten[z] merkt sich ihre Spalte. Zwei Figuren bedrohen sich in derselben Spalte oder auf einer Diagonalen. Auf einer Diagonalen ist der Abstand der Spalten so groß wie der Abstand der Zeilen: abs(s1 − s2) == abs(z1 − z2).', code: 'spalten = [1, 3]\n# Zeile 0: Spalte 1 · Zeile 1: Spalte 3' },
  mf1: { titel: '🔢 Welcher Block?', text: 'Ein 4×4-Sudoku besteht aus vier 2×2-Blöcken. Die linke obere Ecke des Blocks findet man mit ganzzahliger Division: zeile // 2 * 2 rundet auf die nächste gerade Zahl ab.', code: '3 // 2 * 2   # 2: Zeile 3 gehört zum Block ab Zeile 2\n1 // 2 * 2   # 0' },
  ea4: { titel: '⬅️ LEFT JOIN', text: 'INNER JOIN lässt Zeilen ohne Partner weg. LEFT JOIN behält alle Zeilen der linken Tabelle (die nach FROM). Fehlt der Partner rechts, steht dort NULL.', code: 'SELECT ware.name, verkauf.menge\nFROM ware\nLEFT JOIN verkauf ON verkauf.ware_id = ware.id' },
  ed5: { titel: '🧹 Doppelte weglassen: DISTINCT', text: 'SELECT DISTINCT zeigt jede Ergebniszeile nur einmal. So wird aus einer langen Liste mit Wiederholungen die Tabelle eines einzelnen Themas.', code: 'SELECT DISTINCT dorf_id\nFROM haendler' },
  ff2: { titel: '🧂 Salt', text: 'Ein Salt ist ein zufälliger Text, der vor dem Hashen an das Passwort gehängt wird. So haben zwei gleiche Passwörter verschiedene Hashes. Der Salt ist nicht geheim und steht mit in der Datei.', code: 'eintrag = "x7:1234"          # salt:hash\nprint(eintrag.split(":"))    # ["x7", "1234"]\nprint(eintrag.split(":")[0]) # x7' },
  gf2: { titel: '🔍 Der Scanner', text: 'Der Scanner ist der erste Schritt eines Compilers: Er liest den Text Zeichen für Zeichen und fasst Zeichen zu Tokens zusammen. Dabei liest er so lange weiter, wie das nächste Zeichen noch zum selben Token gehört.', code: 'preis2=30  →  ["preis2", "=", "30"]' },
};

const NEU_BEFEHLE = {
  xe4: [['sum(liste)', 'Summe aller Werte'], ['abs(x)', 'Abstand zu 0, ohne Vorzeichen']],
  km2: [['a[:mitte]', 'alles vor Platz mitte'], ['a[mitte:]', 'alles ab Platz mitte']],
  ma5: [['sorted(e)', 'neue, sortierte Liste']],
  oa3v: [['a.treffer(4)', 'ruft die Methode treffer für das Objekt a auf']],
  oe1: [['self.ist_leer()', 'eine eigene Methode des Objekts aufrufen']],
  ee4: [['text.strip()', 'Text ohne Leerzeichen am Rand']],
  ee5: [["key=lambda z: int(z['Zeit'])", 'sagt sort, wonach es vergleichen soll']],
  ee6v: [['reich.items()', 'liefert immer Schlüssel und Wert zusammen']],
  fa2: [['text.lower()', 'alles klein']],
  fb1: [['text.upper()', 'alles groß'], ['zaehler.get(z, 0)', 'Wert zu z – oder 0, wenn es z noch nicht gibt']],
  gf2: [['z.isdigit()', 'ist z eine Ziffer?'], ['z.isalpha()', 'ist z ein Buchstabe?']],
  id2: [['ip.split(".")', 'zerlegt den Text an den Punkten in eine Liste'], ['".".join(liste)', 'klebt die Texte mit Punkten zusammen'], ['liste.insert(0, x)', 'fügt x ganz vorn ein']],
};

const PROBE = {
  // Burg 8 bis 10
  d1: { code: 'SELECT name\nFROM monster', frage: 'Was zeigt diese Abfrage?', optionen: ['Nur die Spalte name, aber von allen Monstern', 'Nur das erste Monster', 'Die ganze Tabelle', 'Nur Monster, die „name“ heißen'], erkl: 'SELECT wählt Spalten aus, keine Zeilen. Alle Zeilen bleiben da.' },
  d28: { code: "INSERT INTO bauern\nVALUES (12, 'Lotte', 'Mühlbach', 41)", frage: 'Die Spalten heißen id, name, dorf, jahre. Was bedeutet die 41?', optionen: ['Lotte ist 41 Jahre alt', 'Lotte hat die Nummer 41', 'Es werden 41 Zeilen eingefügt', 'Lotte wohnt im Haus 41'], erkl: 'Die Werte stehen in derselben Reihenfolge wie die Spalten. Der vierte Wert gehört also zu jahre.' },
  d21: { code: 'SELECT art, COUNT(*)\nFROM monster\nGROUP BY art', frage: 'In der Tabelle stehen 3 Ratten und 2 Geister. Wie viele Zeilen hat das Ergebnis?', optionen: ['2', '5', '1', '3'], erkl: 'Jede Art wird zu einer Gruppe, und jede Gruppe ergibt eine Zeile: ratte 3 und geist 2.' },
  xc1: { code: 'def gruss():\n    print("Hallo")\n\nprint("Start")\ngruss()\ngruss()', frage: 'Was erscheint?', optionen: ['Start, Hallo, Hallo', 'Hallo, Start, Hallo, Hallo', 'Hallo, Start', 'Nur Start'], erkl: 'def legt das Unterprogramm nur an. Es läuft erst beim Aufruf – hier zweimal, nach Start.' },
  // Burg 21
  ko1: { code: 'x = 5\ny = 8\nx = y\ny = x', frage: 'Hier fehlt temp. Was steht am Ende in x und y?', optionen: ['x = 8 und y = 8', 'x = 8 und y = 5', 'x = 5 und y = 8', 'x = 5 und y = 5'], erkl: 'x = y überschreibt die 5, sie ist verloren. Deshalb legt man sie vorher in temp ab.' },
  kb1: { frage: 'Ein Durchlauf Bubblesort über [5, 1, 4, 2]: Wie sieht die Liste danach aus?', optionen: ['[1, 4, 2, 5]', '[1, 2, 4, 5]', '[1, 5, 4, 2]', '[2, 1, 4, 5]'], erkl: 'Die 5 wird dreimal weitergetauscht und steht dann hinten. Der Rest ist noch nicht sortiert.' },
  ks1: { frage: 'Selectionsort beginnt mit [8, 3, 6, 2]. Welche Liste gibt es nach dem ersten Tausch?', optionen: ['[2, 3, 6, 8]', '[3, 8, 6, 2]', '[2, 8, 3, 6]', '[3, 6, 2, 8]'], erkl: 'Der kleinste Wert ist die 2 auf Platz 3. Sie tauscht mit Platz 0.' },
  kr1: { code: 'def f(n):\n    if n == 0:\n        return 0\n    return 2 + f(n - 1)', frage: 'Was liefert f(3)?', optionen: ['6', '2', '5', '0'], erkl: 'f(3) = 2 + f(2) = 2 + 2 + f(1) = 2 + 2 + 2 + f(0) = 6.' },
  km1: { frage: 'merge führt [2, 7] und [3, 5] zusammen. Welcher Wert wird als zweiter angehängt?', optionen: ['3', '7', '5', '2'], erkl: 'Zuerst die 2. Dann stehen vorn 7 und 3 – die 3 ist kleiner.' },
  kq1: { frage: 'Pivot ist das letzte Element. Welche Teile entstehen aus [6, 2, 9, 4]?', optionen: ['kleiner [2], gleich [4], groesser [6, 9]', 'kleiner [2, 4], gleich [6], groesser [9]', 'kleiner [6, 2], gleich [9], groesser [4]', 'kleiner [2], gleich [6], groesser [9, 4]'], erkl: 'Das Pivot ist 4. Nur die 2 ist kleiner, 6 und 9 sind größer.' },
  // Burg 22
  sn1: { frage: 'Wie weit liegen (0, 0) und (6, 8) auseinander?', optionen: ['10', '14', '100', '7'], erkl: '√(6² + 8²) = √100 = 10.' },
  sk1: { frage: 'Zentren: Nummer 0 bei (1, 1), Nummer 1 bei (9, 9). Zu welchem gehört der Punkt (3, 2)?', optionen: ['Zu Nummer 0', 'Zu Nummer 1', 'Zu beiden', 'Zu keinem'], erkl: 'Jeder Punkt gehört zu genau einem Zentrum: dem nächsten.' },
  sp1: { frage: 'w1 = 1, w2 = 1, Schwelle 0,5. Was gibt das Neuron bei der Eingabe (0, 1) aus?', optionen: ['1', '0', '0,5', '2'], erkl: 'Summe = 1 · 0 + 1 · 1 = 1, das ist mindestens 0,5: Es feuert. So verhält sich ein ODER.' },
  md1: { frage: 'Text: „der drache und der ritter und der drache“. Welches Wort kommt nach „der“ am häufigsten?', optionen: ['drache', 'ritter', 'und', 'der'], erkl: 'Nach „der“ kommt 2-mal drache und 1-mal ritter.' },
  // Burg 23
  ob1: { code: 'kammer = Schatzkammer(50)\nprint(kammer.__gold)', frage: '__gold ist privat. Was passiert?', optionen: ['Ein Fehler: Von außen kommt man nicht heran', 'Es erscheint 50', 'Es erscheint 0', 'Das Gold wird gelöscht'], erkl: 'Von außen geht es nur über eine Methode, z. B. kammer.get_gold().' },
  oc1: { code: 'burg = Burg("Falkenstein")\nburg.bauen(Turm("Nord", 3))\nburg.bauen(Turm("Süd", 5))', frage: 'Wie viele Turm-Objekte kennt die Burg jetzt?', optionen: ['2', '1', '8', '0'], erkl: 'Jeder Aufruf von bauen hängt ein Turm-Objekt an die Liste self.tuerme an.' },
  od1: { frage: 'Troll erbt von Monster. Welche Attribute hat ein Troll-Objekt aus dem Beispiel?', optionen: ['name, leben und keule', 'nur keule', 'nur name und leben', 'gar keine'], erkl: 'super().__init__ legt name und leben an, danach kommt keule dazu.' },
  oe1: { code: 's.push("A")\ns.push("B")\ns.pop()\ns.push("C")', frage: 'Welches Element liegt jetzt oben?', optionen: ['C', 'A', 'B', 'keins'], erkl: 'pop nimmt B weg, dann kommt C oben auf A.' },
  // Burg 24
  de1: { frage: 'Eine Figur steht in Zeile 0, Spalte 1. Welcher Platz in Zeile 2 wird von ihr bedroht?', optionen: ['Spalte 3', 'Spalte 2', 'Spalte 0', 'keiner'], erkl: 'Zwei Zeilen weiter liegen die Diagonalen zwei Spalten daneben: 1 + 2 = 3. Auch Spalte 1 selbst ist bedroht.' },
  mf1: { frage: 'Mit welcher Zeile beginnt der Block von Zeile 3?', optionen: ['2', '3', '1', '0'], erkl: '3 // 2 = 1 und 1 * 2 = 2.' },
  // Burg 25
  ea1: { code: 'SELECT name, einwohner\nFROM dorf\nWHERE einwohner < 300\nORDER BY einwohner DESC', frage: 'Welches Dorf steht oben?', optionen: ['Das größte unter den Dörfern mit weniger als 300 Einwohnern', 'Das kleinste Dorf', 'Das größte Dorf überhaupt', 'Das erste im Alphabet'], erkl: 'Erst filtert WHERE, dann sortiert ORDER BY … DESC vom größten zum kleinsten Wert.' },
  eb1: { code: 'SELECT name FROM ware\nWHERE preis > (SELECT AVG(preis) FROM ware)', frage: 'Was zeigt diese Abfrage?', optionen: ['Alle Waren, die teurer sind als der Durchschnitt', 'Den Durchschnittspreis', 'Nur die teuerste Ware', 'Alle Waren mit ihrem Preis'], erkl: 'Zuerst liefert die innere Abfrage den Durchschnitt, dann vergleicht die äußere jede Ware damit.' },
  ec1: { code: 'DELETE FROM ware', frage: 'Hier fehlt WHERE. Was passiert?', optionen: ['Alle Zeilen von ware werden gelöscht', 'Nur die erste Zeile wird gelöscht', 'Die Datenbank fragt nach', 'Nichts'], erkl: 'Ohne WHERE trifft DELETE jede Zeile. Die leere Tabelle bleibt stehen.' },
  ee1: { code: "zeile = {'Name': 'Anna', 'Zeit': '42'}\nprint(zeile['Zeit'] + zeile['Zeit'])", frage: 'Was wird ausgegeben?', optionen: ['4242', '84', 'Ein Fehler', '42'], erkl: 'Aus der CSV-Datei kommen Texte. + hängt Texte aneinander; zum Rechnen braucht man int(…).' },
  // Burg 26
  fb1: { frage: 'In einem mit Caesar verschlüsselten deutschen Text kommt H am häufigsten vor. Welcher Abstand ist wahrscheinlich?', optionen: ['3', '7', '8', '5'], erkl: 'Der häufigste Buchstabe ist im Deutschen meist E. Von E nach H sind es 3 Schritte.' },
  fc1: { frage: 'Der Schlüssel ist „ab“, der Klartext „mm“. Wie heißt der Geheimtext?', optionen: ['mn', 'mm', 'nn', 'no'], erkl: 'a verschiebt um 0, b um 1. Aus demselben Buchstaben werden zwei verschiedene.' },
  fd1: { frage: 'Was ergibt 0101 XOR 0011?', optionen: ['0110', '0111', '0001', '1000'], erkl: 'XOR liefert 1, wo die Bits verschieden sind.' },
  ff1: { frage: 'Bei mini_hash zählt jedes Zeichen mal seine Position. Warum nicht einfach alle Codes addieren?', optionen: ['Sonst hätten „ab“ und „ba“ denselben Hash', 'Sonst wäre der Hash zu lang', 'Sonst könnte man ihn umkehren', 'Sonst wäre er immer 0'], erkl: 'Ohne die Position ist die Reihenfolge egal – und schon gibt es Kollisionen.' },
  // Burg 27 bis 29
  ua1: { frage: 'In der Grammatik steht S → 0S. Was wird daraus im Automaten?', optionen: ['Ein Übergang von S mit 0 zurück zu S', 'Ein Endzustand S', 'Ein Übergang von 0 nach S', 'Ein neuer Zustand 0S'], erkl: 'Aus A → aB wird A –a→ B. Hier sind A und B beide S, also eine Schleife.' },
  hb1: { frage: 'A hat den ASCII-Code 65. Wie lauten die 8 Bits?', optionen: ['01000001', '01000101', '10000010', '00100001'], erkl: '65 = 64 + 1.' },
  hc1: { frage: 'A = 1 und B = 0. Welche Verknüpfung ergibt 1?', optionen: ['A ∨ B', 'A ∧ B', '¬A', 'A → B'], erkl: 'Beim ODER reicht eine 1. A → B ist gerade in diesem Fall falsch.' },
  hd1: { frage: 'A = 1 und B = 1 gehen in ein XOR-Gatter, danach kommt ein NICHT. Was kommt heraus?', optionen: ['1', '0'], erkl: 'XOR ergibt 0, weil beide gleich sind. NICHT macht daraus 1.' },
  ud1: { frage: '2:1-MUX: S = 0, A = 1, B = 0. Was steht am Ausgang?', optionen: ['1', '0'], erkl: 'Y = (¬S ∧ A) ∨ (S ∧ B) = (1 ∧ 1) ∨ (0 ∧ 0) = 1. Bei S = 0 kommt A durch.' },
  id1: { frage: 'Wie viele Geräte passen in ein /30-Netz?', optionen: ['2', '4', '30', '6'], erkl: '32 − 30 = 2 Hostbits, also 2² = 4 Adressen. Netz- und Broadcast-Adresse gehen ab.' },
  ie1: { frage: 'Die Tabelle enthält 10.0.0.0/8 und 10.1.0.0/16. Welchen Eintrag nimmt der Router für das Ziel 10.1.9.9?', optionen: ['10.1.0.0/16', '10.0.0.0/8', 'beide abwechselnd', 'die Default-Route'], erkl: 'Beide Einträge passen. Dann gewinnt der längste Präfix, also /16.' },
  if2: { frage: 'Ein Segment beginnt mit Seq = 100 und enthält 50 Byte. Welche Ack-Nummer kommt zurück?', optionen: ['150', '149', '101', '50'], erkl: 'Angekommen sind die Bytes 100 bis 149. Die Ack-Nummer nennt das nächste erwartete Byte.' },
  jb1: { frage: 'A(1) = A(2) = 1 und A(n) = 1 + A(n − 1) + A(n − 2). Wie groß ist A(3)?', optionen: ['3', '2', '4', '1'], erkl: 'A(3) = 1 + A(2) + A(1) = 1 + 1 + 1 = 3.' },
};

for (const h of HOEFE) {
  if (NEU_MERKE[h.id] && !h.merke) h.merke = { ...NEU_MERKE[h.id] };
  if (NEU_BEFEHLE[h.id]) h.merke = { titel: '🧰 Neu in diesem Auftrag', text: 'Das brauchst du hier zum ersten Mal:', ...h.merke, befehle: NEU_BEFEHLE[h.id] };
  if (PROBE[h.id] && h.merke) h.merke = { ...h.merke, probe: PROBE[h.id] };
}
