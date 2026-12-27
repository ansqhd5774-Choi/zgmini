import test from 'node:test';
import assert from 'node:assert/strict';
import { RELEASE_SOURCES } from '../lib/release-calendar.mjs';
import { MONITORED_CALENDAR_SOURCES } from '../worker/api-connection-health.mjs';
import { RETIRED_PROVIDER_HOSTS } from '../scripts/pc-writer/local-data-alert.mjs';
import { localDatabase } from '../scripts/pc-writer/local-db.mjs';
import { publicFeedStore } from '../worker/public-feed-store.mjs';
import { collectReleaseCalendar } from '../scripts/pc-writer/release-calendar.mjs';

test('usda_nass is retired due to external WAF 403 while usda WASDE remains active', async () => {
  assert.equal(Object.hasOwn(RELEASE_SOURCES, 'usda_nass'), false);
  assert.equal(Object.hasOwn(RELEASE_SOURCES, 'usda'), true);
  assert.equal(MONITORED_CALENDAR_SOURCES.includes('usda_nass'), false);
  assert.equal(MONITORED_CALENDAR_SOURCES.includes('usda'), true);
  assert.equal(RETIRED_PROVIDER_HOSTS.has('www.nass.usda.gov'), true);
  assert.equal(RETIRED_PROVIDER_HOSTS.has('data.nass.usda.gov'), true);

  const core = localDatabase(':memory:');
  const locks = localDatabase(':memory:');
  await publicFeedStore(core).initialize();
  await publicFeedStore(locks).initialize();
  const seen = [];
  const report = await collectReleaseCalendar(core, locks, {
    now: Date.parse('2026-12-27T09:00:00Z'),
    fetchImpl: async (url) => {
      seen.push(String(url));
      return new Response('', { status: 404 });
    },
  });
  assert.equal(seen.some((u) => {
    const h = new URL(u).hostname.toLowerCase();
    return h === 'nass.usda.gov' || h.endsWith('.nass.usda.gov');
  }), false);
  assert.equal(Object.hasOwn(report.sources, 'usda_nass'), false);
  assert.equal(Object.hasOwn(report.sources, 'usda'), true);
  core.close();
  locks.close();
});
