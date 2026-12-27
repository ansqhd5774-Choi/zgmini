export type CompanyEntry = Readonly<{
 id: string;
 nameKo: string;
 ticker: string;
 cik?: string;
 exchange?: 'NYSE'|'NASDAQ'|'NYSE AMERICAN';
 sectorCode?: string;
 logoPath: string | null;
 score: number | null;
 targetPrice?: number | null;
 survivalGrade?: string | null;
 scoreHistory?: readonly number[];
 scoreStatus?: string | null;
}>;

// Display validation only; never calculate or substitute an investment score.
export function validCompanyScore(score: number | null): number | null {
 return typeof score === 'number' && Number.isFinite(score) && score >= 0 && score <= 100 ? score : null;
}

export function rankCompanies(entries: readonly CompanyEntry[]): CompanyEntry[] {
 return [...entries].sort((a,b)=>{
  const left=validCompanyScore(a.score), right=validCompanyScore(b.score);
  if(left===null) return right===null?0:1;
  if(right===null) return -1;
  return right-left;
 });
}

// Provisional presentation palette: red → yellow → green. Missing is neutral.
export function companyTone(score:number|null):string {
 const value=validCompanyScore(score);
 return value===null?'210':String(value*1.2);
}
