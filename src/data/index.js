// 브라우저에서 콘텐츠 JSON을 한 번에 읽어 앱이 쓰는 형태로 만든다.
// 검증은 scripts/validate-content.mjs와 테스트가 맡는다.
import { buildContent } from '../lib/content.js';

const files = import.meta.glob('./content/**/*.json', { eager: true, import: 'default' });

function collect(folder) {
  return Object.entries(files)
    .filter(([path]) => path.startsWith(`./content/${folder}/`))
    .map(([path, data]) => ({ file: path.split('/').pop(), data }))
    .sort((a, b) => a.file.localeCompare(b.file));
}

const raw = {
  words: collect('words'),
  part5: collect('part5'),
  part6: collect('part6'),
  part7: collect('part7'),
  listening: collect('listening'),
};

export const CONTENT = buildContent(raw);
export const WORDS = CONTENT.words;
export const ITEMS = CONTENT.items;
export const GROUPS = CONTENT.groups;
export const ITEM_BY_ID = CONTENT.itemById;
export const GROUP_BY_ID = Object.fromEntries(GROUPS.map((g) => [g.id, g]));
