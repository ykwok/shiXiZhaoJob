import type { BoardStatus } from '../src/web/types';

const MAP: Record<BoardStatus, { cls: string; text: string }> = {
  '开放': { cls: 'badge open', text: '开放中' },
  '待核验': { cls: 'badge review', text: '待核验' },
  '已招满': { cls: 'badge closed', text: '已招满' },
  '已下架': { cls: 'badge closed', text: '已下架' },
};

export function StatusBadge({ status }: { status: BoardStatus }) {
  const m = MAP[status];
  return <span className={m.cls}>{m.text}</span>;
}
