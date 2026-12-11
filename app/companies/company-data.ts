import type {CompanyEntry} from './company-model';
import {readCompanyPublicDirectory,mergeCompanyPublicDirectory} from '../../lib/company-public-directory.mjs';

// UI-only entry requested by the user. No score or financial data is supplied.
export const companies: readonly CompanyEntry[] = [
 {id:'IONQ',nameKo:'아이온큐',ticker:'IONQ',cik:'0001824920',exchange:'NYSE',logoPath:'https://www.google.com/s2/favicons?domain=ionq.com&sz=64',score:null},
];

// Both public routes consume the same validated, already published directory.
export async function loadCompanies(db: Parameters<typeof readCompanyPublicDirectory>[0]):Promise<readonly CompanyEntry[]> {
 const directory=await readCompanyPublicDirectory(db);
 return mergeCompanyPublicDirectory(companies,directory) as CompanyEntry[];
}
