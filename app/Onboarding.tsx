'use client';
import { useState } from 'react';
import { Icon } from './Icon';
import type { Profile } from './SubscribeSheet';

// Onboarding — first-run 画像 setup, as a centered web page (card on the canvas).
// Direction + city + intern type. Drives the board filter + alert conditions.
export function Onboarding({
  onDone,
  onSkip,
}: {
  onDone: (profile: Profile) => void;
  onSkip: () => void;
}) {
  const [cities, setCities] = useState<string[]>([]);
  const [types, setTypes] = useState<string[]>([]);
  const [dir, setDir] = useState('');

  const CITY = ['上海', '北京', '深圳', '杭州', '广州'];
  const TYPE = ['日常', '暑期', '转正'];
  const DIR = ['产品', '运营', '市场', '设计', '技术'];

  const toggle = (arr: string[], set: (v: string[]) => void, v: string) =>
    set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);

  return (
    <div className="onb-wrap">
      <div className="onb-card">
        <div className="brandrow">
          <div className="brandmark">哨</div>
          <span className="brandname">实习哨</span>
        </div>
        <div className="onb-step">先花 10 秒，告诉我们你要找什么</div>
        <h2>只给你「是给你的」实习</h2>
        <p className="lede">我们按你的方向和城市匹配岗位，新岗一开放就第一时间通知你。</p>

        <div className="field-label">想找的方向</div>
        <div className="pickset">
          {DIR.map((d) => (
            <button key={d} className={'pick' + (dir === d ? ' on' : '')} onClick={() => setDir(d)}>{d}</button>
          ))}
        </div>

        <div className="field-label">目标城市（可多选）</div>
        <div className="pickset">
          {CITY.map((c) => (
            <button key={c} className={'pick' + (cities.includes(c) ? ' on' : '')} onClick={() => toggle(cities, setCities, c)}>{c}</button>
          ))}
        </div>

        <div className="field-label">实习类型（可多选）</div>
        <div className="pickset">
          {TYPE.map((t) => (
            <button key={t} className={'pick' + (types.includes(t) ? ' on' : '')} onClick={() => toggle(types, setTypes, t)}>{t}实习</button>
          ))}
        </div>

        <div className="onb-actions">
          <button className="btn primary" onClick={() => onDone({ cities, types, dir })}>
            进入岗位看板 <Icon name="chevron-right" size={16} />
          </button>
          <button className="skip" onClick={onSkip}>先随便逛逛</button>
        </div>
      </div>
    </div>
  );
}
