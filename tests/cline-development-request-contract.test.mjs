import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateDevelopmentRequest, DEFAULT_TRUSTED_SPEC } from '../lib/cline-development-request-contract.mjs';
const VALID_REQ = Object.freeze({
  schema: 'ZGMINI_CLINE_DEVELOPMENT_REQUEST_V1',
  requestId: 'pc-6568-r1', issueNumber: 6568,
  sourceRepository: 'ansqhd5774-Choi/zgmini',
  sourceSha: '4000000000000000000000000000000000006568',
  targetBranch: 'codex/6568-cline-development-contract-r1',
  operation: 'development-patch',
  allowedFiles: ['lib/cline-development-request-contract.mjs','tests/cline-development-request-contract.test.mjs'],
  testProfile: 'node-focused', instruction: 'test'
});
test('Valid Request', () => {
  const res = validateDevelopmentRequest({ ...VALID_REQ });
  assert.equal(res.status, 'CONTRACT_VALID');
  assert.equal(res.issueNumber, 6568);
});
test('Rejections', () => {
  assert.equal(validateDevelopmentRequest(null).errorCode, 'INVALID_REQUEST_OBJECT');
  assert.equal(validateDevelopmentRequest({ ...VALID_REQ, command: 'ls' }).errorCode, 'COMMAND_FIELD_DENIED');
  assert.equal(validateDevelopmentRequest({ ...VALID_REQ, model: 'gpt' }).errorCode, 'MODEL_PROVIDER_FIELD_DENIED');
  const missing = { ...VALID_REQ }; delete missing.requestId;
  assert.equal(validateDevelopmentRequest(missing).errorCode, 'MISSING_REQUIRED_FIELDS');
  assert.equal(validateDevelopmentRequest({ ...VALID_REQ, extra: 1 }).errorCode, 'INVALID_EXTRA_FIELDS');
  assert.equal(validateDevelopmentRequest({ ...VALID_REQ, schema: 'BAD' }).errorCode, 'INVALID_SCHEMA');
  assert.equal(validateDevelopmentRequest({ ...VALID_REQ, issueNumber: -1 }).errorCode, 'INVALID_ISSUE_NUMBER');
  assert.equal(validateDevelopmentRequest({ ...VALID_REQ, sourceRepository: 'x' }).errorCode, 'INVALID_REPOSITORY');
  assert.equal(validateDevelopmentRequest({ ...VALID_REQ, operation: 'x' }).errorCode, 'INVALID_OPERATION');
  assert.equal(validateDevelopmentRequest({ ...VALID_REQ, sourceSha: 'x' }).errorCode, 'INVALID_SOURCE_SHA');
  assert.equal(validateDevelopmentRequest({ ...VALID_REQ, targetBranch: 'main' }).errorCode, 'MAIN_BRANCH_DENIED');
  assert.equal(validateDevelopmentRequest({ ...VALID_REQ, targetBranch: 'x' }).errorCode, 'UNAPPROVED_TARGET_BRANCH');
  assert.equal(validateDevelopmentRequest({ ...VALID_REQ, testProfile: 'x' }).errorCode, 'UNAPPROVED_TEST_PROFILE');
  assert.equal(validateDevelopmentRequest({ ...VALID_REQ, instruction: '' }).errorCode, 'INVALID_INSTRUCTION');
  assert.equal(validateDevelopmentRequest({ ...VALID_REQ, allowedFiles: [] }).errorCode, 'INVALID_ALLOWED_FILES');
  assert.equal(validateDevelopmentRequest({ ...VALID_REQ, allowedFiles: ['../x'] }).errorCode, 'INVALID_ALLOWED_FILES');
  assert.equal(validateDevelopmentRequest({ ...VALID_REQ, allowedFiles: ['lib/other.mjs'] }).errorCode, 'UNAPPROVED_FILE_ACCESS');
});
