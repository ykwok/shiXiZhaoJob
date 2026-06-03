'use client';
import { useState } from 'react';
import { Icon } from './Icon';

export interface Profile {
  cities: string[];
  types: string[];
  dir: string;
}

// SubscribeSheet — 即时提醒/订阅 is a first-class feature. Pick a channel,
// confirm the conditions (from the user's 画像), turn it on.
export function SubscribeSheet({
  show,
  onClose,
  onConfirm,
  profile,
}: {
  show: boolean;
  onClose: () => void;
  onConfirm: (channel: string) => void;
  profile: Profile;
}) {
  const [channel, setChannel] = useState('wechat');
  const channels = [
    { id: 'wechat', icon: 'message-circle', t: '微信服务号', s: '新岗一开放，服务号第一时间推给你' },
    { id: 'email', icon: 'mail', t: '邮件提醒', s: '每日汇总匹配新岗，发到邮箱' },
    { id: 'inapp', icon: 'bell', t: '站内提醒', s: '打开 App 时在顶部看到新岗' },
  ];
  return (
    <>
      <div className={'scrim' + (show ? ' show' : '')} onClick={onClose}></div>
      <div className={'sheet' + (show ? ' show' : '')} role="dialog" aria-label="开启新岗提醒">
        <div className="sheet-grip"></div>
        <div className="sheet-head">
          <div>
            <div className="detail-title">开启新岗提醒</div>
            <div className="detail-company">符合你条件的新岗，一开放就通知你</div>
          </div>
          <button className="sheet-close" onClick={onClose} aria-label="关闭"><Icon name="x" size={17} /></button>
        </div>
        <div className="sheet-body">
          <div className="jd-label" style={{ marginTop: 12 }}>提醒渠道</div>
          <div style={{ marginTop: 9 }}>
            {channels.map((c) => (
              <div key={c.id} className={'opt' + (channel === c.id ? ' on' : '')} onClick={() => setChannel(c.id)}>
                <div className="ic"><Icon name={c.icon} size={18} /></div>
                <div><div className="t">{c.t}</div><div className="s">{c.s}</div></div>
                <div className="radio">{channel === c.id && <Icon name="check" size={13} />}</div>
              </div>
            ))}
          </div>
          <div className="jd-label">将提醒这些条件的新岗</div>
          <div className="summary">
            <div className="s" style={{ fontSize: 12, color: 'var(--fg-2)' }}>基于你的画像 · 可在设置里改</div>
            <div className="row">
              {(profile.cities.length ? profile.cities : ['全部城市']).map((c) => <span key={c} className="tag city">{c}</span>)}
              {(profile.types.length ? profile.types : ['全部类型']).map((t) => <span key={t} className="tag">{t}实习</span>)}
            </div>
          </div>
        </div>
        <div className="sheet-foot">
          <button className="btn primary block" onClick={() => onConfirm(channel)}>
            <Icon name="bell" size={15} /> 开启提醒
          </button>
          <div className="honest-note" style={{ marginTop: 0 }}>
            我们只在有匹配新岗时通知你，不发广告。可随时关闭。
          </div>
        </div>
      </div>
    </>
  );
}
