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
import { STALE_404_AUTO_RETIRE_MS, refreshCommunicationAlerts } from '../scripts/pc-writer/local-data-alert.mjs';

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
      [keyFailHttp]: { label: 'new-cdn.example', since: now - 5000, lastSeen: now - 2000, detail: '503' },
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
