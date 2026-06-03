import { describe, it, expect } from 'vitest';
import { mapInternType } from '../../src/core/intern-type.js';

describe('mapInternType', () => {
  it('按关键字映射', () => {
    expect(mapInternType('暑期实习')).toBe('暑期');
    expect(mapInternType('日常实习')).toBe('日常');
    expect(mapInternType('校招正式')).toBe('转正');
    expect(mapInternType('转正实习')).toBe('转正');
  });
  it('缺失或无法识别 → 未知', () => {
    expect(mapInternType(undefined)).toBe('未知');
    expect(mapInternType('其它')).toBe('未知');
  });
});
