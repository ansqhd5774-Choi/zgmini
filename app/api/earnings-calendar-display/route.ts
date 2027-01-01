// Legacy vendor calendar rows and ER1 vintages lack independent row-level provenance.
// Do not read or expose them after retirement. Independent SEC routes are unchanged.
import {retiredEarningsCalendarResponse} from '../../../lib/earningsapi-retirement.mjs';
export async function GET(_request:Request){
 return retiredEarningsCalendarResponse();
}
