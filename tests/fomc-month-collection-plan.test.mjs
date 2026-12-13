import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getFomcMonthCollectionPlan as plan
} from '../scripts/pc-writer/fomc-month-collection-plan.mjs';

const event = (date, extra = {}) => ({
  source: 'fed_fomc',
  id: 'fomc',
  date,
  releaseAt: null,
  ...extra
});

const options = {
  currentDate: '2026-12-11',
  maxMonths: 12
};

test('past missing months', () => {
  assert.deepEqual(
    plan([
      event('2026-06-17'),
      event('2026-01-28')
    ], options),
    ['2026-01', '2026-06']
  );
});

test('exclude timed events', () => {
  assert.deepEqual(
    plan([
      event('2026-10-28', {
        releaseAt: '2026-10-28T18:00:00.000Z'
      })
    ], options),
    []
  );
});

test('exclude collected months', () => {
  assert.deepEqual(
    plan([
      event('2026-01-28'),
      event('2026-03-18')
    ], {
      ...options,
      collectedMonths: new Set(['2026-01'])
    }),
    ['2026-03']
  );
});

test('exclude future months by default', () => {
  assert.deepEqual(
    plan([event('2027-01-27')], options),
    []
  );
});

test('include future explicitly', () => {
  assert.deepEqual(
    plan([event('2027-01-27')], {
      ...options,
      includeFuture: true
    }),
    ['2027-01']
  );
});

test('exclude future event in current month', () => {
  assert.deepEqual(
    plan([event('2026-12-16')], options),
    []
  );
});

test('include current date', () => {
  assert.deepEqual(
    plan([event('2026-12-11')], options),
    ['2026-12']
  );
});

test('deduplicate months', () => {
  assert.deepEqual(
    plan([
      event('2026-03-01'),
      event('2026-03-18')
    ], options),
    ['2026-03']
  );
});

test('reject nonexistent date', () => {
  assert.deepEqual(
    plan([event('2026-02-30')], options),
    []
  );
});

test('reject non-leap February 29', () => {
  assert.deepEqual(
    plan([event('2026-02-29')], options),
    []
  );
});

test('accept valid leap date', () => {
  assert.deepEqual(
    plan([event('2024-02-29')], options),
    ['2024-02']
  );
});

test('reject invalid date formats', () => {
  assert.deepEqual(
    plan([
      event('invalid'),
      event('2026-3-18'),
      event('2026-03-18T00:00:00Z'),
      event('2026-13-01'),
      event(null)
    ], options),
    []
  );
});

test('preserve first day month identity', () => {
  assert.deepEqual(
    plan([event('2026-03-01')], options),
    ['2026-03']
  );
});

test('apply explicit collection limit', () => {
  assert.deepEqual(
    plan([
      event('2026-09-16'),
      event('2026-01-28'),
      event('2026-03-18')
    ], {
      ...options,
      maxMonths: 2
    }),
    ['2026-01', '2026-03']
  );
});

test('zero limit', () => {
  assert.deepEqual(
    plan([event('2026-01-28')], {
      ...options,
      maxMonths: 0
    }),
    []
  );
});

test('reject invalid limits', () => {
  for (const maxMonths of [-1, 1.5, Infinity, '3']) {
    assert.throws(
      () => plan([], { ...options, maxMonths }),
      /FOMC_MAX_MONTHS_INVALID/
    );
  }
});

test('exclude unrelated sources and ids', () => {
  assert.deepEqual(
    plan([
      event('2026-01-28', { source: 'bls' }),
      event('2026-03-18', { id: 'minutes' }),
      null
    ], options),
    []
  );
});

test('preserve immutable input', () => {
  const events = Object.freeze([
    Object.freeze(event('2026-01-28'))
  ]);

  const collected = new Set(['2026-03']);

  const before = JSON.stringify(events);

  assert.deepEqual(
    plan(events, {
      ...options,
      collectedMonths: collected
    }),
    ['2026-01']
  );

  assert.equal(JSON.stringify(events), before);

  assert.deepEqual([...collected], ['2026-03']);
});

test('require injected current date', () => {
  assert.throws(
    () => plan([]),
    /FOMC_CURRENT_DATE_INVALID/
  );
});

test('reject invalid injected current date', () => {
  assert.throws(
    () => plan([], {
      currentDate: '2026-02-30'
    }),
    /FOMC_CURRENT_DATE_INVALID/
  );
});

test('reject invalid input types', () => {
  assert.throws(
    () => plan(null, options),
    /FOMC_EVENTS_INVALID/
  );

  assert.throws(
    () => plan([], {
      ...options,
      collectedMonths: []
    }),
    /FOMC_COLLECTED_MONTHS_INVALID/
  );

  assert.throws(
    () => plan([], {
      ...options,
      includeFuture: 'true'
    }),
    /FOMC_INCLUDE_FUTURE_INVALID/
  );
});

test('observed six missing historical FOMC months', () => {
  const dates = [
    '2026-01-28',
    '2026-03-18',
    '2026-04-29',
    '2026-06-17',
    '2026-07-29',
    '2026-09-16',
    '2027-01-27'
  ];

  assert.deepEqual(
    plan(dates.map(date => event(date)), {
      ...options,
      maxMonths: 6
    }),
    [
      '2026-01',
      '2026-03',
      '2026-04',
      '2026-06',
      '2026-07',
      '2026-09'
    ]
  );
});