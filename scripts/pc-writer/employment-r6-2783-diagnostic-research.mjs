import {readFileSync} from 'node:fs';
export function readEmploymentCollection(file) {
 const report=JSON.parse(readFileSync(file,'utf8'));
 const group=report.employmentR6Collection;
 if(!group||typeof group!=='object') throw new Error('EMPLOYMENT_REPORT_MISSING');
 return {at:report.at??null,coreCycleId:report.coreCycleId??null,status:report.status??null,employmentR6Collection:group};
}
