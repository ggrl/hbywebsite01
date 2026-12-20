import { ImageError } from '../../images.js';

export class CsrfError extends Error {}

const TOO_LARGE = 'Das Bild ist zu groß. Bitte ein Foto mit höchstens 15 MB wählen.';

// Reads a multipart form part by part. The CSRF token must be the first field, so
// nothing a forged request sends is read or processed. Each file is handed to onFile
// one at a time, which keeps memory use at one upload regardless of how many arrive.
export async function readMultipart(request, onFile) {
  const fields = {};
  const errors = [];
  let checked = false;
  for await (const part of request.parts()) {
    if (!checked) {
      if (part.type !== 'field' || part.fieldname !== '_csrf' || !request.server.auth.csrfValid(request.session, part.value)) {
        throw new CsrfError();
      }
      checked = true;
    } else if (part.type === 'field') {
      fields[part.fieldname] = part.value;
    } else if (!part.filename) {
      // An empty file input still arrives as a part without a name.
      await part.toBuffer();
    } else {
      try {
        await onFile(await part.toBuffer(), part.filename);
      } catch (err) {
        if (err.code === 'FST_REQ_FILE_TOO_LARGE') errors.push({ filename: part.filename, message: TOO_LARGE });
        else if (err instanceof ImageError) errors.push({ filename: part.filename, message: err.message });
        else throw err;
      }
    }
  }
  if (!checked) throw new CsrfError();
  return { fields, errors };
}

// spec: { fieldName: { max, required } }. Returns trimmed values and German messages.
export function validate(input, spec) {
  const values = {};
  const errors = {};
  for (const [name, rule] of Object.entries(spec)) {
    const value = String(input[name] ?? '').trim();
    values[name] = value;
    if (rule.required && !value) errors[name] = 'Bitte füllen Sie dieses Feld aus.';
    else if (value.length > rule.max) errors[name] = `Bitte kürzen Sie den Text auf höchstens ${rule.max} Zeichen (jetzt ${value.length}).`;
  }
  return { values, errors };
}

export function hasErrors(errors) {
  return Object.keys(errors).length > 0;
}
