/** Lowercases and strips Vietnamese diacritics so "cat toc" matches "Cắt tóc". */
export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .trim();
}

export function matches(haystack: string | null | undefined, foldedQuery: string): boolean {
  if (!foldedQuery) return true;
  if (!haystack) return false;
  return fold(haystack).includes(foldedQuery);
}

export type QueryIntent =
  | { kind: 'pages'; pages: number }
  | { kind: 'done'; term: string }
  | { kind: 'isbn'; isbn: string }
  | { kind: 'text'; term: string };

/**
 * Interprets what was typed into the command palette:
 *  "+20" or "20 trang" -> log pages, "xong cat toc" -> complete a task,
 *  a 10/13-digit number -> ISBN lookup, anything else -> plain search.
 */
export function parseIntent(raw: string): QueryIntent {
  const text = raw.trim();

  const pagesMatch = text.match(/^\+?\s*(\d{1,4})\s*(trang|tr|p)?$/i);
  if (pagesMatch && (text.startsWith('+') || pagesMatch[2])) {
    const pages = parseInt(pagesMatch[1], 10);
    if (pages > 0) return { kind: 'pages', pages };
  }

  const doneMatch = text.match(/^(xong|done)\b\s*(.*)$/i);
  if (doneMatch) return { kind: 'done', term: fold(doneMatch[2]) };

  const digits = text.replace(/[-\s]/g, '');
  if (/^\d{10}$|^\d{13}$/.test(digits)) return { kind: 'isbn', isbn: digits };

  return { kind: 'text', term: fold(text) };
}
