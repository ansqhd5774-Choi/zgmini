import {createHash} from 'node:crypto';
import {resolveCompanyRpoConfig} from './company-rpo-config.mjs';
import {companyRpoNamespace} from '../../lib/company-rpo-public.mjs';

// Pure contract validation only.
// Neither caller-supplied hashes nor this result authenticate approval.
// The protected control-plane admission must independently verify
// approval provenance before any Writer integration.

export const RPO_APPROVAL_SCHEMA =
  'ZGMINI_COMPANY_RPO_SCOPE_APPROVAL_V1';

const SHA40 = /^[a-f0-9]{40}$/;
const SHA256 = /^[a-f0-9]{64}$/;

const digest = bytes =>
  createHash('sha256').update(bytes).digest('hex');

const deny = status => ({
  status,
  matchedScope: [],
  publicationAllowed: false
});

const exact = (o, keys) =>
  o !== null &&
  typeof o === 'object' &&
  !Array.isArray(o) &&
  Object.keys(o).length === keys.length &&
  keys.every(k => Object.hasOwn(o,k));

const fields = [
  'securityKey','issuerKey','cik','ticker','exchange'
];

// Reject ambiguous JSON before returning its parsed value.
// Bounded nesting and strict syntax; no external dependencies.
function parseUnambiguousJson(raw) {
  const parsed = JSON.parse(raw);
  let pos = 0;

  function fail() {
    throw Error('AMBIGUOUS_OR_INVALID_JSON');
  }

  function ws() {
    while (pos < raw.length &&
      /[ \t\r\n]/.test(raw[pos])) pos++;
  }

  function take(ch) {
    ws();
    if (raw[pos] !== ch) fail();
    pos++;
  }

  function string() {
    ws();
    if (raw[pos] !== '"') fail();

    const start = pos++;

    while (pos < raw.length) {
      const ch = raw[pos++];

      if (ch === '\\') {
        if (pos >= raw.length) fail();
        pos++;
        continue;
      }

      if (ch === '"') {
        return JSON.parse(raw.slice(start,pos));
      }
    }

    fail();
  }

  function value(depth) {
    if (depth > 64) fail();

    ws();

    if (raw[pos] === '{') {
      pos++;
      ws();

      const seen = new Set();

      if (raw[pos] === '}') {
        pos++;
        return;
      }

      while (true) {
        const key = string();

        if (seen.has(key)) fail();

        seen.add(key);
        take(':');
        value(depth+1);
        ws();

        if (raw[pos] === '}') {
          pos++;
          return;
        }

        take(',');
      }
    }

    if (raw[pos] === '[') {
      pos++;
      ws();

      if (raw[pos] === ']') {
        pos++;
        return;
      }

      while (true) {
        value(depth+1);
        ws();

        if (raw[pos] === ']') {
          pos++;
          return;
        }

        take(',');
      }
    }

    if (raw[pos] === '"') {
      string();
      return;
    }

    const start = pos;

    while (pos < raw.length &&
      !/[ \t\r\n,\]}]/.test(raw[pos])) {
      pos++;
    }

    if (pos === start) fail();

    JSON.parse(raw.slice(start,pos));
  }

  value(0);
  ws();

  if (pos !== raw.length) fail();

  return parsed;
}

function scopeKey(identity) {
  return JSON.stringify([
    ...fields.map(f => identity[f]),
    companyRpoNamespace(identity).key
  ]);
}

export function validateCompanyRpoApprovalContract({
  config,
  manifestBytes,
  expectedManifestSha256,
  runningSourceSha
} = {}) {
  try {
    const configured = resolveCompanyRpoConfig(config);

    if (configured.status !== 'CONFIGURED_SCOPE')
      return deny(configured.status);

    if (!Buffer.isBuffer(manifestBytes) ||
        manifestBytes.length === 0 ||
        manifestBytes.length > 2097152)
      return deny('MANIFEST_REQUIRED');

    if (typeof expectedManifestSha256 !== 'string' ||
        !SHA256.test(expectedManifestSha256) ||
        digest(manifestBytes) !== expectedManifestSha256)
      return deny('MANIFEST_HASH_MISMATCH');

    let manifest;

    try {
      const raw = new TextDecoder(
        'utf-8',{fatal:true,ignoreBOM:true}
      ).decode(manifestBytes);
      manifest = parseUnambiguousJson(raw);
    } catch {
      return deny('INVALID_MANIFEST');
    }

    if (!exact(manifest,[
      'schema','scope','sourceSha','approvedPublication'
    ]) ||
        manifest.schema !== RPO_APPROVAL_SCHEMA ||
        manifest.scope !== 'COMPANY_RPO_STORED_PUBLICATION' ||
        typeof manifest.sourceSha !== 'string' ||
        !SHA40.test(manifest.sourceSha))
      return deny('INVALID_MANIFEST');

    if (typeof runningSourceSha !== 'string' ||
        !SHA40.test(runningSourceSha) ||
        runningSourceSha !== manifest.sourceSha)
      return deny('SOURCE_MISMATCH');

    const approved = resolveCompanyRpoConfig({
      companyRpoPublication:true,
      companyRpoApprovedPublication:
        manifest.approvedPublication
    });

    if (approved.status !== 'CONFIGURED_SCOPE')
      return deny('INVALID_MANIFEST_SCOPE');

    const approvedKeys = new Set(
      approved.approvedPublication.map(scopeKey)
    );

    const configuredKeys = new Set(
      configured.approvedPublication.map(scopeKey)
    );

    if (approvedKeys.size !==
          approved.approvedPublication.length ||
        configuredKeys.size !==
          configured.approvedPublication.length)
      return deny('DUPLICATE_SCOPE');

    if (approvedKeys.size !== configuredKeys.size ||
        [...configuredKeys].some(k => !approvedKeys.has(k)))
      return deny('SCOPE_MISMATCH');

    return {
      status:'CONTRACT_MATCHED',
      matchedScope:configured.approvedPublication,
      manifestSha256:expectedManifestSha256,
      sourceSha:runningSourceSha,
      publicationAllowed:false
    };
  } catch {
    return deny('INVALID_APPROVAL_INPUT');
  }
}