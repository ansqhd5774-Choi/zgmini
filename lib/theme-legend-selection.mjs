// The legend reflects exactly the active chart selection, in score order.
/**
 * @template {{id:string}} T
 * @param {readonly T[]} rankedSeries
 * @param {ReadonlySet<string>} hiddenIds
 * @returns {T[]}
 */
export function dashboardThemeLegend(rankedSeries,hiddenIds){
 return rankedSeries.filter(item=>!hiddenIds.has(item.id));
}
