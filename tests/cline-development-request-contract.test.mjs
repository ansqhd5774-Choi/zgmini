import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateDevelopmentRequest } from '../lib/cline-development-request-contract.mjs';

const APPROVED_SPEC = Object.freeze({
  sourceRepository: 'ansqhd5774-Choi/zgmini',
  operation: 'development-patch',
  targetBranch: 'codex/6568-cline-development-contract-r1',
  approvedAllowedFiles: Object.freeze([
    'lib/cline-development-request-contract.mjs',
    'tests/cline-development-request-contract.test.mjs'
  ]),
  instruction: 'test',
  sourceSha: '4000000000000000000000000000000000006568',
  requestId: 'pc-6568-r1',
  issueNumber: 6568,
  testProfile: 'node-focused'
});

const VALID_REQ = Object.freeze({
  schema: 'ZGMINI_CLINE_DEVELOPMENT_REQUEST_V1',
  requestId: 'pc-6568-r1',
  issueNumber: 6568,
  sourceRepository: 'ansqhd5774-Choi/zgmini',
  sourceSha: '4000000000000000000000000000000000006568',
  targetBranch: 'codex/6568-cline-development-contract-r1',
  operation: 'development-patch',
  allowedFiles: ['lib/cline-development-request-contract.mjs', 'tests/cline-development-request-contract.test.mjs'],
  testProfile: 'node-focused',
  instruction: 'test'
});

function assertRejected(res, errorCode) {
  assert.equal(res.status, 'CONTRACT_REJECTED');
  assert.equal(res.errorCode, errorCode);
}
test('Valid Request with approved spec', () => {
  const res = validateDevelopmentRequest({ ...VALID_REQ }, { ...APPROVED_SPEC });
  assert.equal(res.status, 'CONTRACT_VALID');
  assert.equal(res.requestId, 'pc-6568-r1');
  assert.equal(res.issueNumber, 6568);
  assert.equal(res.targetBranch, 'codex/6568-cline-development-contract-r1');
  assert.equal(res.testProfile, 'node-focused');
});

test('Approved allowedFiles subset is valid', () => {
  const res = validateDevelopmentRequest({ ...VALID_REQ, allowedFiles: ['lib/cline-development-request-contract.mjs'] }, { ...APPROVED_SPEC });
  assert.equal(res.status, 'CONTRACT_VALID');
  assert.deepEqual(res.allowedFiles, ['lib/cline-development-request-contract.mjs']);
});

test('Request and spec input immutability', () => {
  const reqSnapshot = JSON.stringify({ ...VALID_REQ });
  const specSnapshot = JSON.stringify({ ...APPROVED_SPEC });
  validateDevelopmentRequest({ ...VALID_REQ }, { ...APPROVED_SPEC });
  assert.equal(JSON.stringify({ ...VALID_REQ }), reqSnapshot);
  assert.equal(JSON.stringify({ ...APPROVED_SPEC }), specSnapshot);
});

test('Result allowedFiles is independent of input array', () => {
  const req = { ...VALID_REQ, allowedFiles: [...VALID_REQ.allowedFiles] };
  const res = validateDevelopmentRequest(req, { ...APPROVED_SPEC });
  assert.equal(res.status, 'CONTRACT_VALID');
  assert.notEqual(res.allowedFiles, req.allowedFiles);
  res.allowedFiles.push('lib/injected.mjs');
  assert.equal(req.allowedFiles.length, 2);
});

test('Reject: 승인 명세 누락 (undefined)', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ }), 'MISSING_APPROVAL_SPEC');
});

test('Reject: 승인 명세 null', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ }, null), 'MISSING_APPROVAL_SPEC');
});

test('Reject: 승인 명세 필수 필드 누락', () => {
  const spec = { ...APPROVED_SPEC };
  delete spec.sourceRepository;
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ }, spec), 'INVALID_SPEC');
});

test('Reject: 승인 명세 추가 필드', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ }, { ...APPROVED_SPEC, extra: 1 }), 'INVALID_SPEC');
});

test('Reject: 승인 파일 목록 자료형 오류', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, allowedFiles: 'lib/cline-development-request-contract.mjs' }, { ...APPROVED_SPEC }), 'INVALID_ALLOWED_FILES');
});

test('Reject: 정상 형식이지만 승인 SHA와 다른 요청', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, sourceSha: '0000000000000000000000000000000000000000' }, { ...APPROVED_SPEC }), 'INVALID_SOURCE_SHA');
});

test('Reject: requestId 불일치', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, requestId: 'other-id' }, { ...APPROVED_SPEC }), 'INVALID_REQUEST_ID');
});

test('Reject: issueNumber 불일치', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, issueNumber: 9999 }, { ...APPROVED_SPEC }), 'INVALID_ISSUE_NUMBER');
});

test('Reject: 저장소 불일치', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, sourceRepository: 'other/repo' }, { ...APPROVED_SPEC }), 'INVALID_REPOSITORY');
});

test('Reject: operation 불일치', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, operation: 'other-op' }, { ...APPROVED_SPEC }), 'INVALID_OPERATION');
});
test('Reject: testProfile 불일치', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, testProfile: 'unknown-profile' }, { ...APPROVED_SPEC }), 'UNAPPROVED_TEST_PROFILE');
});

test('Reject: instruction 불일치', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, instruction: 'other-instruction' }, { ...APPROVED_SPEC }), 'INVALID_INSTRUCTION');
});

test('Reject: main 대상 브랜치', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, targetBranch: 'main' }, { ...APPROVED_SPEC }), 'MAIN_BRANCH_DENIED');
});

test('Reject: master 대상 브랜치', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, targetBranch: 'master' }, { ...APPROVED_SPEC }), 'MAIN_BRANCH_DENIED');
});

test('Reject: 승인되지 않은 개발 브랜치', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, targetBranch: 'codex/unapproved-branch' }, { ...APPROVED_SPEC }), 'UNAPPROVED_TARGET_BRANCH');
});

test('Reject: 위험한 Git ref', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, targetBranch: 'refs/heads/main' }, { ...APPROVED_SPEC }), 'INVALID_TARGET_BRANCH');
});

test('Reject: 승인되지 않은 파일', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, allowedFiles: ['lib/other.mjs'] }, { ...APPROVED_SPEC }), 'UNAPPROVED_FILE_ACCESS');
});

test('Reject: 대소문자 불일치 및 중복', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, allowedFiles: ['lib/cline-development-request-contract.mjs', 'LIB/CLINE-DEVELOPMENT-REQUEST-CONTRACT.MJS'] }, { ...APPROVED_SPEC }), 'INVALID_ALLOWED_FILES');
});

test('Reject: 절대 경로', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, allowedFiles: ['/etc/passwd'] }, { ...APPROVED_SPEC }), 'INVALID_ALLOWED_FILES');
});

test('Reject: UNC 경로', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, allowedFiles: ['//server/share/x.mjs'] }, { ...APPROVED_SPEC }), 'INVALID_ALLOWED_FILES');
});

test('Reject: 역슬래시', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, allowedFiles: ['lib\\x.mjs'] }, { ...APPROVED_SPEC }), 'INVALID_ALLOWED_FILES');
});

test('Reject: 상위 경로 이동', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, allowedFiles: ['../x.mjs'] }, { ...APPROVED_SPEC }), 'INVALID_ALLOWED_FILES');
});

test('Reject: .git 접근', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, allowedFiles: ['.git/config'] }, { ...APPROVED_SPEC }), 'INVALID_ALLOWED_FILES');
});

test('Reject: Windows ADS', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, allowedFiles: ['lib/cline-development-request-contract.mjs:stream'] }, { ...APPROVED_SPEC }), 'INVALID_ALLOWED_FILES');
});

test('Reject: Windows 예약 이름', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, allowedFiles: ['CON'] }, { ...APPROVED_SPEC }), 'INVALID_ALLOWED_FILES');
});

test('Reject: 경로 끝 공백 및 마침표', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, allowedFiles: ['lib/cline-development-request-contract.mjs.'] }, { ...APPROVED_SPEC }), 'INVALID_ALLOWED_FILES');
});

test('Reject: 제어문자', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, allowedFiles: ['lib/\u0001x.mjs'] }, { ...APPROVED_SPEC }), 'INVALID_ALLOWED_FILES');
});

test('Reject: 위험한 승인 파일 목록', () => {
  const spec = { ...APPROVED_SPEC, approvedAllowedFiles: ['../x.mjs'] };
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, allowedFiles: ['../x.mjs'] }, spec), 'INVALID_SPEC');
});

test('Reject: 허용 파일 개수 초과', () => {
  const spec = { ...APPROVED_SPEC, approvedAllowedFiles: Object.freeze(Array.from({ length: 65 }, (_, i) => `lib/file${i}.mjs`)) };
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ }, spec), 'INVALID_SPEC');
});

test('Reject: instruction 크기 초과 (16,385 바이트)', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, instruction: 'x'.repeat(16385) }, { ...APPROVED_SPEC }), 'INVALID_INSTRUCTION');
});

test('Reject: requestId 길이 초과', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, requestId: 'a'.repeat(129) }, { ...APPROVED_SPEC }), 'INVALID_REQUEST_ID');
});

test('Reject: 안전한 정수 범위를 벗어난 issueNumber', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, issueNumber: Number.MAX_SAFE_INTEGER + 1 }, { ...APPROVED_SPEC }), 'INVALID_ISSUE_NUMBER');
});

test('Reject: 임의 명령 필드', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, command: 'ls' }, { ...APPROVED_SPEC }), 'COMMAND_FIELD_DENIED');
});

test('Reject: 모델 변경 필드', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, model: 'gpt' }, { ...APPROVED_SPEC }), 'MODEL_PROVIDER_FIELD_DENIED');
});

test('Reject: 추가 요청 필드', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, extra: 1 }, { ...APPROVED_SPEC }), 'INVALID_EXTRA_FIELDS');
});

test('Reject: 필수 요청 필드 누락', () => {
  const req = { ...VALID_REQ };
  delete req.requestId;
  assertRejected(validateDevelopmentRequest(req, { ...APPROVED_SPEC }), 'MISSING_REQUIRED_FIELDS');
});
test('Accept: 다른 유효한 테스트 프로필 (unit-focused)', () => {
  const res = validateDevelopmentRequest({ ...VALID_REQ, testProfile: 'unit-focused' }, { ...APPROVED_SPEC, testProfile: 'unit-focused' });
  assert.equal(res.status, 'CONTRACT_VALID');
  assert.equal(res.testProfile, 'unit-focused');
});

test('Reject: 승인 명세 testProfile 누락', () => {
  const spec = { ...APPROVED_SPEC };
  delete spec.testProfile;
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ }, spec), 'INVALID_SPEC');
});

test('Reject: 승인 명세 잘못된 testProfile', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ }, { ...APPROVED_SPEC, testProfile: 'bogus-profile' }), 'INVALID_SPEC');
});

test('Reject: 요청 testProfile이 승인 명세와 불일치', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, testProfile: 'unit-focused' }, { ...APPROVED_SPEC }), 'TEST_PROFILE_NOT_APPROVED');
});

test('Reject: 단일 파일 대소문자 불일치', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, allowedFiles: ['LIB/CLINE-DEVELOPMENT-REQUEST-CONTRACT.MJS'] }, { ...APPROVED_SPEC }), 'UNAPPROVED_FILE_ACCESS');
});

test('Reject: 승인 파일 목록 빈 배열', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ }, { ...APPROVED_SPEC, approvedAllowedFiles: Object.freeze([]) }), 'INVALID_SPEC');
});

test('Reject: 승인 파일 목록 동일 경로 중복', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ }, { ...APPROVED_SPEC, approvedAllowedFiles: Object.freeze(['lib/cline-development-request-contract.mjs', 'lib/cline-development-request-contract.mjs']) }), 'INVALID_SPEC');
});

test('Reject: 승인 파일 목록 대소문자 중복', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ }, { ...APPROVED_SPEC, approvedAllowedFiles: Object.freeze(['lib/x.mjs', 'LIB/X.MJS']) }), 'INVALID_SPEC');
});

test('Reject: 중간 경로 세그먼트 끝 공백', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ }, { ...APPROVED_SPEC, approvedAllowedFiles: Object.freeze(['lib/aux /file.mjs']) }), 'INVALID_SPEC');
});

test('Reject: 중간 경로 세그먼트 끝 마침표', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ }, { ...APPROVED_SPEC, approvedAllowedFiles: Object.freeze(['lib/aux./file.mjs']) }), 'INVALID_SPEC');
});

test('Reject: 중간 경로 세그먼트의 Windows 예약 이름', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ }, { ...APPROVED_SPEC, approvedAllowedFiles: Object.freeze(['CON/sub.mjs']) }), 'INVALID_SPEC');
});

test('Reject: 다중 확장자가 붙은 Windows 예약 이름', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ }, { ...APPROVED_SPEC, approvedAllowedFiles: Object.freeze(['NUL.tar.gz']) }), 'INVALID_SPEC');
});

test('Reject: Windows 금지 문자를 포함한 승인 경로', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ }, { ...APPROVED_SPEC, approvedAllowedFiles: Object.freeze(['lib/\u0001x.mjs']) }), 'INVALID_SPEC');
});

test('Reject: Git 메타데이터 경로 별칭', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ }, { ...APPROVED_SPEC, approvedAllowedFiles: Object.freeze(['lib/.git/config']) }), 'INVALID_SPEC');
});

test('Reject: codex/foo..bar', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ }, { ...APPROVED_SPEC, targetBranch: 'codex/foo..bar' }), 'INVALID_SPEC');
});

test('Reject: codex/foo.lock', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ }, { ...APPROVED_SPEC, targetBranch: 'codex/foo.lock' }), 'INVALID_SPEC');
});

test('Reject: codex/.hidden', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ }, { ...APPROVED_SPEC, targetBranch: 'codex/.hidden' }), 'INVALID_SPEC');
});

test('Reject: codex/foo.', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ }, { ...APPROVED_SPEC, targetBranch: 'codex/foo.' }), 'INVALID_SPEC');
});

test('Reject: 7자리 requestId', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ }, { ...APPROVED_SPEC, requestId: 'abcdefg' }), 'INVALID_SPEC');
});

test('Reject: 81자리 requestId', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ }, { ...APPROVED_SPEC, requestId: 'a'.repeat(81) }), 'INVALID_SPEC');
});

test('Accept: requestId 8자 정상 경계', () => {
  const res = validateDevelopmentRequest({ ...VALID_REQ, requestId: 'abcdefgh' }, { ...APPROVED_SPEC, requestId: 'abcdefgh' });
  assert.equal(res.status, 'CONTRACT_VALID');
});

test('Accept: instruction 16,384 UTF-8 바이트 경계', () => {
  const instruction = 'x'.repeat(16384);
  assert.equal(Buffer.byteLength(instruction, 'utf8'), 16384);
  const res = validateDevelopmentRequest({ ...VALID_REQ, instruction }, { ...APPROVED_SPEC, instruction });
  assert.equal(res.status, 'CONTRACT_VALID');
});

test('Reject: instruction 16,385 UTF-8 바이트 거부', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, instruction: 'x'.repeat(16385) }, { ...APPROVED_SPEC }), 'INVALID_INSTRUCTION');
});

test('Accept: UTF-8 멀티바이트 16,384 바이트 정상', () => {
  const instruction = '가'.repeat(5461) + 'x';
  assert.equal(Buffer.byteLength(instruction, 'utf8'), 16384);
  const res = validateDevelopmentRequest({ ...VALID_REQ, instruction }, { ...APPROVED_SPEC, instruction });
  assert.equal(res.status, 'CONTRACT_VALID');
});

test('Reject: UTF-8 멀티바이트 16,384 바이트 초과', () => {
  assertRejected(validateDevelopmentRequest({ ...VALID_REQ, instruction: '가'.repeat(5462) }, { ...APPROVED_SPEC }), 'INVALID_INSTRUCTION');
});

for (const char of ['<', '>', '"', '|', '?', '*']) {
  test('Reject: Windows forbidden path character ' + char, () => {
    const file = 'lib/x' + char + '.mjs';
    assertRejected(validateDevelopmentRequest({ ...VALID_REQ, allowedFiles: [file] }, { ...APPROVED_SPEC, approvedAllowedFiles: [file] }), 'INVALID_SPEC');
    assertRejected(validateDevelopmentRequest({ ...VALID_REQ, allowedFiles: [file] }, APPROVED_SPEC), 'INVALID_ALLOWED_FILES');
  });
}
