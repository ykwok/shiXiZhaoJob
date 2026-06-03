import type { BoardJob } from '../src/web/types';
import { StatusBadge } from './StatusBadge';

function verifiedText(iso: string | null): string {
  if (!iso) return '';
  const diffMin = Math.max(0, Math.round((Date.now() - Date.parse(iso)) / 60000));
  if (diffMin < 60) return `${diffMin} 分钟前核验`;
  const h = Math.round(diffMin / 60);
  if (h < 24) return `${h} 小时前核验`;
  return `${Math.round(h / 24)} 天前核验`;
}

export function JobCard({ job }: { job: BoardJob }) {
  const dim = job.status === '已招满' || job.status === '已下架';
  return (
    <article className={dim ? 'card dim' : 'card'}>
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
      {job.lastVerifiedAt && <p className="verify">{verifiedText(job.lastVerifiedAt)}</p>}
      <a className="apply" href={job.applyUrl} target="_blank" rel="noreferrer">去官网投递 →</a>
    </article>
  );
}
