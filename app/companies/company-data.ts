import type {CompanyEntry} from './company-model';

// No approved company universe or published score projection has been selected.
// Keep this boundary empty until the actual read-only stored source is connected.
// Never populate the public page with mock scores or calendar importance scores.
export const companies: readonly CompanyEntry[] = [];
