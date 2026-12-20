// Values are single-quoted: an argon2 hash contains "$", which must not be read as
// a variable reference.
export function setEnvValues(text, values) {
  const lines = text ? text.replace(/\n$/, '').split('\n') : [];
  const pending = new Map(Object.entries(values));
  const updated = lines.map((line) => {
    const key = /^([A-Z0-9_]+)=/.exec(line)?.[1];
    if (!key || !pending.has(key)) return line;
    const value = pending.get(key);
    pending.delete(key);
    return `${key}='${value}'`;
  });
  for (const [key, value] of pending) updated.push(`${key}='${value}'`);
  return `${updated.join('\n')}\n`;
}
