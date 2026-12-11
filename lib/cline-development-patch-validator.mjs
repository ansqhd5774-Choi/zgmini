// Data-only validation of proposed UTF-8 file replacements. No writes or execution.
import { createHash } from 'node:crypto';
import { validateDevelopmentRequest } from './cline-development-request-contract.mjs';
const MAX_FILE_BYTES = 256 * 1024;
const MAX_TOTAL_BYTES = 1024 * 1024;
const digest = text => createHash('sha256').update(text, 'utf8').digest('hex');
const reject = code => ({status: 'PATCH_REJECTED', code});
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const keysEqual = (value, keys) => object(value) && Object.keys(value).length === keys.length && keys.every(k => Object.hasOwn(value, k));
const validText = value => typeof value === 'string' && !value.includes('\u0000') && Buffer.from(value, 'utf8').toString('utf8') === value && Buffer.byteLength(value, 'utf8') <= MAX_FILE_BYTES;

// originals must come from the trusted pinned Git tree, not model output.
// Only existing ordinary UTF-8 files are supported by this initial adapter.
// A valid plan is not permission to write, execute, or publish model-generated code.
export function validateDevelopmentPatch({request, spec, originals, proposal} = {}) {
  const contract = validateDevelopmentRequest(request, spec);
  if (contract.status !== 'CONTRACT_VALID') return reject(contract.errorCode);
  if (!keysEqual(originals, ['sourceSha', 'files']) || originals.sourceSha !== request.sourceSha || !Array.isArray(originals.files)) return reject('INVALID_SOURCE_SNAPSHOT');
  const allowed = new Set(contract.allowedFiles);
  const source = new Map();
  let originalBytes = 0;
  for (const item of originals.files) {
    if (!keysEqual(item, ['path', 'mode', 'content']) || !allowed.has(item.path) || source.has(item.path) || item.mode !== '100644' || !validText(item.content)) return reject('INVALID_SOURCE_FILE');
    originalBytes += Buffer.byteLength(item.content, 'utf8');
    if (originalBytes > MAX_TOTAL_BYTES) return reject('SOURCE_SIZE_LIMIT');
    source.set(item.path, item.content);
  }
  if (source.size !== allowed.size) return reject('SOURCE_FILE_MISSING');
  if (!keysEqual(proposal, ['schema', 'requestId', 'sourceSha', 'changes']) || proposal.schema !== 'ZGMINI_CLINE_PATCH_V1' || proposal.requestId !== request.requestId || proposal.sourceSha !== request.sourceSha || !Array.isArray(proposal.changes) || !proposal.changes.length || proposal.changes.length > source.size) return reject('INVALID_PATCH_ENVELOPE');
  const seen = new Set();
  const changes = [];
  let total = 0;
  for (const item of proposal.changes) {
    if (!keysEqual(item, ['path', 'beforeSha256', 'content'])) return reject('INVALID_PATCH_ITEM');
    if (!source.has(item.path) || seen.has(item.path)) return reject('PATCH_FILE_NOT_APPROVED');
    seen.add(item.path);
    const before = source.get(item.path);
    const beforeSha256 = digest(before);
    if (item.beforeSha256 !== beforeSha256) return reject('PATCH_PREIMAGE_MISMATCH');
    if (!validText(item.content)) return reject('INVALID_PATCH_CONTENT');
    if (before === item.content) return reject('PATCH_NO_CHANGE');
    total += Buffer.byteLength(item.content, 'utf8');
    if (total > MAX_TOTAL_BYTES) return reject('PATCH_SIZE_LIMIT');
    changes.push({path: item.path, beforeSha256, afterSha256: digest(item.content), content: item.content});
  }
  return {status: 'PATCH_VALID', requestId: request.requestId, sourceSha: request.sourceSha, targetBranch: contract.targetBranch, testProfile: contract.testProfile, changes};
}
