// Read-only adapter for retained #7941 evidence; no price recomputation.
export function validateRetainedMarketParquetR2C(value) {
  if (value?.status !== 'READ_ONLY_MARKETPARQUET_R2C_COMPLETE' ||
      value?.diagnostic?.length !== 1 || value.diagnostic[0].code !== 'NONE' ||
      value?.interpretation?.writes !== 0 || value.interpretation.publicationAllowed !== false) {
    throw new Error('R2362_RETAINED_RESULT_INVALID');
  }
  const fields = {
    inventory: ['auditFiles','validAuditDates','hashDecodePass','hashDecodeFailed','allSymbolsCompleteDates'],
    prospectiveCoverage: ['sessions'],
    scoreCoverage: ['ready','postLockReady'],
    forwardFullHistory: ['sampleCount','eventBaseRate'],
    prospectiveForward: ['n'],
  };
  const out = {};
  for (const [key, names] of Object.entries(fields)) {
    const record = value[key];
    if (!record || Array.isArray(record) || !names.every(name => Number.isFinite(record[name]))) {
      throw new Error('R2362_RETAINED_RECORD_INVALID');
    }
    out[key] = [Object.fromEntries(names.map(name => [name, record[name]]))];
  }
  out.sectors = value.prospectiveCoverage.perSector.map(x => ({completeSessionCount:x.completeSessionCount}));
  out.periods = value.periodComparison.map(x => ({n:x.n,meanScore:x.meanScore}));
  out.delta3 = value.prospectiveForward.delta3WalkForward.map(x => ({offset:x.offset}));
  out.delta5 = value.prospectiveForward.delta5WalkForward.map(x => ({offset:x.offset}));
  out.diagnostic = [{stage:'COMPLETED',code:'NONE'}];
  return out;
}
