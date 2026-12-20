// Salon details that are not editable in the CMS. Replace the placeholders with the
// real data. The phone number is from the block the Bundesnetzagentur reserves for
// fiction ("Drama Numbers", Köln 0221 4710 000 bis 999); the street is made up.
export const salon = {
  name: 'Haarstyle by Yasemin',
  description:
    'Friseursalon in Köln für Damen, Herren und Kinder: Schnitte, Farbe, Strähnen und Pflege mit persönlicher Beratung.',
  street: 'Lindenblütengasse 7',
  postalCode: '50667',
  city: 'Köln',
  phoneDisplay: '0221 4710 312',
  phoneE164: '+492214710312',
  email: 'kontakt@haarstyle-by-yasemin.example',
  // Opening hours for the page and for schema.org (day codes Mo..Su, 24h times).
  hours: [
    { label: 'Montag', days: ['Mo'], closed: true },
    { label: 'Dienstag bis Freitag', days: ['Tu', 'We', 'Th', 'Fr'], opens: '09:00', closes: '18:30' },
    { label: 'Samstag', days: ['Sa'], opens: '08:30', closes: '14:00' },
    { label: 'Sonntag', days: ['Su'], closed: true },
  ],
  facebook: 'https://www.facebook.com/',
  instagram: 'https://www.instagram.com/',
};

export function mapsUrl(s = salon) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${s.street}, ${s.postalCode} ${s.city}`)}`;
}
