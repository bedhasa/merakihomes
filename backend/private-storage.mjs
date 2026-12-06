import { randomUUID } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const KEY_PATTERN = /^[0-9a-f-]{36}\.(jpg|png|webp|pdf)$/;
const EXT_PATTERN = /^\.(jpg|png|webp|pdf)$/;

export function createPrivateStorage({ dir }) {
  mkdirSync(dir, { recursive: true });
  const pathFor = (storageKey) => (KEY_PATTERN.test(String(storageKey)) ? join(dir, storageKey) : null);
  const exists = (storageKey) => {
    const path = pathFor(storageKey);
    return Boolean(path && existsSync(path) && statSync(path).isFile());
  };
  return {
    save(buffer, ext) {
      if (!EXT_PATTERN.test(String(ext))) throw new Error('Unsupported private file type');
      const storageKey = `${randomUUID()}${ext}`;
      writeFileSync(join(dir, storageKey), buffer, { flag: 'wx' });
      return storageKey;
    },
    open(storageKey) {
      return exists(storageKey) ? createReadStream(pathFor(storageKey)) : null;
    },
    exists,
  };
}
