import { describe, it, expect } from 'vitest';
import { normalizeCity, normalizeTitle } from '../../src/core/text.js';

describe('normalizeCity', () => {
  it('去掉「市」后缀、trim', () => {
    expect(normalizeCity('北京市')).toBe('北京');
    expect(normalizeCity(' 上海 ')).toBe('上海');
  });
  it('把区/园区级归并到城市级（取「·」「-」前段）', () => {
    expect(normalizeCity('北京·海淀')).toBe('北京');
    expect(normalizeCity('上海-浦东')).toBe('上海');
  });
});

describe('normalizeTitle', () => {
  it('去括号内容、全半角统一、压缩空白', () => {
    expect(normalizeTitle('产品运营实习生（抖音）')).toBe('产品运营实习生');
    expect(normalizeTitle('PM  实习')).toBe('pm 实习');
  });
});
