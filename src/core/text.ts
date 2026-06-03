export function normalizeCity(raw: string): string {
  const head = raw.trim().split(/[·\-—／/]/)[0] ?? '';
  return head.trim().replace(/市$/, '');
}

export function normalizeTitle(raw: string): string {
  return raw
    .replace(/[（(].*?[)）]/g, '')      // 去括号内容
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, (c) => // 全角转半角
      String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}
