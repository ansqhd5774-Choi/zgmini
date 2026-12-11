/** ZGMINI Cline Dev Request Contract (R1) */
export const APPROVED_TEST_PROFILES = Object.freeze(['node-focused','unit-focused','integration-focused']);
export const REQUIRED_FIELDS = Object.freeze(['schema','requestId','issueNumber','sourceRepository','sourceSha','targetBranch','operation','allowedFiles','testProfile','instruction']);
export const FORBIDDEN_COMMAND_FIELDS = Object.freeze(['command','commands','exec','cmd','args','env','script','shell','powershell','bash']);
export const FORBIDDEN_MODEL_FIELDS = Object.freeze(['model','provider','llm','ollama','temperature','top_p']);
export const APPROVED_SOURCE_REPOSITORY = 'ansqhd5774-Choi/zgmini';
export const APPROVED_OPERATION = 'development-patch';
export const SPEC_REQUIRED_FIELDS = Object.freeze(['sourceRepository','operation','targetBranch','approvedAllowedFiles','testProfile','instruction','sourceSha','requestId','issueNumber']);
export const SPEC_ALLOWED_FIELDS = Object.freeze([...SPEC_REQUIRED_FIELDS]);
export const MAX_APPROVED_ALLOWED_FILES = 64;
export const MAX_INSTRUCTION_LENGTH = 16384;
export const MAX_REQUEST_ID_LENGTH = 80;
export const MIN_REQUEST_ID_LENGTH = 8;

const REQUEST_ID_FORMAT = /^[A-Za-z0-9_-]+$/;
const SHA40 = /^[0-9a-f]{40}$/;
const CODEX_BRANCH = /^codex\/[A-Za-z0-9_.-]+$/;
const DANGEROUS_GIT_REF = /^(refs\/|HEAD|\^|~|\.\.)/i;
const WIN_RESERVED_NAMES = /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(\.[^.]+)*$/i;
const GIT_METADATA_PREFIXES = ['.git', '.github'];

function byteLength(value) {
  return Buffer.byteLength(value, 'utf8');
}

function checkFilePathSecurity(filePath) {
  if (typeof filePath !== 'string' || filePath.trim() === '') return 'INVALID_FILE_PATH_TYPE';
  if (filePath.includes(':')) return 'INVALID_FILE_PATH_ADS';
  if (/[<>"|?*]/.test(filePath)) return 'INVALID_FILE_PATH_FORBIDDEN_CHARS';
  if (filePath.includes('\\')) return 'INVALID_FILE_PATH_BACKSLASH';
  if (/^[a-zA-Z]:/.test(filePath) || filePath.startsWith('//') || filePath.startsWith('\\\\')) return 'INVALID_FILE_PATH_ABSOLUTE_OR_UNC';
  if (filePath.startsWith('/')) return 'INVALID_FILE_PATH_ABSOLUTE';

  if (/[\x00-\x1F\x7F]/.test(filePath)) return 'INVALID_FILE_PATH_CONTROL_CHARS';
  const segs = filePath.split('/');
  if (segs.includes('..') || segs.includes('.')) return 'INVALID_FILE_PATH_TRAVERSAL';
  if (segs.some(s => s === '')) return 'INVALID_FILE_PATH_EMPTY_SEGMENT';
  const lp = filePath.toLowerCase();
  if (lp === '.git' || lp.startsWith('.git/') || lp.includes('/.git/') || lp.endsWith('/.git')) return 'INVALID_FILE_PATH_DOT_GIT';
  if (GIT_METADATA_PREFIXES.some(p => lp === p || lp.startsWith(p + '/'))) return 'INVALID_FILE_PATH_GIT_METADATA';
  for (const seg of segs) {
    if (seg.endsWith(' ') || seg.endsWith('.')) return 'INVALID_FILE_PATH_TRAILING';
    const lseg = seg.toLowerCase();
    if (lseg === '.git' || lseg === '.github') return 'INVALID_FILE_PATH_GIT_METADATA';
    if (WIN_RESERVED_NAMES.test(lseg)) return 'INVALID_FILE_PATH_RESERVED_NAME';
  }
  return null;
}

function validateTargetBranch(targetBranch) {
  if (typeof targetBranch !== 'string' || targetBranch === '') return 'INVALID_TARGET_BRANCH';
  const nb = targetBranch.trim().toLowerCase();
  if (nb === 'main' || nb === 'master') return 'MAIN_BRANCH_DENIED';
  if (DANGEROUS_GIT_REF.test(targetBranch)) return 'INVALID_TARGET_BRANCH';
  if (!CODEX_BRANCH.test(targetBranch)) return 'UNAPPROVED_TARGET_BRANCH';
  if (targetBranch.includes('..')) return 'INVALID_TARGET_BRANCH';
  const segs = targetBranch.split('/');
  for (const seg of segs) {
    if (seg === '' || seg === '.') return 'INVALID_TARGET_BRANCH';
    if (seg.startsWith('.')) return 'INVALID_TARGET_BRANCH';
    if (seg.endsWith(' ') || seg.endsWith('.')) return 'INVALID_TARGET_BRANCH';
    if (seg.endsWith('.lock')) return 'INVALID_TARGET_BRANCH';
  }
  return null;
}

function validateSpec(spec) {
  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) return 'MISSING_APPROVAL_SPEC';
  const keys = Object.keys(spec);
  const allowedSet = new Set(SPEC_ALLOWED_FIELDS);
  for (const k of keys) {
    if (!allowedSet.has(k)) return 'INVALID_SPEC';
  }
  for (const f of SPEC_REQUIRED_FIELDS) {
    if (!Object.hasOwn(spec, f)) return 'INVALID_SPEC';
  }
  if (spec.sourceRepository !== APPROVED_SOURCE_REPOSITORY) return 'INVALID_SPEC';
  if (spec.operation !== APPROVED_OPERATION) return 'INVALID_SPEC';
  if (validateTargetBranch(spec.targetBranch)) return 'INVALID_SPEC';
  if (!APPROVED_TEST_PROFILES.includes(spec.testProfile)) return 'INVALID_SPEC';
  if (!Array.isArray(spec.approvedAllowedFiles)) return 'INVALID_SPEC';
  if (spec.approvedAllowedFiles.length === 0 || spec.approvedAllowedFiles.length > MAX_APPROVED_ALLOWED_FILES) return 'INVALID_SPEC';
  const seenSpecFiles = new Set();
  for (const p of spec.approvedAllowedFiles) {
    if (checkFilePathSecurity(p)) return 'INVALID_SPEC';
    const lp = p.toLowerCase();
    if (seenSpecFiles.has(lp)) return 'INVALID_SPEC';
    seenSpecFiles.add(lp);
  }
  if (typeof spec.instruction !== 'string' || spec.instruction.trim() === '') return 'INVALID_SPEC';
  if (byteLength(spec.instruction) > MAX_INSTRUCTION_LENGTH) return 'INVALID_SPEC';
  if (typeof spec.sourceSha !== 'string' || !SHA40.test(spec.sourceSha)) return 'INVALID_SPEC';
  if (typeof spec.requestId !== 'string' || !REQUEST_ID_FORMAT.test(spec.requestId) || spec.requestId.length < MIN_REQUEST_ID_LENGTH || spec.requestId.length > MAX_REQUEST_ID_LENGTH) return 'INVALID_SPEC';
  if (typeof spec.issueNumber !== 'number' || !Number.isInteger(spec.issueNumber) || spec.issueNumber <= 0 || !Number.isSafeInteger(spec.issueNumber)) return 'INVALID_SPEC';
  return null;
}
export function validateDevelopmentRequest(request, spec) {
  const specErr = validateSpec(spec);
  if (specErr) return { status: 'CONTRACT_REJECTED', errorCode: specErr };

  if (!request || typeof request !== 'object' || Array.isArray(request)) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_REQUEST_OBJECT' };
  const r = request;

  for (const f of FORBIDDEN_COMMAND_FIELDS) if (Object.hasOwn(r, f)) return { status: 'CONTRACT_REJECTED', errorCode: 'COMMAND_FIELD_DENIED' };
  for (const f of FORBIDDEN_MODEL_FIELDS) if (Object.hasOwn(r, f)) return { status: 'CONTRACT_REJECTED', errorCode: 'MODEL_PROVIDER_FIELD_DENIED' };

  const missing = REQUIRED_FIELDS.filter(f => !Object.hasOwn(r, f));
  if (missing.length > 0) return { status: 'CONTRACT_REJECTED', errorCode: 'MISSING_REQUIRED_FIELDS' };

  const allowedSet = new Set(REQUIRED_FIELDS);
  if (Object.keys(r).some(k => !allowedSet.has(k))) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_EXTRA_FIELDS' };

  if (r.schema !== 'ZGMINI_CLINE_DEVELOPMENT_REQUEST_V1') return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_SCHEMA' };

  if (typeof r.requestId !== 'string' || !REQUEST_ID_FORMAT.test(r.requestId) || r.requestId.length < MIN_REQUEST_ID_LENGTH || r.requestId.length > MAX_REQUEST_ID_LENGTH) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_REQUEST_ID' };
  if (r.requestId !== spec.requestId) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_REQUEST_ID' };

  if (typeof r.issueNumber !== 'number' || !Number.isInteger(r.issueNumber) || r.issueNumber <= 0 || !Number.isSafeInteger(r.issueNumber)) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_ISSUE_NUMBER' };
  if (r.issueNumber !== spec.issueNumber) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_ISSUE_NUMBER' };

  if (r.sourceRepository !== spec.sourceRepository) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_REPOSITORY' };
  if (r.operation !== spec.operation) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_OPERATION' };

  if (typeof r.sourceSha !== 'string' || !SHA40.test(r.sourceSha)) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_SOURCE_SHA' };
  if (r.sourceSha !== spec.sourceSha) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_SOURCE_SHA' };

  const branchErr = validateTargetBranch(r.targetBranch);
  if (branchErr) return { status: 'CONTRACT_REJECTED', errorCode: branchErr };
  if (r.targetBranch !== spec.targetBranch) return { status: 'CONTRACT_REJECTED', errorCode: 'UNAPPROVED_TARGET_BRANCH' };

  if (typeof r.testProfile !== 'string' || !APPROVED_TEST_PROFILES.includes(r.testProfile)) return { status: 'CONTRACT_REJECTED', errorCode: 'UNAPPROVED_TEST_PROFILE' };
  if (r.testProfile !== spec.testProfile) return { status: 'CONTRACT_REJECTED', errorCode: 'TEST_PROFILE_NOT_APPROVED' };

  if (typeof r.instruction !== 'string' || r.instruction.trim() === '') return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_INSTRUCTION' };
  if (byteLength(r.instruction) > MAX_INSTRUCTION_LENGTH) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_INSTRUCTION' };
  // instruction은 승인된 instruction과 문자 자체로 정확히 연결(일치)해야 한다. SHA256 방식은 채택하지 않음.
  if (r.instruction !== spec.instruction) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_INSTRUCTION' };

  if (!Array.isArray(r.allowedFiles) || r.allowedFiles.length === 0) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_ALLOWED_FILES' };
  if (r.allowedFiles.length > MAX_APPROVED_ALLOWED_FILES) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_ALLOWED_FILES' };

  const seen = new Set();
  const approvedSet = new Set(spec.approvedAllowedFiles);
  for (const f of r.allowedFiles) {
    const err = checkFilePathSecurity(f);
    if (err) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_ALLOWED_FILES' };
    const lf = f.toLowerCase();
    if (seen.has(lf)) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_ALLOWED_FILES' };
    seen.add(lf);
    if (!approvedSet.has(f)) return { status: 'CONTRACT_REJECTED', errorCode: 'UNAPPROVED_FILE_ACCESS' };
  }

  // CONTRACT_VALID은 계약 검증 통과만을 의미하며, 실제 실행 권한 부여는 아니다.
  return {
    status: 'CONTRACT_VALID',
    requestId: r.requestId,
    issueNumber: r.issueNumber,
    targetBranch: r.targetBranch,
    allowedFiles: [...r.allowedFiles],
    testProfile: r.testProfile
  };
}
