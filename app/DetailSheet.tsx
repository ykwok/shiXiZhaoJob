'use client';
import type { BoardJob } from '../src/web/types';
import { verifiedText } from '../src/web/board-data';
import { StatusBadge } from './StatusBadge';
import { Icon } from './Icon';

// DetailSheet — bottom sheet for one job. Mirrors the brief: status+verify,
// match info, JD blurb, honesty note, and the primary 去官网投递 deep-link
// (opens official site in a new tab) + 开启提醒 secondary.
export function DetailSheet({
  job,
  show,
  onClose,
  onSubscribe,
  onApply,
}: {
  job: BoardJob | null;
  show: boolean;
  onClose: () => void;
  onSubscribe: () => void;
  onApply: (job: BoardJob) => void;
}) {
  const dim = job ? job.status === '已招满' || job.status === '已下架' : false;
  return (
    <>
      <div className={'scrim' + (show ? ' show' : '')} onClick={onClose}></div>
      <div className={'sheet' + (show ? ' show' : '')} role="dialog" aria-label="岗位详情">
        <div className="sheet-grip"></div>
        {job && (
          <>
            <div className="sheet-head">
              <div>
                <div className="detail-title">{job.title}</div>
                <div className="detail-company">{job.company}</div>
              </div>
              <button className="sheet-close" onClick={onClose} aria-label="关闭"><Icon name="x" size={17} /></button>
            </div>
            <div className="sheet-body">
              <div style={{ margin: '12px 0 4px' }}><StatusBadge status={job.status} /></div>
              <div className="kv">
                <Icon name="clock" size={17} className="ic" />
                <span className="label">核验时间</span>
                <span className="value">{verifiedText(job.lastVerifiedAt) || '—'}</span>
              </div>
              <div className="kv">
                <Icon name="map-pin" size={17} className="ic" />
                <span className="label">城市</span>
                <span className="value">{job.base.join(' · ')}</span>
              </div>
              <div className="kv">
                <Icon name="layout-grid" size={17} className="ic" />
                <span className="label">实习类型</span>
                <span className="value">{job.internType}实习 · {job.duration}</span>
              </div>
              <div className="kv">
                <Icon name="sliders" size={17} className="ic" />
                <span className="label">到岗</span>
                <span className="value">{job.days}</span>
              </div>
              <div className="jd-label">岗位描述</div>
              <p className="jd">{job.jd}</p>
              <div className="honest-note">
                {dim
                  ? '该岗位已确认失效，仅作记录保留。我们不会假装它还开着。'
                  : '链接直达企业官方投递页，我们不做站内代投。最近核验时间已标注。'}
              </div>
            </div>
            <div className="sheet-foot">
              {dim
                ? <button className="btn primary muted block" disabled>已招满 · 暂不可投</button>
                : <button className="btn primary block" onClick={() => onApply(job)}>
                    去官网投递 <Icon name="external-link" size={15} />
                  </button>}
              <button className="btn secondary block" onClick={onSubscribe}>
                <Icon name="bell" size={15} /> 这类岗位有新的就通知我
              </button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
