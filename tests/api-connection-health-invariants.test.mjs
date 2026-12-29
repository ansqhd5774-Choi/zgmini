import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  API_CONNECTION_SNAPSHOT_MAX_AGE_MS,
  MONITORED_CALENDAR_SOURCES,
  readPublicApiConnectionHealth,
  summarizeApiConnectionHealth,
} from '../worker/api-connection-health.mjs';
import { buildCommunicationStateProjection } from '../scripts/pc-writer/api-connection-health.mjs';
import { RETIRED_PROVIDER_HOSTS, STALE_404_AUTO_RETIRE_MS, RECOVERY_REVERIFY_INTERVAL_MS, dueCollectionRecovery, refreshCommunicationAlerts } from '../scripts/pc-writer/local-data-alert.mjs';
import { RELEASE_SOURCES } from '../lib/release-calendar.mjs';

test('invariant: snapshot TTL must be >= 6 hours to exceed PT3H core scheduler', () => {
  assert.ok(API_CONNECTION_SNAPSHOT_MAX_AGE_MS >= 6 * 60 * 60 * 1000);
});

test('invariant: public API falls back to verified transport counts when functional evidence is incomplete', async () => {
  const now = Date.parse('2026-12-27T08:00:00Z');
  const state = { communicationVersion: 1, communicationSeen: {}, active: {} };
  const projection = buildCommunicationStateProjection(
    state,
    { items: [{ host: 'api.newvendor.example', observedDays: 3, requests: 5 }] },
    now,
  );
  const db = {
    prepare() {
      return {
        bind() {
          return {
            first: async () => ({
              body: JSON.stringify(projection),
              functional_body: JSON.stringify({
                version: 1,
                source: 'PC_FUNCTIONAL_PROVIDER_V1',
                inventoryComplete: false,
                observedAt: new Date(now).toISOString(),
              }),
            }),
          };
        },
      };
    },
  };
  const res = await readPublicApiConnectionHealth(db, now + 3 * 60 * 60 * 1000);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.coverage, 'PARTIAL');
  assert.equal(body.checkedAt, new Date(now).toISOString());
  assert.ok(body.api && body.api.total >= MONITORED_CALENDAR_SOURCES.length);
  assert.equal(body.functional, undefined);
});

test('invariant: dynamic API and HTTP hosts outside fixed 14-item list auto-enroll and pass Worker validation', () => {
  const now = Date.parse('2026-12-27T08:00:00Z');
  const keyOk = 'api.future-provider.example:0123456789abcdef0123456789abcdef';
  const keyFailHttp = 'new-cdn.example:fedcba9876543210fedcba9876543210';
  const state = {
    communicationVersion: 1,
    communicationSeen: {
      [keyOk]: { at: now - 1000, outcome: 'OK' },
      [keyFailHttp]: { at: now - 2000, outcome: 'FAILED' },
      'data.sec.gov:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa': { at: now - 3000, outcome: 'STALE_404_RETIRED' },
    },
    active: {
      [keyFailHttp]: { label: 'new-cdn.example', since: now - 5000, lastSeen: now - 2000, detail: '403' },
    },
  };
  const projection = buildCommunicationStateProjection(
    state,
    { items: [{ host: 'api.future-provider.example', observedDays: 2, requests: 2 }] },
    now,
  );
  assert.equal(projection.api.total, MONITORED_CALENDAR_SOURCES.length + 1);
  assert.equal(projection.api.normal, 1);
  assert.equal(projection.http.failed, 1);
  assert.equal(projection.http.total, 2);
  assert.equal(projection.diagnostics.invalidStateIdentities, 0);

  const workerSummary = summarizeApiConnectionHealth(projection, now);
  assert.equal(workerSummary.status, 'partial');
  assert.equal(workerSummary.api.total, MONITORED_CALENDAR_SOURCES.length + 1);
  assert.equal(JSON.stringify(workerSummary).includes('future-provider'), false);
  assert.equal(JSON.stringify(workerSummary).includes('new-cdn.example'), false);
});

test('invariant: stale 404 on a healthy host auto-retires after 48h while 403/500/network errors never auto-retire', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'zgmini-health-inv-'));
  try {
    const now = Date.parse('2026-12-27T08:00:00Z');
    const old404 = now - STALE_404_AUTO_RETIRE_MS - 60_000;
    const recentOk = now - 60_000;
    const initial = {
      version: 2,
      communicationVersion: 1,
      active: {
        'data.sec.gov:11111111111111111111111111111111': { label: 'data.sec.gov', since: old404, lastSeen: old404, detail: '404' },
        'api.blocked.example:22222222222222222222222222222222': { label: 'api.blocked.example', since: old404, lastSeen: old404, detail: '403' },
        'www.nass.usda.gov:44444444444444444444444444444444': { label: 'www.nass.usda.gov', since: old404, lastSeen: old404, detail: '403' },
        'api.down.example:33333333333333333333333333333333': { label: 'api.down.example', since: old404, lastSeen: old404, detail: '404' },
      },
      communicationSeen: {
        'data.sec.gov:11111111111111111111111111111111': { at: old404, outcome: 'FAILED' },
        'data.sec.gov:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa': { at: recentOk, outcome: 'OK' },
        'api.blocked.example:22222222222222222222222222222222': { at: old404, outcome: 'FAILED' },
        'api.blocked.example:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb': { at: recentOk, outcome: 'OK' },
        'www.nass.usda.gov:44444444444444444444444444444444': { at: old404, outcome: 'FAILED' },
        'api.down.example:33333333333333333333333333333333': { at: old404, outcome: 'FAILED' },
      },
      pending: {},
      functionalAlerts: {
        'www.nass.usda.gov|HTTP|nass-calendar': { host: 'www.nass.usda.gov', method: 'HTTP', role: 'nass-calendar', observedAt: old404, validThrough: now + 86400_000 },
        'api.active.example|API|macro': { host: 'api.active.example', method: 'API', role: 'macro', observedAt: old404, validThrough: now + 86400_000 },
      },
      functionalPending: {
        'www.nass.usda.gov|HTTP|nass-calendar': { host: 'www.nass.usda.gov', count: 2 },
      },
      events: [],
    };
    fs.writeFileSync(path.join(root, 'data-alert-state.json'), JSON.stringify(initial));

    const out = refreshCommunicationAlerts(root, { now, readLog: () => ({ status: 'OBSERVED', lines: [] }), notify: () => {} });
    assert.equal(out.changed, true);
    const saved = JSON.parse(fs.readFileSync(path.join(root, 'data-alert-state.json'), 'utf8'));
    assert.equal('data.sec.gov:11111111111111111111111111111111' in saved.active, false);
    assert.equal(saved.communicationSeen['data.sec.gov:11111111111111111111111111111111'].outcome, 'STALE_404_RETIRED');
    assert.equal('www.nass.usda.gov:44444444444444444444444444444444' in saved.active, false);
    assert.equal(saved.communicationSeen['www.nass.usda.gov:44444444444444444444444444444444'].outcome, 'RETIRED_PROVIDER');
    assert.equal('www.nass.usda.gov|HTTP|nass-calendar' in saved.functionalAlerts, false);
    assert.equal('www.nass.usda.gov|HTTP|nass-calendar' in saved.functionalPending, false);
    assert.equal('api.active.example|API|macro' in saved.functionalAlerts, true);
    assert.equal('api.blocked.example:22222222222222222222222222222222' in saved.active, true);
    assert.equal('api.down.example:33333333333333333333333333333333' in saved.active, true);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('invariant: superseded 404 retires immediately after a strictly newer clean batch (0 FAILED, >=1 OK) on the same host', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'zgmini-health-clean-'));
  try {
    const now = Date.parse('2026-12-27T10:40:00Z');
    const recent404 = now - 600_000;
    const newerClean = now - 60_000;
    const initial = {
      version: 2,
      communicationVersion: 1,
      active: {
        'oui.doleta.gov:11111111111111111111111111111111': { label: 'oui.doleta.gov', since: recent404, lastSeen: recent404, detail: '404' },
        'dirty.example:22222222222222222222222222222222': { label: 'dirty.example', since: recent404, lastSeen: recent404, detail: '404' },
        'data.sec.gov:33333333333333333333333333333333': { label: 'data.sec.gov', since: recent404, lastSeen: recent404, detail: '404' },
        'api.blocked.example:44444444444444444444444444444444': { label: 'api.blocked.example', since: recent404, lastSeen: recent404, detail: '403' },
      },
      communicationSeen: {
        'oui.doleta.gov:11111111111111111111111111111111': { at: recent404, outcome: 'FAILED' },
        'dirty.example:22222222222222222222222222222222': { at: recent404, outcome: 'FAILED' },
        'data.sec.gov:33333333333333333333333333333333': { at: recent404, outcome: 'FAILED' },
        'api.blocked.example:44444444444444444444444444444444': { at: recent404, outcome: 'FAILED' },
      },
      pending: {},
      events: [],
    };
    fs.writeFileSync(path.join(root, 'data-alert-state.json'), JSON.stringify(initial));

    const lines = [
      JSON.stringify({
        at: new Date(newerClean).toISOString(),
        communicationPaths: {
          'oui.doleta.gov': {
            aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa: { requests: 1, statuses: { 200: 1 }, observedAt: newerClean },
            bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb: { requests: 1, statuses: { 200: 1 }, observedAt: newerClean + 500 },
          },
          'dirty.example': {
            cccccccccccccccccccccccccccccccc: { requests: 1, statuses: { 200: 1 }, observedAt: newerClean },
            dddddddddddddddddddddddddddddddd: { requests: 1, statuses: { 404: 1 }, observedAt: newerClean + 100 },
          },
          'api.blocked.example': {
            eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee: { requests: 1, statuses: { 200: 1 }, observedAt: newerClean },
          },
        },
      }),
    ];

    const out = refreshCommunicationAlerts(root, { now, readLog: () => ({ status: 'OBSERVED', lines }), notify: () => {} });
    assert.equal(out.changed, true);
    const saved = JSON.parse(fs.readFileSync(path.join(root, 'data-alert-state.json'), 'utf8'));
    assert.equal('oui.doleta.gov:11111111111111111111111111111111' in saved.active, false);
    assert.equal(saved.communicationSeen['oui.doleta.gov:11111111111111111111111111111111'].outcome, 'STALE_404_RETIRED');
    assert.equal(saved.events.some(e => e.key === 'oui.doleta.gov:11111111111111111111111111111111' && e.status === 'COMMUNICATION_404_CLEAN_BATCH_RETIRED'), true);
    assert.equal('dirty.example:22222222222222222222222222222222' in saved.active, true);
    assert.equal('data.sec.gov:33333333333333333333333333333333' in saved.active, true);
    assert.equal('api.blocked.example:44444444444444444444444444444444' in saved.active, true);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('invariant: deleted dynamic API OK host expires after 14d while FAILED host stays visible', () => {
  const now = Date.parse('2026-12-28T00:00:00Z');
  const staleAt = now - 15 * 24 * 3600_000;
  const freshAt = now - 2 * 3600_000;
  const state = {
    communicationVersion: 1,
    communicationSeen: {
      'api.removed-ok.example:11111111111111111111111111111111': { at: staleAt, outcome: 'OK' },
      'api.active-ok.example:22222222222222222222222222222222': { at: freshAt, outcome: 'OK' },
      'api.stale-fail.example:33333333333333333333333333333333': { at: staleAt, outcome: 'FAILED' },
    },
    active: {
      'api.stale-fail.example:33333333333333333333333333333333': { label: 'api.stale-fail.example', since: staleAt, lastSeen: staleAt, detail: '500' },
    },
  };
  const projection = buildCommunicationStateProjection(state, { items: [] }, now);
  assert.equal(projection.api.total, MONITORED_CALENDAR_SOURCES.length + 2);
  assert.equal(projection.api.normal, 1);
  assert.equal(projection.api.failed, 1);
});

test('invariant: MONITORED_CALENDAR_SOURCES matches RELEASE_SOURCES 1-to-1 and excludes retired hosts', () => {
  const monitored = [...MONITORED_CALENDAR_SOURCES].sort();
  const released = Object.keys(RELEASE_SOURCES).sort();
  assert.deepEqual(monitored, released);
  for (const [id, spec] of Object.entries(RELEASE_SOURCES)) {
    const host = new URL(spec.url).hostname.toLowerCase();
    assert.equal(RETIRED_PROVIDER_HOSTS.has(host), false, `RELEASE_SOURCES.${id} points to retired host ${host}`);
  }
});

test('invariant: worker/ and app/ contain no new unmonitored direct external fetch() calls', () => {
  const repoRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
  const violations = [];
  const walk = (relDir) => {
    const abs = path.join(repoRoot, relDir);
    if (!fs.existsSync(abs)) return;
    for (const entry of fs.readdirSync(abs, { withFileTypes: true })) {
      const rel = path.posix.join(relDir, entry.name);
      if (entry.isDirectory()) {
        walk(rel);
      } else if (/\.(?:mjs|js|ts|tsx)$/.test(entry.name)) {
        const text = fs.readFileSync(path.join(repoRoot, rel), 'utf8');
        const re = /\bfetch\(\s*['"`](https?:\/\/[^'"`]+)['"`]/g;
        let m;
        while ((m = re.exec(text)) !== null) {
          let parsed;
          try { parsed = new URL(m[1]); } catch { continue; }
          const host = parsed.hostname.toLowerCase();
          if (host === 'zgmini.kr' || host.endsWith('.zgmini.kr')) continue;
          const isLegacyBeaIcs = rel === 'worker/data-health.mjs'
            && host === 'www.bea.gov'
            && parsed.pathname === '/news/schedule/ics/online-calendar-subscription.ics';
          if (isLegacyBeaIcs) continue;
          violations.push(`${rel}: ${m[1]}`);
        }
      }
    }
  };
  walk('worker');
  walk('app');
  assert.deepEqual(violations, []);
});

test('invariant: monthly/quarterly host transient 503 stays advisory for 24h and escalates after 24h', () => {
  const now = Date.parse('2026-12-29T02:00:00Z');
  const routeKey = 'apps.bea.gov:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
  const roster = { items: [{ host: 'apps.bea.gov', observedDays: 3, requests: 6 }] };

  const at9h = now - 9 * 3600_000;
  const s9h = {
    communicationVersion: 1,
    communicationSeen: { [routeKey]: { at: at9h, outcome: 'FAILED' } },
    active: { [routeKey]: { label: 'apps.bea.gov', since: at9h, lastSeen: at9h, detail: '503' } },
  };
  const p9h = buildCommunicationStateProjection(s9h, roster, now);
  assert.equal(p9h.http.failed, 0);
  assert.equal(p9h.http.normal, 1);
  assert.equal(p9h.api.failed, 0);
  assert.equal(p9h.diagnostics.transientWarnings.length, 1);
  assert.equal(p9h.diagnostics.transientWarnings[0].host, 'apps.bea.gov');

  const at25h = now - 25 * 3600_000;
  const s25h = {
    communicationVersion: 1,
    communicationSeen: { [routeKey]: { at: at25h, outcome: 'FAILED' } },
    active: { [routeKey]: { label: 'apps.bea.gov', since: at25h, lastSeen: at25h, detail: '503' } },
  };
  const p25h = buildCommunicationStateProjection(s25h, roster, now);
  assert.equal(p25h.http.failed, 1);
  assert.equal(p25h.status, 'partial');
});

test('invariant: daily host transient 503 stays advisory for 6h and escalates after 6h', () => {
  const now = Date.parse('2026-12-29T02:00:00Z');
  const routeKey = 'api.stlouisfed.org:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb';
  const roster = { items: [{ host: 'api.stlouisfed.org', observedDays: 5, requests: 20 }] };

  const at3h = now - 3 * 3600_000;
  const s3h = {
    communicationVersion: 1,
    communicationSeen: { [routeKey]: { at: at3h, outcome: 'FAILED' } },
    active: { [routeKey]: { label: 'api.stlouisfed.org', since: at3h, lastSeen: at3h, detail: '503' } },
  };
  const p3h = buildCommunicationStateProjection(s3h, roster, now);
  assert.equal(p3h.http.failed, 0);
  assert.equal(p3h.diagnostics.transientWarnings.length, 1);
  assert.equal(p3h.diagnostics.transientWarnings[0].host, 'api.stlouisfed.org');

  const at7h = now - 7 * 3600_000;
  const s7h = {
    communicationVersion: 1,
    communicationSeen: { [routeKey]: { at: at7h, outcome: 'FAILED' } },
    active: { [routeKey]: { label: 'api.stlouisfed.org', since: at7h, lastSeen: at7h, detail: '503' } },
  };
  const p7h = buildCommunicationStateProjection(s7h, roster, now);
  assert.equal(p7h.http.failed, 1);
  assert.equal(p7h.status, 'partial');
});

test('invariant: permanent error codes (401/403/400/404) fail immediately even on monthly hosts', () => {
  const now = Date.parse('2026-12-29T02:00:00Z');
  const routeKey = 'apps.bea.gov:cccccccccccccccccccccccccccccccc';
  const roster = { items: [{ host: 'apps.bea.gov', observedDays: 3, requests: 6 }] };
  for (const code of ['401', '403', '400', '404']) {
    const at = now - 1000;
    const state = {
      communicationVersion: 1,
      communicationSeen: { [routeKey]: { at, outcome: 'FAILED' } },
      active: { [routeKey]: { label: 'apps.bea.gov', since: at, lastSeen: at, detail: code } },
    };
    const p = buildCommunicationStateProjection(state, roster, now);
    assert.equal(p.http.failed, 1, `code ${code} must fail immediately`);
    assert.equal(p.status, 'partial', `code ${code} must mark partial`);
  }
});

test('invariant: dueCollectionRecovery prioritizes recoveryActive jobs every 150m without waiting for round-robin', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'zgmini-rec-pri-'));
  try {
    const now = Date.parse('2026-12-29T02:00:00Z');
    const stale = now - RECOVERY_REVERIFY_INTERVAL_MS - 60_000;
    const state = {
      version: 2,
      communicationVersion: 1,
      active: {},
      pending: {},
      recoveryActive: {
        consumption: { since: stale, lastSeen: stale },
      },
      communicationSeen: {},
      events: [],
    };
    fs.writeFileSync(path.join(root, 'data-alert-state.json'), JSON.stringify(state));
    assert.equal(dueCollectionRecovery(root, now), 'consumption');

    state.recoveryActive.consumption.lastSeen = now - 60_000;
    fs.writeFileSync(path.join(root, 'data-alert-state.json'), JSON.stringify(state));
    assert.equal(dueCollectionRecovery(root, now), null);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
