import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { fold, matches, parseIntent } from '../search.ts';

describe('fold / matches', () => {
  it('ignores case and Vietnamese diacritics', () => {
    assert.equal(fold('Cắt Tóc Đẹp'), 'cat toc dep');
    assert.equal(matches('Cắt tóc', fold('cat toc')), true);
    assert.equal(matches('Giặt ga', fold('cat toc')), false);
  });
});

describe('parseIntent', () => {
  it('parses page logging commands', () => {
    assert.deepEqual(parseIntent('+20'), { kind: 'pages', pages: 20 });
    assert.deepEqual(parseIntent('15 trang'), { kind: 'pages', pages: 15 });
  });

  it('does not treat a bare number as pages', () => {
    assert.equal(parseIntent('20').kind, 'text');
  });

  it('parses "xong ..." commands', () => {
    assert.deepEqual(parseIntent('xong Cắt tóc'), { kind: 'done', term: 'cat toc' });
    assert.deepEqual(parseIntent('xong'), { kind: 'done', term: '' });
  });

  it('detects ISBN-10 and ISBN-13', () => {
    assert.deepEqual(parseIntent('978-604-2-12345-6'.replace(/-/g, '').slice(0, 13)), {
      kind: 'isbn',
      isbn: '9786042123456',
    });
    assert.equal(parseIntent('0306406152').kind, 'isbn');
  });

  it('falls back to text search', () => {
    assert.deepEqual(parseIntent('Atomic'), { kind: 'text', term: 'atomic' });
  });
});
