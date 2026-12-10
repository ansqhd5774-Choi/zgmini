/** ZGMINI Cline Dev Request Contract (R1) */
export const APPROVED_TEST_PROFILES = Object.freeze(['node-focused','unit-focused','integration-focused']);
export const REQUIRED_FIELDS = Object.freeze(['schema','requestId','issueNumber','sourceRepository','sourceSha','targetBranch','operation','allowedFiles','testProfile','instruction']);
export const FORBIDDEN_COMMAND_FIELDS = Object.freeze(['command','commands','exec','cmd','args','env','script','shell','powershell','bash']);
export const FORBIDDEN_MODEL_FIELDS = Object.freeze(['model','provider','llm','ollama','temperature','top_p']);
export const DEFAULT_TRUSTED_SPEC = Object.freeze({
  sourceRepository: 'ansqhd5774-Choi/zgmini',
  operation: 'development-patch',
  targetBranch: 'codex/6568-cline-development-contract-r1',
  approvedAllowedFiles: Object.freeze(['lib/cline-development-request-contract.mjs','tests/cline-development-request-contract.test.mjs'])
});
function checkFilePathSecurity(filePath) {
  if (typeof filePath !== 'string' || filePath.trim() === '') return 'INVALID_FILE_PATH_TYPE';
  if (filePath.includes('\\')) return 'INVALID_FILE_PATH_BACKSLASH';
  if (/^[a-zA-Z]:/.test(filePath) || filePath.startsWith('//') || filePath.startsWith('\\\\')) return 'INVALID_FILE_PATH_ABSOLUTE_OR_UNC';
  if (filePath.startsWith('/')) return 'INVALID_FILE_PATH_ABSOLUTE';
  if (/[\x00-\x1F\x7F]/.test(filePath)) return 'INVALID_FILE_PATH_CONTROL_CHARS';
  const segs = filePath.split('/');
  if (segs.includes('..') || segs.includes('.')) return 'INVALID_FILE_PATH_TRAVERSAL';
  if (segs.some(s => s === '')) return 'INVALID_FILE_PATH_EMPTY_SEGMENT';
  const lp = filePath.toLowerCase();
  if (lp === '.git' || lp.startsWith('.git/') || lp.includes('/.git/') || lp.endsWith('/.git')) return 'INVALID_FILE_PATH_DOT_GIT';
  return null;
}
export function validateDevelopmentRequest(request, spec = DEFAULT_TRUSTED_SPEC) {
  if (!request || typeof request !== 'object' || Array.isArray(request)) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_REQUEST_OBJECT' };
  const r = request;
  for (const f of FORBIDDEN_COMMAND_FIELDS) if (Object.hasOwn(r, f)) return { status: 'CONTRACT_REJECTED', errorCode: 'COMMAND_FIELD_DENIED' };
  for (const f of FORBIDDEN_MODEL_FIELDS) if (Object.hasOwn(r, f)) return { status: 'CONTRACT_REJECTED', errorCode: 'MODEL_PROVIDER_FIELD_DENIED' };
  const missing = REQUIRED_FIELDS.filter(f => !Object.hasOwn(r, f));
  if (missing.length > 0) return { status: 'CONTRACT_REJECTED', errorCode: 'MISSING_REQUIRED_FIELDS' };
  const allowedSet = new Set(REQUIRED_FIELDS);
  if (Object.keys(r).some(k => !allowedSet.has(k))) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_EXTRA_FIELDS' };
  if (r.schema !== 'ZGMINI_CLINE_DEVELOPMENT_REQUEST_V1') return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_SCHEMA' };
  if (typeof r.requestId !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(r.requestId)) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_REQUEST_ID' };
  if (typeof r.issueNumber !== 'number' || !Number.isInteger(r.issueNumber) || r.issueNumber <= 0) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_ISSUE_NUMBER' };
  if (r.sourceRepository !== (spec?.sourceRepository ?? DEFAULT_TRUSTED_SPEC.sourceRepository)) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_REPOSITORY' };
  if (r.operation !== (spec?.operation ?? DEFAULT_TRUSTED_SPEC.operation)) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_OPERATION' };
  if (typeof r.sourceSha !== 'string' || !/^[0-9a-f]{40}$/.test(r.sourceSha)) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_SOURCE_SHA' };
  if (typeof r.targetBranch !== 'string') return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_TARGET_BRANCH' };
  const nb = r.targetBranch.trim().toLowerCase();
  if (nb === 'main' || nb === 'master' || nb.startsWith('refs/heads/main')) return { status: 'CONTRACT_REJECTED', errorCode: 'MAIN_BRANCH_DENIED' };
  if (r.targetBranch !== (spec?.targetBranch ?? DEFAULT_TRUSTED_SPEC.targetBranch)) return { status: 'CONTRACT_REJECTED', errorCode: 'UNAPPROVED_TARGET_BRANCH' };
  if (typeof r.testProfile !== 'string' || !APPROVED_TEST_PROFILES.includes(r.testProfile)) return { status: 'CONTRACT_REJECTED', errorCode: 'UNAPPROVED_TEST_PROFILE' };
  if (typeof r.instruction !== 'string' || r.instruction.trim() === '') return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_INSTRUCTION' };
  if (!Array.isArray(r.allowedFiles) || r.allowedFiles.length === 0) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_ALLOWED_FILES' };
  const seen = new Set();
  const approvedList = spec?.approvedAllowedFiles ?? DEFAULT_TRUSTED_SPEC.approvedAllowedFiles;
  const approvedSet = new Set(approvedList.map(f => f.toLowerCase()));
  for (const f of r.allowedFiles) {
    const err = checkFilePathSecurity(f);
    if (err) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_ALLOWED_FILES' };
    const lf = f.toLowerCase();
    if (seen.has(lf)) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_ALLOWED_FILES' };
    seen.add(lf);
    if (!approvedSet.has(lf)) return { status: 'CONTRACT_REJECTED', errorCode: 'UNAPPROVED_FILE_ACCESS' };
  }
  return { status: 'CONTRACT_VALID', requestId: r.requestId, issueNumber: r.issueNumber, targetBranch: r.targetBranch, allowedFiles: [...r.allowedFiles], testProfile: r.testProfile };
}
