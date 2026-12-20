// Enhancements only: every link and section works without this file.

const header = document.querySelector('[data-header]');
if (header) {
  const update = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
  update();
  window.addEventListener('scroll', update, { passive: true });
}

// The mobile menu is a <details> element: close it after a link is chosen or on Esc.
const menu = document.querySelector('[data-mobile-menu]');
if (menu) {
  menu.addEventListener('click', (event) => {
    if (event.target.closest('a')) menu.open = false;
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menu.open) {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  });
  menu.addEventListener('toggle', () => {
    menu.querySelector('.menu-label').textContent = menu.open ? 'Schließen' : 'Menü';
  });
}

// Reveal elements as they scroll into view. Only elements that start below the
// fold are hidden, so nothing visible on load flickers.
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if ('IntersectionObserver' in window && !reduceMotion) {
  const pending = [...document.querySelectorAll('.reveal')].filter((el) => el.getBoundingClientRect().top > window.innerHeight);
  const observer = new IntersectionObserver(
    (entries) => {
      let delay = 0;
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.style.transitionDelay = `${delay}ms`;
        entry.target.classList.remove('reveal-pending');
        observer.unobserve(entry.target);
        delay += 90;
      }
    },
    { rootMargin: '0px 0px -8% 0px' },
  );
  for (const el of pending) {
    el.classList.add('reveal-pending');
    observer.observe(el);
  }
}

// Gallery lightbox on a native <dialog>: focus handling and Esc come with it.
const dialog = document.querySelector('[data-lightbox-dialog]');
const items = [...document.querySelectorAll('[data-lightbox]')];
if (dialog && items.length > 0 && typeof dialog.showModal === 'function') {
  const image = document.createElement('img');
  image.className = 'lightbox-image';
  dialog.querySelector('.lightbox-figure').prepend(image);
  const caption = dialog.querySelector('.lightbox-caption');
  let index = 0;

  const show = (next) => {
    index = (next + items.length) % items.length;
    const item = items[index];
    image.removeAttribute('src');
    image.srcset = item.dataset.srcset;
    image.sizes = '(min-width: 48rem) calc(100vw - 12rem), 100vw';
    image.src = item.href;
    image.width = Number(item.dataset.width);
    image.height = Number(item.dataset.height);
    image.alt = item.dataset.alt;
    const position = `Foto ${index + 1} von ${items.length}`;
    caption.textContent = item.dataset.alt ? `${item.dataset.alt} · ${position}` : position;
  };

  items.forEach((item, i) => {
    item.addEventListener('click', (event) => {
      event.preventDefault();
      show(i);
      dialog.showModal();
    });
  });

  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.querySelector('[data-prev]').addEventListener('click', () => show(index - 1));
  dialog.querySelector('[data-next]').addEventListener('click', () => show(index + 1));
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') show(index - 1);
    if (event.key === 'ArrowRight') show(index + 1);
  });
  // A click on the dark area around the photo closes the view.
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog || event.target.classList.contains('lightbox-figure')) dialog.close();
  });

  let startX = null;
  dialog.addEventListener('pointerdown', (event) => {
    startX = event.clientX;
  });
  dialog.addEventListener('pointerup', (event) => {
    if (startX === null) return;
    const distance = event.clientX - startX;
    startX = null;
    if (Math.abs(distance) > 50) show(distance > 0 ? index - 1 : index + 1);
  });
}
