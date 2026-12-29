// Keep the initial legend bounded; manual selections can extend its scroll row.
/**
 * @template {{id:string}} T
 * @param {readonly T[]} rankedSeries
 * @param {ReadonlySet<string>} hiddenIds
 * @param {ReadonlySet<string>} manuallyPickedIds
 * @returns {T[]}
 */
export function dashboardThemeLegend(rankedSeries,hiddenIds,manuallyPickedIds){
 return rankedSeries.filter((item,index)=>index<8||(manuallyPickedIds.has(item.id)&&!hiddenIds.has(item.id)));
}
