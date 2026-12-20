import { readFile } from 'node:fs/promises';
import { processImage } from './images.js';
import * as data from '../seed/data.js';

const imageDir = new URL('../seed/images/', import.meta.url);

// Mock rows carry seed = 1. Removing them goes through the same content functions
// as the CMS, so their image files are deleted too.
export function removeSeed({ db, content }) {
  for (const { id } of db.prepare('SELECT id FROM news WHERE seed = 1').all()) content.deleteNews(id);
  for (const { id } of db.prepare('SELECT id FROM team WHERE seed = 1').all()) content.deleteTeamMember(id);
  for (const { id } of db.prepare('SELECT id FROM gallery WHERE seed = 1').all()) content.deleteGalleryItem(id);
  db.prepare('DELETE FROM prices WHERE seed = 1').run();
  // A mock category that meanwhile holds real prices stays.
  db.prepare('DELETE FROM price_categories WHERE seed = 1 AND NOT EXISTS (SELECT 1 FROM prices WHERE category_id = price_categories.id)').run();
}

export async function loadSeed(app) {
  const { content, paths } = app;
  removeSeed(app);
  const image = async (file) => processImage(await readFile(new URL(file, imageDir)), paths.uploads);

  for (const n of data.news) {
    content.createNews({ title: n.title, body: n.body, date: n.date, image: n.image ? await image(n.image) : null, seed: 1 });
  }
  for (const m of data.team) {
    content.createTeamMember({ name: m.name, role: m.role, bio: m.bio, photo: await image(m.photo), seed: 1 });
  }
  for (const group of data.prices) {
    // A mock category kept by seed:remove (it holds real prices) is reused, not duplicated.
    const kept = app.db.prepare('SELECT id FROM price_categories WHERE name = ? ORDER BY position LIMIT 1').get(group.category);
    const categoryId = kept?.id ?? content.createCategory({ name: group.category, seed: 1 });
    for (const p of group.items) {
      content.createPrice({ categoryId, name: p.name, cents: p.cents, fromPrice: Boolean(p.from), note: p.note ?? '', seed: 1 });
    }
  }
  for (const g of data.gallery) {
    content.addGalleryImage(await image(g.file), { alt: g.alt, seed: 1 });
  }
}
