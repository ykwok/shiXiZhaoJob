import type { BoardJob } from '../src/web/types';
import { verifiedText } from '../src/web/board-data';
import { StatusBadge } from './StatusBadge';
import { Icon } from './Icon';

// JobCard — the atom of the product. Three scannable elements:
// ① status + verify time  ② type/city tags  ③ (tap → detail, deep-link out)
export function JobCard({ job, onOpen }: { job: BoardJob; onOpen: (job: BoardJob) => void }) {
  const dim = job.status === '已招满' || job.status === '已下架';
  const fresh =
    job.status === '开放' &&
    !!job.postedAt &&
    Date.now() - Date.parse(job.postedAt) < 1000 * 60 * 60 * 24;
  return (
    <article className={dim ? 'card dim' : 'card'} onClick={() => onOpen(job)}>
      <div className="top">
        <div>
          <p className="title">{job.title}</p>
          <p className="company">{job.company}</p>
        </div>
        <StatusBadge status={job.status} />
      </div>
      <div className="tags">
        <span className="tag">{job.internType}实习</span>
        {job.base.map((c) => <span key={c} className="tag city">{c}</span>)}
      </div>
      {job.lastVerifiedAt && (
        <p className="verify">
          <Icon name="clock" size={13} stroke={2} />
          {fresh
            ? <span className="fresh">{verifiedText(job.lastVerifiedAt)} · 刚开放</span>
            : verifiedText(job.lastVerifiedAt)}
        </p>
      )}
    </article>
  );
}
