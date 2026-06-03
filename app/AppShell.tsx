'use client';
import { useMemo, useState } from 'react';
import type { BoardJob } from '../src/web/types';
import { sortBoardJobs } from '../src/web/board-data';
import { Icon } from './Icon';
import { JobCard } from './JobCard';
import { DetailSheet } from './DetailSheet';
import { SubscribeSheet, type Profile } from './SubscribeSheet';
import { Onboarding } from './Onboarding';

// AppShell — responsive WEB shell (not an app mockup): sticky web header with
// top nav, centered content column, inline subscribe banner, modal/sheet dialogs.

function SiteHeader({
  tab,
  setTab,
  onSubscribe,
}: {
  tab: 'board' | 'applied';
  setTab: (t: 'board' | 'applied') => void;
  onSubscribe: () => void;
}) {
  return (
    <header className="siteheader">
      <div className="siteheader-inner">
        <div className="brandrow">
          <div className="brandmark">哨</div>
          <span className="brandname">实习哨</span>
        </div>
        <nav className="topnav">
          <button className={tab === 'board' ? 'on' : ''} onClick={() => setTab('board')}>岗位看板</button>
          <button className={tab === 'applied' ? 'on' : ''} onClick={() => setTab('applied')}>我的投递</button>
        </nav>
        <button className="btn primary header-cta" onClick={onSubscribe}>
          <Icon name="bell" size={15} /> <span className="cta-label">开启提醒</span>
        </button>
      </div>
    </header>
  );
}

function Board({
  jobs,
  source,
  profile,
  onOpen,
  onSubscribe,
}: {
  jobs: BoardJob[];
  source: 'supabase' | 'sample';
  profile: Profile;
  onOpen: (job: BoardJob) => void;
  onSubscribe: () => void;
}) {
  const sorted = useMemo(() => sortBoardJobs(jobs), [jobs]);
  const cityList = useMemo(() => {
    const set = new Set<string>();
    sorted.forEach((j) => j.base.forEach((c) => set.add(c)));
    return ['全部', ...[...set].sort()];
  }, [sorted]);

  const initialCity = profile.cities.length === 1 ? profile.cities[0]! : '全部';
  const [city, setCity] = useState(cityList.includes(initialCity) ? initialCity : '全部');
  const shown = city === '全部' ? sorted : sorted.filter((j) => j.base.includes(city));
  const openCount = sorted.filter((j) => j.status === '开放').length;

  return (
    <main className="page">
      <div className="page-hero">
        <h1 className="h1">实习岗位看板</h1>
        <div className="trustline">
          <span className="dot">●</span> {openCount} 个在招 · 已标注最近核验时间
          {source === 'sample' && ' · 演示数据（配置 SUPABASE_* 后显示真实岗位）'}
        </div>
      </div>
      <div className="filters">
        {cityList.map((c) => (
          <button key={c} className={c === city ? 'chip on' : 'chip'} onClick={() => setCity(c)}>{c}</button>
        ))}
      </div>
      <div className="subbanner">
        <div className="ic"><Icon name="bell" size={19} /></div>
        <div>
          <div className="t">符合你条件的新岗，一开放就通知你</div>
          <div className="s">已过滤确认失效岗位 · 标注最近核验时间</div>
        </div>
        <button className="btn primary" onClick={onSubscribe}>开启提醒</button>
      </div>
      {shown.length === 0
        ? <div className="empty-screen">
            <Icon name="map-pin" size={28} stroke={1.6} />
            <div className="big">该城市暂无岗位</div>
            <div className="sm">换个城市，或开启提醒等新岗</div>
          </div>
        : <div className="list">{shown.map((j) => <JobCard key={j.id} job={j} onOpen={onOpen} />)}</div>}
    </main>
  );
}

function MyApplications({ applied }: { applied: BoardJob[] }) {
  return (
    <main className="page">
      <div className="page-hero">
        <h1 className="h1">我的投递</h1>
        <div className="trustline">轻量追踪你点过「去官网投递」的岗位</div>
      </div>
      {applied.length === 0
        ? <div className="empty-screen">
            <Icon name="send" size={28} stroke={1.6} />
            <div className="big">还没有投递记录</div>
            <div className="sm">在看板里点「去官网投递」，这里会帮你记一笔</div>
          </div>
        : <div className="list">
            {applied.map((j) => (
              <div key={j.id} className="applied-row">
                <div className="meta">
                  <div className="t">{j.title}</div>
                  <div className="s">{j.company} · {j.base.join(' / ')}</div>
                </div>
                <span className="badge open"><Icon name="check" size={12} /> 已去投递</span>
              </div>
            ))}
          </div>}
    </main>
  );
}

export function AppShell({
  initialJobs,
  source,
}: {
  initialJobs: BoardJob[];
  source: 'supabase' | 'sample';
}) {
  const [phase, setPhase] = useState<'onboarding' | 'app'>('onboarding');
  const [tab, setTab] = useState<'board' | 'applied'>('board');
  const [profile, setProfile] = useState<Profile>({ cities: [], types: [], dir: '' });
  const [detailJob, setDetailJob] = useState<BoardJob | null>(null);
  const [showDetail, setShowDetail] = useState(false);
  const [showSub, setShowSub] = useState(false);
  const [applied, setApplied] = useState<BoardJob[]>([]);
  const [toast, setToast] = useState('');

  const flash = (msg: string) => { setToast(msg); setTimeout(() => setToast(''), 2400); };
  const openDetail = (job: BoardJob) => { setDetailJob(job); setShowDetail(true); };
  const closeDetail = () => setShowDetail(false);

  const apply = (job: BoardJob) => {
    if (!applied.find((j) => j.id === job.id)) setApplied([...applied, job]);
    flash('已为你打开官网投递页 · 记一笔到「我的投递」');
    window.open(job.applyUrl, '_blank', 'noopener');
  };
  const confirmSub = () => { setShowSub(false); flash('提醒已开启 · 有匹配新岗第一时间通知你'); };

  if (phase === 'onboarding') {
    return (
      <div className="site">
        <Onboarding
          onDone={(p) => { setProfile(p); setPhase('app'); }}
          onSkip={() => setPhase('app')}
        />
      </div>
    );
  }

  return (
    <div className="site">
      <SiteHeader tab={tab} setTab={setTab} onSubscribe={() => setShowSub(true)} />
      {tab === 'board'
        ? <Board jobs={initialJobs} source={source} profile={profile} onOpen={openDetail} onSubscribe={() => setShowSub(true)} />
        : <MyApplications applied={applied} />}

      <DetailSheet
        job={detailJob} show={showDetail} onClose={closeDetail}
        onSubscribe={() => { closeDetail(); setTimeout(() => setShowSub(true), 180); }}
        onApply={(j) => { apply(j); closeDetail(); }}
      />
      <SubscribeSheet
        show={showSub} onClose={() => setShowSub(false)}
        onConfirm={confirmSub} profile={profile}
      />

      <div className={'toast' + (toast ? ' show' : '')}>
        <Icon name="check-circle" size={16} className="ic" /> {toast}
      </div>
    </div>
  );
}
