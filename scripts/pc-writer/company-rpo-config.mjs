import {companyRpoNamespace} from '../../lib/company-rpo-public.mjs';

const result = status => ({
  status,
  approvedPublication: []
});

function validIdentity(identity) {
  try {
    companyRpoNamespace(identity);

    const day = identity.asOf;

    return typeof day === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(day) &&
      Number.isFinite(Date.parse(day)) &&
      new Date(day).toISOString().slice(0,10) === day &&
      Array.isArray(identity.sourceSymbols) &&
      identity.sourceSymbols.length > 0 &&
      identity.sourceSymbols.every(
        s => typeof s === 'string' && s.length > 0
      );
  } catch {
    return false;
  }
}

export function resolveCompanyRpoConfig(config) {
  if (config === undefined || config === null)
    return result('DISABLED');

  if (typeof config !== 'object' || Array.isArray(config))
    return result('INVALID_CONFIG');

  if (!Object.hasOwn(config,'companyRpoPublication'))
    return result('DISABLED');

  const enabled = config.companyRpoPublication;

  if (enabled === false)
    return result('DISABLED');

  if (enabled !== true)
    return result('INVALID_CONFIG');

  const approvals = config.companyRpoApprovedPublication;

  if (!Array.isArray(approvals))
    return result('INVALID_CONFIG');

  if (approvals.length === 0)
    return result('NO_APPROVED_SCOPE');

  const seen = new Set();
  const accepted = [];

  for (const identity of approvals) {
    if (!validIdentity(identity))
      return result('INVALID_CONFIG');

    if (seen.has(identity.securityKey))
      return result('INVALID_CONFIG');

    seen.add(identity.securityKey);
    accepted.push({
      ...identity,
      sourceSymbols: [...identity.sourceSymbols]
    });
  }

  // Structural validity is not authenticated approval.
  return {
    status: 'CONFIGURED_SCOPE',
    approvedPublication: accepted
  };
}
