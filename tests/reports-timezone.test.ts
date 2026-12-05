import { describe, expect, it } from 'vitest';

import {
  addDaysToDate,
  getReportRange,
  zonedStartOfDay,
} from '../src/modules/reports/report.helpers.js';

describe('report timezone boundaries', () => {
  it('converts a local date to UTC in UTC', () => {
    expect(zonedStartOfDay('2026-01-15', 'UTC').toISOString()).toBe('2026-01-15T00:00:00.000Z');
  });

  it('handles standard and daylight saving offsets', () => {
    expect(zonedStartOfDay('2026-01-15', 'America/New_York').toISOString()).toBe(
      '2026-01-15T05:00:00.000Z',
    );
    expect(zonedStartOfDay('2026-07-15', 'America/New_York').toISOString()).toBe(
      '2026-07-15T04:00:00.000Z',
    );
  });

  it('handles timezones ahead of UTC', () => {
    expect(zonedStartOfDay('2026-01-15', 'Asia/Tokyo').toISOString()).toBe(
      '2026-01-14T15:00:00.000Z',
    );
  });

  it('builds inclusive report ranges as exclusive end boundaries', () => {
    const range = getReportRange({ from: '2026-01-15', to: '2026-01-15' }, 'UTC');
    expect(range.from?.toISOString()).toBe('2026-01-15T00:00:00.000Z');
    expect(range.toExclusive?.toISOString()).toBe('2026-01-16T00:00:00.000Z');
    expect(addDaysToDate('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('rejects inverted date ranges', () => {
    expect(() => getReportRange({ from: '2026-01-16', to: '2026-01-15' }, 'UTC')).toThrowError(
      'The report start date must be before the end date',
    );
  });
});
