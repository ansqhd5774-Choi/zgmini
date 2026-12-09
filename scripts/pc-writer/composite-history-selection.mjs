import {sameVerifiedLineage} from './market-snapshot-comparisons.mjs';
import {isValidatedPaidBreadthDomain} from '../../worker/breadth-paid-contract.mjs';

export function selectCompositeHistorySnapshots({storedHistory = [], currentInflation = null, currentBreadth = null} = {}) {
 const history = Array.isArray(storedHistory) ? storedHistory : [];
 const comparable = history.filter(snapshot =>
  sameVerifiedLineage(currentInflation, snapshot?.body?.domains?.find(d => d.id === 'inflation'))
 );
 const published = history.filter(snapshot =>
  snapshot?.body?.overall?.status === 'READY' &&
  !sameVerifiedLineage(currentInflation, snapshot?.body?.domains?.find(d => d.id === 'inflation'))
 );

 const isPaidCurrent = isValidatedPaidBreadthDomain(currentBreadth);

 const filterBreadth = snapshots => {
  const result = [];
  for (const snapshot of snapshots) {
   const bread = snapshot?.body?.domains?.find(d => d.id === 'breadth');
   const valid = isPaidCurrent
    ? isValidatedPaidBreadthDomain(bread)
    : !(bread?.paidSource && !isValidatedPaidBreadthDomain(bread));
   if (valid) {
    result.push(snapshot);
   }
  }
  return result;
 };

 return {
  comparableCompositeHistory: filterBreadth(comparable),
  publishedTrendHistory: filterBreadth(published),
 };
}
