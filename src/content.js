import { deleteImageFiles } from './images.js';

const ORDERED_TABLES = new Set(['team', 'gallery', 'price_categories']);

function withImage(row, column) {
  if (!row) return row;
  const { [column]: id, image_width: width, image_height: height, ...rest } = row;
  return { ...rest, image: id ? { id, width, height } : null };
}

// Editing a mock (seed) entry in the CMS makes it real content: updates clear the
// seed flag, so npm run seed:remove leaves it alone.
export function createContent(db, uploadsDir) {
  const imageJoin = (alias, column) =>
    `LEFT JOIN images i ON i.id = ${alias}.${column}`;
  const imageColumns = 'i.width AS image_width, i.height AS image_height';

  function saveImage(image) {
    db.prepare('INSERT INTO images (id, width, height) VALUES (?, ?, ?)').run(image.id, image.width, image.height);
  }

  function dropImage(image) {
    if (!image) return;
    db.prepare('DELETE FROM images WHERE id = ?').run(image.id);
    deleteImageFiles(uploadsDir, image);
  }

  function nextPosition(table) {
    return db.prepare(`SELECT COALESCE(MAX(position), 0) + 1 AS next FROM ${table}`).get().next;
  }

  // Swaps the item with its neighbour. Returns false if the item does not exist.
  function move(table, id, direction) {
    if (!ORDERED_TABLES.has(table)) throw new Error(`not an ordered table: ${table}`);
    const item = db.prepare(`SELECT id, position FROM ${table} WHERE id = ?`).get(id);
    if (!item) return false;
    const neighbour =
      direction === 'up'
        ? db.prepare(`SELECT id, position FROM ${table} WHERE position < ? ORDER BY position DESC LIMIT 1`).get(item.position)
        : db.prepare(`SELECT id, position FROM ${table} WHERE position > ? ORDER BY position ASC LIMIT 1`).get(item.position);
    if (neighbour) {
      const set = db.prepare(`UPDATE ${table} SET position = ? WHERE id = ?`);
      db.transaction(() => {
        set.run(neighbour.position, item.id);
        set.run(item.position, neighbour.id);
      })();
    }
    return true;
  }

  // News
  const newsSelect = `SELECT n.*, ${imageColumns} FROM news n ${imageJoin('n', 'image_id')}`;

  function listNews(limit = -1) {
    return db.prepare(`${newsSelect} ORDER BY n.date DESC, n.id DESC LIMIT ?`).all(limit).map((r) => withImage(r, 'image_id'));
  }

  function getNews(id) {
    return withImage(db.prepare(`${newsSelect} WHERE n.id = ?`).get(id), 'image_id');
  }

  function createNews({ title, body, date, image = null, seed = 0 }) {
    return db.transaction(() => {
      if (image) saveImage(image);
      return db.prepare('INSERT INTO news (title, body, date, image_id, seed) VALUES (?, ?, ?, ?, ?)').run(title, body, date, image?.id ?? null, seed)
        .lastInsertRowid;
    })();
  }

  // newImage replaces the old one; removeImage drops it without a replacement.
  function updateNews(id, { title, body, date }, { newImage = null, removeImage = false } = {}) {
    const old = getNews(id);
    const keep = !newImage && !removeImage;
    db.transaction(() => {
      if (newImage) saveImage(newImage);
      db.prepare('UPDATE news SET title = ?, body = ?, date = ?, image_id = ?, seed = 0 WHERE id = ?').run(
        title,
        body,
        date,
        keep ? (old.image?.id ?? null) : (newImage?.id ?? null),
        id,
      );
    })();
    if (!keep) dropImage(old.image);
  }

  function deleteNews(id) {
    const old = getNews(id);
    db.prepare('DELETE FROM news WHERE id = ?').run(id);
    dropImage(old?.image);
  }

  // Team
  const teamSelect = `SELECT t.*, ${imageColumns} FROM team t ${imageJoin('t', 'photo_id')}`;

  function listTeam() {
    return db.prepare(`${teamSelect} ORDER BY t.position`).all().map((r) => withImage(r, 'photo_id'));
  }

  function getTeamMember(id) {
    return withImage(db.prepare(`${teamSelect} WHERE t.id = ?`).get(id), 'photo_id');
  }

  function createTeamMember({ name, role, bio, photo, seed = 0 }) {
    return db.transaction(() => {
      saveImage(photo);
      return db
        .prepare('INSERT INTO team (name, role, bio, photo_id, position, seed) VALUES (?, ?, ?, ?, ?, ?)')
        .run(name, role, bio, photo.id, nextPosition('team'), seed).lastInsertRowid;
    })();
  }

  function updateTeamMember(id, { name, role, bio }, newPhoto = null) {
    const old = getTeamMember(id);
    db.transaction(() => {
      if (newPhoto) saveImage(newPhoto);
      db.prepare('UPDATE team SET name = ?, role = ?, bio = ?, photo_id = ?, seed = 0 WHERE id = ?').run(
        name,
        role,
        bio,
        newPhoto ? newPhoto.id : old.image.id,
        id,
      );
    })();
    if (newPhoto) dropImage(old.image);
  }

  function deleteTeamMember(id) {
    const old = getTeamMember(id);
    db.prepare('DELETE FROM team WHERE id = ?').run(id);
    dropImage(old?.image);
  }

  // Prices
  function listPriceCategories() {
    const categories = db.prepare('SELECT * FROM price_categories ORDER BY position').all();
    const prices = db.prepare('SELECT * FROM prices ORDER BY id').all();
    return categories.map((c) => ({ ...c, prices: prices.filter((p) => p.category_id === c.id) }));
  }

  function getCategory(id) {
    const category = db.prepare('SELECT * FROM price_categories WHERE id = ?').get(id);
    if (!category) return category;
    return { ...category, priceCount: db.prepare('SELECT COUNT(*) AS n FROM prices WHERE category_id = ?').get(id).n };
  }

  function createCategory({ name, seed = 0 }) {
    return db.prepare('INSERT INTO price_categories (name, position, seed) VALUES (?, ?, ?)').run(name, nextPosition('price_categories'), seed)
      .lastInsertRowid;
  }

  function updateCategory(id, { name }) {
    db.prepare('UPDATE price_categories SET name = ?, seed = 0 WHERE id = ?').run(name, id);
  }

  function deleteCategory(id) {
    db.prepare('DELETE FROM price_categories WHERE id = ?').run(id);
  }

  function getPrice(id) {
    return db.prepare('SELECT * FROM prices WHERE id = ?').get(id);
  }

  function createPrice({ categoryId, name, cents, fromPrice, note, seed = 0 }) {
    return db
      .prepare('INSERT INTO prices (category_id, name, cents, from_price, note, seed) VALUES (?, ?, ?, ?, ?, ?)')
      .run(categoryId, name, cents, fromPrice ? 1 : 0, note, seed).lastInsertRowid;
  }

  function updatePrice(id, { categoryId, name, cents, fromPrice, note }) {
    db.prepare('UPDATE prices SET category_id = ?, name = ?, cents = ?, from_price = ?, note = ?, seed = 0 WHERE id = ?').run(
      categoryId,
      name,
      cents,
      fromPrice ? 1 : 0,
      note,
      id,
    );
  }

  function deletePrice(id) {
    db.prepare('DELETE FROM prices WHERE id = ?').run(id);
  }

  // Gallery
  const gallerySelect = `SELECT g.*, ${imageColumns} FROM gallery g ${imageJoin('g', 'image_id')}`;

  function listGallery() {
    return db.prepare(`${gallerySelect} ORDER BY g.position`).all().map((r) => withImage(r, 'image_id'));
  }

  function getGalleryItem(id) {
    return withImage(db.prepare(`${gallerySelect} WHERE g.id = ?`).get(id), 'image_id');
  }

  function addGalleryImage(image, { alt = '', seed = 0 } = {}) {
    return db.transaction(() => {
      saveImage(image);
      return db.prepare('INSERT INTO gallery (image_id, alt, position, seed) VALUES (?, ?, ?, ?)').run(image.id, alt, nextPosition('gallery'), seed)
        .lastInsertRowid;
    })();
  }

  function updateGalleryAlt(id, alt) {
    db.prepare('UPDATE gallery SET alt = ?, seed = 0 WHERE id = ?').run(alt, id);
  }

  function deleteGalleryItem(id) {
    const old = getGalleryItem(id);
    db.prepare('DELETE FROM gallery WHERE id = ?').run(id);
    dropImage(old?.image);
  }

  return {
    move,
    dropImage,
    listNews,
    getNews,
    createNews,
    updateNews,
    deleteNews,
    listTeam,
    getTeamMember,
    createTeamMember,
    updateTeamMember,
    deleteTeamMember,
    listPriceCategories,
    getCategory,
    createCategory,
    updateCategory,
    deleteCategory,
    getPrice,
    createPrice,
    updatePrice,
    deletePrice,
    listGallery,
    getGalleryItem,
    addGalleryImage,
    updateGalleryAlt,
    deleteGalleryItem,
  };
}
