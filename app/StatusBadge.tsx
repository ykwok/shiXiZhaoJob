import type { BoardStatus } from '../src/web/types';

// StatusBadge — 4 honest states. Open gets a subtle live pulse dot.
const MAP: Record<BoardStatus, { cls: string; text: string; pulse: boolean }> = {
  '开放': { cls: 'badge open', text: '开放中', pulse: true },
  '待核验': { cls: 'badge review', text: '待核验', pulse: false },
  '已招满': { cls: 'badge closed', text: '已招满', pulse: false },
  '已下架': { cls: 'badge closed', text: '已下架', pulse: false },
};

export function StatusBadge({ status }: { status: BoardStatus }) {
  const m = MAP[status] ?? MAP['待核验'];
  return (
    <span className={m.cls}>
      {m.pulse && <span className="pulse" />}
      {m.text}
    </span>
  );
}
