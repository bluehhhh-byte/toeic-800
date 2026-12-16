// Node 전용: src/data/content 폴더의 JSON을 읽어 validateContent/buildContent 입력 형태로 만든다.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const CONTENT_ROOT = path.resolve(HERE, '../data/content');

function readDir(sub) {
  const dir = path.join(CONTENT_ROOT, sub);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((file) => ({ file, data: JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8')) }));
}

export function readRawContent() {
  return {
    words: readDir('words'),
    part5: readDir('part5'),
    part6: readDir('part6'),
    part7: readDir('part7'),
    listening: readDir('listening'),
  };
}
