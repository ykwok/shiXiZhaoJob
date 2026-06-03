'use client';
import { useMemo, useState } from 'react';
import type { BoardJob } from '../src/web/types';
import { JobCard } from './JobCard';

export function Board({ jobs, source }: { jobs: BoardJob[]; source: 'supabase' | 'sample' }) {
  const cities = useMemo(() => {
    const set = new Set<string>();
    jobs.forEach((j) => j.base.forEach((c) => set.add(c)));
    return ['全部', ...[...set].sort()];
  }, [jobs]);
  const [city, setCity] = useState('全部');

  const shown = city === '全部' ? jobs : jobs.filter((j) => j.base.includes(city));

  return (
    <main className="wrap">
      <h1 className="h1">实习岗位看板</h1>
      <p className="sub">
        只给你当下可投的科技实习 · 共 {jobs.length} 个岗位
        {source === 'sample' && '（演示数据：配置 SUPABASE_* 后显示真实岗位）'}
      </p>
      <div className="filters">
        {cities.map((c) => (
          <button key={c} className={c === city ? 'chip on' : 'chip'} onClick={() => setCity(c)}>{c}</button>
        ))}
      </div>
      {shown.length === 0
        ? <p className="empty">该城市暂无岗位</p>
        : shown.map((j) => <JobCard key={j.id} job={j} />)}
    </main>
  );
}
