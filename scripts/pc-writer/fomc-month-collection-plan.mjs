function isDateOnly(value) {
  if (
    typeof value !== 'string' ||
    !/^20\d{2}-\d{2}-\d{2}$/.test(value)
  ) {
    return false;
  }

  const time = Date.parse(value + 'T00:00:00.000Z');

  return Number.isFinite(time) &&
    new Date(time).toISOString().slice(0, 10) === value;
}

export function getFomcMonthCollectionPlan(
  events,
  {
    currentDate,
    includeFuture = false,
    maxMonths = 3,
    collectedMonths = new Set()
  } = {}
) {
  if (!Array.isArray(events)) {
    throw new TypeError('FOMC_EVENTS_INVALID');
  }

  if (!isDateOnly(currentDate)) {
    throw new TypeError('FOMC_CURRENT_DATE_INVALID');
  }

  if (typeof includeFuture !== 'boolean') {
    throw new TypeError('FOMC_INCLUDE_FUTURE_INVALID');
  }

  if (
    !Number.isSafeInteger(maxMonths) ||
    maxMonths < 0
  ) {
    throw new RangeError('FOMC_MAX_MONTHS_INVALID');
  }

  if (!(collectedMonths instanceof Set)) {
    throw new TypeError('FOMC_COLLECTED_MONTHS_INVALID');
  }

  const months = new Set();

  for (const event of events) {
    if (
      !event ||
      event.source !== 'fed_fomc' ||
      event.id !== 'fomc'
    ) {
      continue;
    }

    if (event.releaseAt != null) {
      continue;
    }

    if (!isDateOnly(event.date)) {
      continue;
    }

    if (!includeFuture && event.date > currentDate) {
      continue;
    }

    const month = event.date.slice(0, 7);

    if (collectedMonths.has(month)) {
      continue;
    }

    months.add(month);
  }

  return [...months]
    .sort()
    .slice(0, maxMonths);
}

export default getFomcMonthCollectionPlan;