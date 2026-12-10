/** ZGMINI Cline Dev Request Contract (R1) */
export const APPROVED_TEST_PROFILES = Object.freeze(['node-focused','unit-focused','integration-focused']);
export const REQUIRED_FIELDS = Object.freeze(['schema','requestId','issueNumber','sourceRepository','sourceSha','targetBranch','operation','allowedFiles','testProfile','instruction']);
export const FORBIDDEN_COMMAND_FIELDS = Object.freeze(['command','commands','exec','cmd','args','env','script','shell','powershell','bash']);
export const FORBIDDEN_MODEL_FIELDS = Object.freeze(['model','provider','llm','ollama','temperature','top_p']);

const WIN_RESERVED_NAMES = /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$/i;

function checkFilePathSecurity(filePath, approvedSetExact) {
  if (typeof filePath !== 'string' || filePath.trim() === '') return 'INVALID_FILE_PATH_TYPE';
  if (filePath.includes('\\')) return 'INVALID_FILE_PATH_BACKSLASH';
  if (/^[a-zA-Z]:/.test(filePath) || filePath.startsWith('//') || filePath.startsWith('\\\\')) return 'INVALID_FILE_PATH_ABSOLUTE_OR_UNC';
  if (filePath.startsWith('/')) return 'INVALID_FILE_PATH_ABSOLUTE';
  if (/[\x00-\x1F\x7F]/.test(filePath)) return 'INVALID_FILE_PATH_CONTROL_CHARS';
  if (/[<>:"|?*]/.test(filePath)) return 'INVALID_FILE_PATH_FORBIDDEN_CHARS';
  
  const segs = filePath.split('/');
  if (segs.includes('..') || segs.includes('.')) return 'INVALID_FILE_PATH_TRAVERSAL';
  if (segs.some(s => s === '')) return 'INVALID_FILE_PATH_EMPTY_SEGMENT';
  
  for (const seg of segs) {
    if (seg.endsWith(' ') || seg.endsWith('.')) return 'INVALID_FILE_PATH_SEGMENT_TRAILING_SPACE_OR_DOT';
    const baseName = seg.split('.')[0];
    if (WIN_RESERVED_NAMES.test(seg) || WIN_RESERVED_NAMES.test(baseName)) return 'INVALID_FILE_PATH_RESERVED_NAME';
  }

  const lp = filePath.toLowerCase();
  if (lp === '.git' || lp.startsWith('.git/') || lp.includes('/.git/') || lp.endsWith('/.git')) return 'INVALID_FILE_PATH_DOT_GIT';

  if (approvedSetExact) {
    if (!approvedSetExact.has(filePath)) return 'UNAPPROVED_FILE_ACCESS_CASE_MISMATCH';
  }

  return null;
}

export function validateDevelopmentRequest(request, spec) {
  if (!spec || typeof spec !== 'object' || Array.isArray(spec)) {
    return { status: 'CONTRACT_REJECTED', errorCode: 'TRUSTED_SPEC_REQUIRED' };
  }

  const requiredSpecFields = ['requestId', 'issueNumber', 'sourceRepository', 'sourceSha', 'targetBranch', 'operation', 'approvedAllowedFiles', 'testProfile'];
  for (const f of requiredSpecFields) {
    if (!Object.hasOwn(spec, f) || spec[f] === undefined || spec[f] === null) {
      return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_TRUSTED_SPEC' };
    }
  }

  if (typeof spec.requestId !== 'string' || !spec.requestId.trim()) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_TRUSTED_SPEC' };
  if (typeof spec.issueNumber !== 'number' || !Number.isInteger(spec.issueNumber) || spec.issueNumber <= 0) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_TRUSTED_SPEC' };
  if (typeof spec.sourceRepository !== 'string' || !spec.sourceRepository.trim()) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_TRUSTED_SPEC' };
  if (typeof spec.sourceSha !== 'string' || !/^[0-9a-f]{40}$/.test(spec.sourceSha)) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_TRUSTED_SPEC' };
  if (typeof spec.targetBranch !== 'string' || !spec.targetBranch.trim()) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_TRUSTED_SPEC' };
  if (typeof spec.operation !== 'string' || !spec.operation.trim()) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_TRUSTED_SPEC' };
  if (!Array.isArray(spec.approvedAllowedFiles) || spec.approvedAllowedFiles.length === 0) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_TRUSTED_SPEC' };
  if (typeof spec.testProfile !== 'string' || !APPROVED_TEST_PROFILES.includes(spec.testProfile)) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_TRUSTED_SPEC' };

  const approvedExactSet = new Set(spec.approvedAllowedFiles);
  if (approvedExactSet.size !== spec.approvedAllowedFiles.length) {
    return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_TRUSTED_SPEC' };
  }

  const approvedLcMap = new Map();
  for (const f of spec.approvedAllowedFiles) {
    const err = checkFilePathSecurity(f, null);
    if (err) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_TRUSTED_SPEC' };
    const lc = f.toLowerCase();
    if (approvedLcMap.has(lc)) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_TRUSTED_SPEC' };
    approvedLcMap.set(lc, f);
  }

  if (!request || typeof request !== 'object' || Array.isArray(request)) {
    return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_REQUEST_OBJECT' };
  }

  const r = request;
  for (const f of FORBIDDEN_COMMAND_FIELDS) {
    if (Object.hasOwn(r, f)) return { status: 'CONTRACT_REJECTED', errorCode: 'COMMAND_FIELD_DENIED' };
  }
  for (const f of FORBIDDEN_MODEL_FIELDS) {
    if (Object.hasOwn(r, f)) return { status: 'CONTRACT_REJECTED', errorCode: 'MODEL_PROVIDER_FIELD_DENIED' };
  }

  const missing = REQUIRED_FIELDS.filter(f => !Object.hasOwn(r, f));
  if (missing.length > 0) return { status: 'CONTRACT_REJECTED', errorCode: 'MISSING_REQUIRED_FIELDS' };

  const allowedSet = new Set(REQUIRED_FIELDS);
  if (Object.keys(r).some(k => !allowedSet.has(k))) {
    return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_EXTRA_FIELDS' };
  }

  if (r.schema !== 'ZGMINI_CLINE_DEVELOPMENT_REQUEST_V1') {
    return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_SCHEMA' };
  }

  if (typeof r.requestId !== 'string' || r.requestId.length < 8 || r.requestId.length > 80 || !/^[a-zA-Z0-9_-]+$/.test(r.requestId)) {
    return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_REQUEST_ID' };
  }

  if (typeof r.issueNumber !== 'number' || !Number.isInteger(r.issueNumber) || r.issueNumber <= 0 || !Number.isSafeInteger(r.issueNumber)) {
    return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_ISSUE_NUMBER' };
  }

  if (r.requestId !== spec.requestId) return { status: 'CONTRACT_REJECTED', errorCode: 'REQUEST_ID_NOT_APPROVED' };
  if (r.issueNumber !== spec.issueNumber) return { status: 'CONTRACT_REJECTED', errorCode: 'ISSUE_NUMBER_NOT_APPROVED' };
  if (r.sourceRepository !== spec.sourceRepository) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_REPOSITORY' };
  if (r.operation !== spec.operation) return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_OPERATION' };

  if (typeof r.sourceSha !== 'string' || !/^[0-9a-f]{40}$/.test(r.sourceSha)) {
    return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_SOURCE_SHA' };
  }
  if (r.sourceSha !== spec.sourceSha) {
    return { status: 'CONTRACT_REJECTED', errorCode: 'SOURCE_SHA_NOT_APPROVED' };
  }

  if (typeof r.targetBranch !== 'string') {
    return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_TARGET_BRANCH' };
  }
  const nb = r.targetBranch.trim().toLowerCase();
  if (nb === 'main' || nb === 'master' || nb.startsWith('refs/heads/main')) {
    return { status: 'CONTRACT_REJECTED', errorCode: 'MAIN_BRANCH_DENIED' };
  }
  if (r.targetBranch !== spec.targetBranch) {
    return { status: 'CONTRACT_REJECTED', errorCode: 'UNAPPROVED_TARGET_BRANCH' };
  }

  if (typeof r.testProfile !== 'string' || !APPROVED_TEST_PROFILES.includes(r.testProfile)) {
    return { status: 'CONTRACT_REJECTED', errorCode: 'UNAPPROVED_TEST_PROFILE' };
  }
  if (r.testProfile !== spec.testProfile) {
    return { status: 'CONTRACT_REJECTED', errorCode: 'TEST_PROFILE_NOT_APPROVED' };
  }

  if (typeof r.instruction !== 'string') {
    return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_INSTRUCTION' };
  }
  const trimmedInstruction = r.instruction.trim();
  if (trimmedInstruction === '') {
    return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_INSTRUCTION' };
  }
  const instructionBytes = new TextEncoder().encode(r.instruction);
  if (instructionBytes.length > 16384) {
    return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_INSTRUCTION_SIZE' };
  }

  if (!Array.isArray(r.allowedFiles) || r.allowedFiles.length === 0) {
    return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_ALLOWED_FILES' };
  }
  if (r.allowedFiles.length > 64) {
    return { status: 'CONTRACT_REJECTED', errorCode: 'TOO_MANY_ALLOWED_FILES' };
  }

  const seenLc = new Set();
  const validAllowedFiles = [];
  for (const f of r.allowedFiles) {
    const err = checkFilePathSecurity(f, approvedExactSet);
    if (err) {
      if (err === 'UNAPPROVED_FILE_ACCESS_CASE_MISMATCH') {
        return { status: 'CONTRACT_REJECTED', errorCode: 'UNAPPROVED_FILE_ACCESS' };
      }
      return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_ALLOWED_FILES' };
    }
    const lc = f.toLowerCase();
    if (seenLc.has(lc)) {
      return { status: 'CONTRACT_REJECTED', errorCode: 'INVALID_ALLOWED_FILES' };
    }
    seenLc.add(lc);

    const approvedOriginal = approvedLcMap.get(lc);
    if (!approvedOriginal) {
      return { status: 'CONTRACT_REJECTED', errorCode: 'UNAPPROVED_FILE_ACCESS' };
    }
    validAllowedFiles.push(approvedOriginal);
  }

  return {
    status: 'CONTRACT_VALID',
    requestId: r.requestId,
    issueNumber: r.issueNumber,
    targetBranch: r.targetBranch,
    allowedFiles: validAllowedFiles,
    testProfile: r.testProfile
  };
}
