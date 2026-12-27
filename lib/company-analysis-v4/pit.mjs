// Pure PIT selection; input timestamps must include timezone.
const stamp = x => typeof x === 'string' && /T.*(?:Z|[+-]\d\d:\d\d)$/.test(x) ? Date.parse(x) : NaN;
export function visibleFacts(facts, asOf) {
 const cutoff = stamp(asOf);
 if (!Number.isFinite(cutoff)) throw new TypeError('Invalid asOf timestamp');
 return facts.filter(f => ['10-K','10-Q','10-K/A','10-Q/A'].includes(f.form_type) && Number.isFinite(stamp(f.acceptance_at)) && stamp(f.acceptance_at)<=cutoff);
}
export function latestFacts(facts, asOf) {
 const selected = new Map();
 for (const f of visibleFacts(facts,asOf)) {
  const key = JSON.stringify([f.cik,f.metric_key,f.period_start??null,f.period_end,f.unit??null,f.frame_duration_days??null]);
  const old = selected.get(key);
  if (!old || stamp(f.acceptance_at)>stamp(old.acceptance_at) || (stamp(f.acceptance_at)===stamp(old.acceptance_at) && String(f.accession_number)>String(old.accession_number))) selected.set(key,f);
 }
 return [...selected.entries()].sort(([a],[b])=>a<b?-1:a>b?1:0).map(([,f])=>f);
}
