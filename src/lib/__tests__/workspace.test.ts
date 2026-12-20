import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  isWorkspaceId, normalizeWorkspaceTags, NOTE_TEMPLATES, workspaceImagePath, workspaceImagePaths,
  workspaceImageSource, workspaceSnippet,
} from '../workspace.ts';

const user = '10000000-0000-4000-8000-000000000001';
const note = '20000000-0000-4000-8000-000000000001';
const otherNote = '20000000-0000-4000-8000-000000000002';
const scope = `${user}/${note}`;
const file = '30000000-0000-4000-8000-000000000001.png';
const path = `${scope}/${file}`;

test('reduces duplicate tags without losing the first display label', () => {
  assert.deepEqual(normalizeWorkspaceTags(' #Dự án, Du an, , công việc, #CÔNG VIỆC, kỹ năng'), ['Dự án', 'công việc', 'kỹ năng']);
  assert.equal(normalizeWorkspaceTags('x'.repeat(60))[0].length, 32);
});

test('only accepts workspace images that belong to the current note', () => {
  assert.ok(isWorkspaceId(note));
  assert.equal(isWorkspaceId('../note'), false);
  assert.equal(workspaceImagePath(`workspace-image:${path}`, scope), path);
  assert.equal(workspaceImagePath(`workspace-image:${user}/${otherNote}/${file}`, scope), null);
  assert.equal(workspaceImagePath(`workspace-image:${scope}/../${file}`, scope), null);
  assert.deepEqual(workspaceImagePaths(`![](workspace-image:${path}) ![](workspace-image:${path}) ![](workspace-image:${user}/${otherNote}/${file})`, scope), [path]);
});

test('preview image sources allow scoped storage paths and HTTPS URLs', () => {
  assert.equal(workspaceImageSource(`workspace-image:${path}`, scope), `workspace-image:${path}`);
  assert.equal(workspaceImageSource('https://example.test/image.png', scope), 'https://example.test/image.png');
  for (const value of ['javascript:void(0)', 'http://example.test/image.png', 'data:image/png,a', 'https://name:pw@example.test/image.png', 'https://']) {
    assert.equal(workspaceImageSource(value, scope), '');
  }
  assert.equal(workspaceSnippet('## Báo cáo\n![Ảnh](https://example.test/image.png)\nKết quả'), 'Báo cáo Kết quả');
});

test('the work report template renders as a table and checklist with raw HTML disabled', () => {
  const report = NOTE_TEMPLATES.find(({ kind }) => kind === 'WORK_LOG');
  assert.ok(report);
  const html = renderToStaticMarkup(createElement(Markdown, {
    remarkPlugins: [remarkGfm], skipHtml: true,
  }, report.body + '\n```js\nconst example = 1;\n```\n\n<div>nội dung HTML</div>'));
  assert.match(html, /<table>/);
  assert.match(html, /type="checkbox"/);
  assert.match(html, /class="language-js"/);
  assert.doesNotMatch(html, /nội dung HTML/);
});
