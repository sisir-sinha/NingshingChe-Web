/** A deliberately small Markdown renderer for the policy pages: headings, bold,
    links, lists and paragraphs. Anything else is escaped, not interpreted. */
const escape = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const inline = (text: string): string =>
  escape(text)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\[([^\]]+)\]\(((?:https?:|mailto:|\/)[^)\s]+)\)/g, '<a href="$2" rel="noopener noreferrer">$1</a>');

export function renderMarkdown(source: string): string {
  let out = '';
  let paragraph: string[] = [];
  let list: { tag: string; items: string[] } | null = null;

  const flush = (): void => {
    if (paragraph.length) out += `<p>${paragraph.map(inline).join('<br>')}</p>\n`;
    if (list) out += `<${list.tag}>${list.items.map((item) => `<li>${inline(item)}</li>`).join('')}</${list.tag}>\n`;
    paragraph = [];
    list = null;
  };

  for (const raw of source.split('\n')) {
    const line = raw.trim();
    const heading = /^(#{2,3}) (.+)$/.exec(line);
    const bullet = /^(-|\d+\.) (.+)$/.exec(line);
    if (!line) flush();
    else if (heading) {
      flush();
      out += `<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>\n`;
    } else if (bullet) {
      const tag = bullet[1] === '-' ? 'ul' : 'ol';
      if (paragraph.length || (list && list.tag !== tag)) flush();
      list ??= { tag, items: [] };
      list.items.push(bullet[2]);
    } else {
      if (list) flush();
      paragraph.push(line);
    }
  }
  flush();
  return out;
}
