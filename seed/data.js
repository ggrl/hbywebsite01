// Fictional mock content for evaluating the design. Load with `npm run seed`,
// remove with `npm run seed:remove`. Photos: see CREDITS.md.

export const news = [
  {
    date: '2026-12-01',
    title: 'Gutscheine für die Feiertage',
    body: 'Verschenken Sie eine kleine Auszeit: Unsere Gutscheine gibt es ab sofort über jeden Betrag direkt im Salon. Auf Wunsch verpacken wir sie festlich.\n\nBesonders beliebt ist die Kombination aus Pflegebehandlung mit Kopfmassage und Föhnfrisur.',
  },
  {
    date: '2026-11-14',
    title: 'Willkommen im Team, Grace!',
    image: 'aktuelles-2.jpg',
    body: 'Seit November verstärkt Grace Owusu unser Team. Sie ist Friseurmeisterin und kennt sich besonders gut mit Locken und krausem Haar aus.\n\nVereinbaren Sie gern einen Beratungstermin, Grace freut sich auf Sie.',
  },
  {
    date: '2026-10-20',
    title: 'Frisch renoviert: unser neuer Waschbereich',
    image: 'aktuelles-3.jpg',
    body: 'Nach zwei Wochen Umbau ist es geschafft. Unsere neuen Waschplätze haben bequeme Liegesessel mit Massagefunktion, damit Sie sich bei uns noch besser entspannen können.\n\nDanke für Ihre Geduld während der Bauarbeiten!',
  },
  {
    date: '2026-09-05',
    title: 'Balayage-Wochen im Herbst',
    image: 'aktuelles-1.jpg',
    body: 'Vom 15. September bis zum 15. Oktober erhalten Sie zu jeder Balayage ein Glossing und eine Intensivpflege ohne Aufpreis.\n\nSo bleibt Ihre Farbe auch in der dunklen Jahreszeit leuchtend.',
  },
];

export const team = [
  {
    name: 'Yasemin Aydın',
    role: 'Inhaberin und Friseurmeisterin',
    photo: 'team-1.jpg',
    bio: 'Yasemin hat den Salon 2014 gegründet. Sie liebt präzise Schnitte und natürliche Farbverläufe und nimmt sich für jede Beratung Zeit.',
  },
  {
    name: 'Lena Hoffmann',
    role: 'Friseurin und Coloristin',
    photo: 'team-2.jpg',
    bio: 'Lena ist unsere Expertin für Blondtöne, Balayage und Glossings. Ihr Ziel: Farbe, die auch nach Wochen noch schön aussieht.',
  },
  {
    name: 'Grace Owusu',
    role: 'Friseurmeisterin',
    photo: 'team-3.jpg',
    bio: 'Grace kennt sich mit Locken und krausem Haar bestens aus und zeigt Ihnen gern, wie Sie Ihre Haarstruktur zu Hause richtig pflegen.',
  },
  {
    name: 'Gisela Brandt',
    role: 'Friseurin',
    photo: 'team-4.jpg',
    bio: 'Seit über 30 Jahren im Beruf und unsere Spezialistin für Hochsteckfrisuren. Bei Gisela sitzen Brautfrisuren und Festtagslooks.',
  },
  {
    name: 'Jonas Wagner',
    role: 'Friseur für Herren und Bart',
    photo: 'team-5.jpg',
    bio: 'Jonas sorgt für klare Konturen bei Herrenschnitten und pflegt Bärte klassisch mit Rasiermesser und heißem Tuch.',
  },
];

// Prices in cents. from: "ab" in front of the price.
export const prices = [
  {
    category: 'Damen',
    items: [
      { name: 'Waschen, Schneiden, Föhnen', cents: 5200, from: true, note: 'je nach Haarlänge' },
      { name: 'Waschen und Föhnen', cents: 3200, from: true },
      { name: 'Pony nachschneiden', cents: 1200 },
      { name: 'Hochsteckfrisur', cents: 6500, from: true, note: 'Brautfrisur mit Probetermin auf Anfrage' },
    ],
  },
  {
    category: 'Herren',
    items: [
      { name: 'Waschen, Schneiden, Styling', cents: 3200 },
      { name: 'Maschinenhaarschnitt', cents: 1900 },
      { name: 'Bartpflege mit Rasiermesser', cents: 1800, note: 'inklusive heißem Tuch' },
      { name: 'Schnitt und Bart', cents: 4500 },
    ],
  },
  {
    category: 'Kinder',
    items: [
      { name: 'Kinderschnitt bis 6 Jahre', cents: 1500 },
      { name: 'Kinderschnitt bis 12 Jahre', cents: 2200 },
      { name: 'Jugendliche bis 16 Jahre', cents: 2900 },
    ],
  },
  {
    category: 'Farbe & Pflege',
    items: [
      { name: 'Ansatzfarbe', cents: 4800, from: true },
      { name: 'Komplettfarbe', cents: 6200, from: true },
      { name: 'Balayage oder Strähnen', cents: 11000, from: true, note: 'inklusive Glossing und Pflege' },
      { name: 'Glossing', cents: 2900 },
      { name: 'Intensivpflege', cents: 1800, note: 'mit entspannender Kopfmassage' },
    ],
  },
];

export const gallery = [
  { file: 'galerie-02.jpg', alt: 'Blonde Balayage mit sanften Wellen' },
  { file: 'galerie-03.jpg', alt: 'Kurzer Pixie Cut in Schwarz' },
  { file: 'galerie-04.jpg', alt: 'Lange Locken mit natürlichem Volumen' },
  { file: 'galerie-06.jpg', alt: 'Herrenschnitt mit weichem Übergang' },
  { file: 'galerie-01.jpg', alt: 'Schulterlanger Schnitt mit weichen Wellen' },
  { file: 'galerie-05.jpg', alt: 'Halboffene Brautfrisur mit Wellen und Haarschmuck' },
  { file: 'galerie-09.jpg', alt: 'Lange geflochtene Zöpfe' },
  { file: 'galerie-08.jpg', alt: 'Blonde Strähnen mit lockeren Wellen' },
  { file: 'galerie-07.jpg', alt: 'Lockerer Dutt für den Alltag' },
  { file: 'galerie-11.jpg', alt: 'Voluminöse blonde Locken' },
  { file: 'galerie-10.jpg', alt: 'Langes Blond mit viel Glanz' },
];
