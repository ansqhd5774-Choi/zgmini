import assert from 'node:assert/strict';
import {compareTaxonomyRows,TAXONOMY_KEYS} from './calendar-2211-taxonomy-parity.mjs';
export function testTaxonomyParity(){
 const rows=TAXONOMY_KEYS.map(feed_key=>({feed_key,body:'{}',stored_at:1}));
 const check=(remote,status)=>assert.equal(compareTaxonomyRows(rows,remote)[0].status,status);
 check(rows,'MATCHED');
 check([{...rows[0],body:'[]'},rows[1]],'NOT_MATCHED');
 check([{...rows[0],stored_at:2},rows[1]],'NOT_MATCHED');
 check([rows[1]],'MISSING');
 check([...rows,rows[0]],'AMBIGUOUS');
 check([{...rows[0],body:null},rows[1]],'INVALID');
 assert.throws(()=>compareTaxonomyRows(null,rows),/INVALID_ROWS/);
 return {passed:7,total:7};
}
