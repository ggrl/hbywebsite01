import { readFileSync } from 'node:fs';
import { mapsUrl, salon } from '../salon.js';

const favicon = readFileSync(new URL('../../public/favicon.svg', import.meta.url));
// The newest post is shown large, the next three in a row below it.
const NEWS_ON_PAGE = 4;
const DAYS = { Mo: 'Monday', Tu: 'Tuesday', We: 'Wednesday', Th: 'Thursday', Fr: 'Friday', Sa: 'Saturday', Su: 'Sunday' };

const TITLE = 'Haarstyle by Yasemin | Friseursalon in Köln';

// "09:00" -> "9:00"
const time = (t) => t.replace(/^0/, '');

function structuredData(siteUrl, ogImage) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'HairSalon',
    name: salon.name,
    description: salon.description,
    url: `${siteUrl}/`,
    image: `${siteUrl}${ogImage}`,
    logo: `${siteUrl}/assets/img/apple-touch-icon.png`,
    telephone: salon.phoneE164,
    priceRange: '€€',
    address: {
      '@type': 'PostalAddress',
      streetAddress: salon.street,
      postalCode: salon.postalCode,
      addressLocality: salon.city,
      addressCountry: 'DE',
    },
    hasMap: mapsUrl(),
    openingHoursSpecification: salon.hours
      .filter((h) => !h.closed)
      .map((h) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: h.days.map((d) => DAYS[d]), opens: h.opens, closes: h.closes })),
    sameAs: [salon.facebook, salon.instagram],
  };
  // JSON inside <script> must not be able to close the tag.
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export async function publicRoutes(app) {
  const { content, config } = app;

  const hours = salon.hours.map((h) => ({ label: h.label, text: h.closed ? 'geschlossen' : `${time(h.opens)} bis ${time(h.closes)} Uhr` }));

  function pageData() {
    const news = content.listNews(NEWS_ON_PAGE);
    const team = content.listTeam();
    const categories = content.listPriceCategories().filter((c) => c.prices.length > 0);
    const gallery = content.listGallery();
    // Sections without content are left out, so an empty CMS never shows empty headings.
    const sections = [
      ['aktuelles', 'Aktuelles', news.length],
      ['team', 'Team', team.length],
      ['preise', 'Preise', categories.length],
      ['galerie', 'Galerie', gallery.length],
      ['kontakt', 'Kontakt', 1],
    ]
      .filter(([, , count]) => count > 0)
      .map(([id, label]) => ({ id, label }));
    return { news, team, categories, gallery, sections, hours, year: new Date().getFullYear() };
  }

  app.get('/', async (request, reply) => {
    reply.header('cache-control', 'no-cache');
    return reply.view('public/index', {
      ...pageData(),
      navBase: '',
      pageTitle: TITLE,
      description: `${salon.description} Termine telefonisch unter ${salon.phoneDisplay}.`,
      canonical: `${config.siteUrl}/`,
      jsonLd: structuredData(config.siteUrl, app.asset('img/og-image.jpg')),
    });
  });

  for (const [path, template, heading] of [
    ['/impressum', 'public/impressum', 'Impressum'],
    ['/datenschutz', 'public/datenschutz', 'Datenschutzerklärung'],
  ]) {
    app.get(path, async (request, reply) => {
      reply.header('cache-control', 'no-cache');
      return reply.view(template, {
        ...pageData(),
        navBase: '/',
        heading,
        pageTitle: `${heading} | Haarstyle by Yasemin`,
        description: `${heading} von Haarstyle by Yasemin, Friseursalon in Köln.`,
        canonical: `${config.siteUrl}${path}`,
      });
    });
  }

  app.get('/favicon.svg', async (request, reply) =>
    reply.type('image/svg+xml').header('cache-control', 'public, max-age=86400').send(favicon),
  );

  app.get('/robots.txt', async (request, reply) =>
    reply.type('text/plain; charset=utf-8').send(`User-agent: *\nDisallow: /admin\n\nSitemap: ${config.siteUrl}/sitemap.xml\n`),
  );

  app.get('/sitemap.xml', async (request, reply) => {
    const urls = ['/', '/impressum', '/datenschutz'].map((p) => `  <url><loc>${config.siteUrl}${p}</loc></url>`).join('\n');
    return reply
      .type('application/xml; charset=utf-8')
      .send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
  });
}
