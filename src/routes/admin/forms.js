import { ImageError } from '../../images.js';

export class CsrfError extends Error {}

const TOO_LARGE = 'Das Bild ist zu groß. Bitte ein Foto mit höchstens 15 MB wählen.';
const TOO_MANY = 'Es wurden nur die ersten 20 Fotos übernommen. Bitte laden Sie die übrigen noch einmal hoch.';

// Reads the rest of a multipart form after the preHandler has checked its CSRF
// token. Each file is handed to onFile one at a time, which keeps memory use at one
// upload regardless of how many arrive.
export async function readMultipart(request, onFile) {
  const fields = {};
  const errors = [];
  try {
    for await (const part of request.formParts) {
      if (part.type === 'field') {
        fields[part.fieldname] = part.value;
        continue;
      }
      const buffer = await part.toBuffer();
      // An empty file input still arrives as a part, without a file name.
      if (!part.filename) continue;
      if (part.file.truncated) {
        errors.push({ filename: part.filename, message: TOO_LARGE });
        continue;
      }
      try {
        await onFile(buffer, part.filename);
      } catch (err) {
        if (!(err instanceof ImageError)) throw err;
        errors.push({ filename: part.filename, message: err.message });
      }
    }
  } catch (err) {
    if (err.code !== 'FST_FILES_LIMIT') throw err;
    errors.push({ message: TOO_MANY });
  }
  return { fields, errors };
}

// spec: { fieldName: { max, required } }. Returns trimmed values and German messages.
export function validate(input, spec) {
  const values = {};
  const errors = {};
  for (const [name, rule] of Object.entries(spec)) {
    // Browsers count a line break as one character for maxlength but send two (CRLF).
    const value = String(input[name] ?? '').replace(/\r\n?/g, '\n').trim();
    values[name] = value;
    if (rule.required && !value) errors[name] = 'Bitte füllen Sie dieses Feld aus.';
    else if (value.length > rule.max) errors[name] = `Bitte kürzen Sie den Text auf höchstens ${rule.max} Zeichen (jetzt ${value.length}).`;
  }
  return { values, errors };
}

export function hasErrors(errors) {
  return Object.keys(errors).length > 0;
}

// Fixed texts for ?ok=...: the query only picks a message, it never supplies one.
const NOTICES = {
  gespeichert: 'Gespeichert. Die Änderung ist jetzt auf der Website sichtbar.',
  geloescht: 'Gelöscht. Der Eintrag ist nicht mehr auf der Website zu sehen.',
  hochgeladen: 'Fotos hochgeladen. Sie sind jetzt in der Galerie auf der Website.',
  kategorie: 'Kategorie angelegt. Sie erscheint auf der Website, sobald sie mindestens einen Preis enthält.',
};

export function notice(request) {
  const key = request.query?.ok;
  return typeof key === 'string' && Object.hasOwn(NOTICES, key) ? NOTICES[key] : null;
}

export function parseId(value) {
  return /^[1-9]\d{0,9}$/.test(String(value)) ? Number(value) : null;
}

export function notFound(reply, back) {
  return reply.view(
    'admin/message',
    { title: 'Eintrag nicht gefunden', message: 'Diesen Eintrag gibt es nicht mehr. Vielleicht wurde er schon gelöscht.', link: back },
    404,
  );
}

// Reads a form with at most one image. The image is only kept as a buffer here; the
// caller processes it after the text fields are valid, so a rejected form leaves no files.
export async function readSingleImageForm(request) {
  let upload = null;
  const { fields, errors } = await readMultipart(request, async (buffer) => {
    upload = buffer;
  });
  return { fields, upload, uploadError: errors[0]?.message ?? null };
}
