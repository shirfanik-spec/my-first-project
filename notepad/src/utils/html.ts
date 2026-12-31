/** Convert editor HTML into clean plain text for previews, search, and counts. */
export function htmlToPlainText(html: string): string {
  if (!html) return '';
  if (typeof DOMParser === 'undefined') {
    return html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');
  doc.querySelectorAll('[data-interim="true"]').forEach((el) => el.remove());
  doc.querySelectorAll('br').forEach((br) => br.replaceWith(' '));
  doc.querySelectorAll('p, div, h1, h2, li').forEach((block) => {
    block.append(' ');
  });
  return (doc.body.textContent || '').replace(/\u200B/g, '').replace(/\s+/g, ' ').trim();
}

export function stripInterimSpans(html: string): string {
  if (!html || !html.includes('data-interim')) return html;
  const div = document.createElement('div');
  div.innerHTML = html;
  div.querySelectorAll('[data-interim="true"]').forEach((el) => el.remove());
  return div.innerHTML;
}

export function getWordAndCharCounts(html: string): { words: number; chars: number } {
  const text = htmlToPlainText(html);
  if (!text) return { words: 0, chars: 0 };
  const words = text.split(/\s+/).filter(Boolean).length;
  return { words, chars: text.length };
}

export function isHtmlEffectivelyEmpty(html: string): boolean {
  return htmlToPlainText(html).length === 0 && !html.includes('todo-item');
}
