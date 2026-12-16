// 콘텐츠 JSON 스키마와 수량을 검사한다. 실패하면 종료 코드 1.
import { readRawContent } from '../src/lib/readContentFiles.mjs';
import { validateContent } from '../src/lib/content.js';

const { errors, counts } = validateContent(readRawContent());
console.log('콘텐츠 수량:', JSON.stringify(counts));
if (errors.length) {
  console.error(`검증 실패 ${errors.length}건`);
  for (const e of errors.slice(0, 200)) console.error(' -', e);
  process.exit(1);
}
console.log('검증 통과');
