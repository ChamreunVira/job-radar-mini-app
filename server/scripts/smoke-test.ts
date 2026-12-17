/**
 * End-to-end check against a real database: scrape a local fake site, call the HTTP API
 * and send notifications through a fake notifier. Run with `npm run smoke` (needs DATABASE_URL).
 */
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { pool, queryRows } from '../src/db';
import { createApp } from '../src/http/createApp';
import * as jobRepository from '../src/modules/jobs/jobRepository';
import { sendDueNotifications } from '../src/modules/notifications/sendDueNotifications';
import type { Notifier } from '../src/modules/notifications/telegramNotifier';
import { scanSource } from '../src/modules/sources/scanSources';
import * as sourceRepository from '../src/modules/sources/sourceRepository';
import * as userRepository from '../src/modules/users/userRepository';
import type { Job } from '../src/types';

const listingHtml = `<ul>
  <li class="job"><a class="title" href="/jobs/1">Junior Java Developer</a><span class="company">Angkor Pay</span><span class="place">Phnom Penh</span></li>
  <li class="job"><a class="title" href="/jobs/2">Senior DevOps Engineer</a><span class="company">Prek Tech</span><span class="place">Phnom Penh</span></li>
  <li class="job"><a class="title" href="/jobs/3">IT Support, no experience needed</a><span class="company">Tonle Systems</span><span class="place">Siem Reap</span></li>
</ul>`;
const detailHtml = `<div class="body"><p>Duties &amp; Responsibilities</p><ul><li>Build APIs</li></ul><p>How to Apply</p><p>Email: hr@example.com</p></div>`;

const fakeSite = http.createServer((request, response) => {
  if (request.url === '/robots.txt') return void response.end('User-agent: *\nDisallow: /private');
  response.setHeader('Content-Type', 'text/html');
  response.end(request.url === '/jobs' ? listingHtml : detailHtml);
});

async function main() {
  await pool.query('TRUNCATE users, sources, jobs RESTART IDENTITY CASCADE');
  await new Promise<void>((resolve) => fakeSite.listen(0, resolve));
  const siteUrl = `http://localhost:${(fakeSite.address() as AddressInfo).port}`;

  // 1. Scraping: listing + detail pages, classification, deduplication.
  const source = (await sourceRepository.createSource({ name: 'Fake site', kind: 'html', url: `${siteUrl}/jobs` }))!;
  await sourceRepository.updateSource(source.id, {
    selectors: {
      listItem: '.job',
      title: '.title',
      link: '.title',
      company: '.company',
      location: '.place',
      description: '.body',
    },
  });
  const scannableSource = (await sourceRepository.getSource(source.id))!;
  assert.equal(await scanSource(scannableSource), 3);
  assert.equal(await scanSource(scannableSource), 0, 'a second scan must not create duplicates');
  assert.equal((await sourceRepository.getSource(source.id))!.status, 'ok');

  // 2. HTTP API with a real user.
  const server = createApp({ botToken: '123:test', adminTelegramIds: [1], allowDevAuth: true }).listen(0);
  const apiUrl = `http://localhost:${(server.address() as AddressInfo).port}`;
  const call = async (path: string, method = 'GET', body?: unknown, userId = '1') => {
    const response = await fetch(`${apiUrl}${path}`, {
      method,
      headers: { 'Content-Type': 'application/json', 'x-dev-telegram-id': userId },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: response.status, body: response.status === 204 ? null : await response.json() };
  };

  assert.equal((await fetch(`${apiUrl}/api/me`)).status, 401, 'requests without Telegram login are rejected');
  const feed = (await call('/api/jobs')).body as Array<{ id: number; title: string }>;
  assert.deepEqual(
    feed.map((job) => job.title).sort(),
    ['IT Support, no experience needed', 'Junior Java Developer'],
    'senior job is filtered out',
  );

  const detail = (await call(`/api/jobs/${feed.find((job) => job.title.startsWith('Junior'))!.id}`)).body;
  assert.deepEqual(detail.sections.duties, ['Build APIs']);
  assert.equal(detail.originalUrl, `${siteUrl}/jobs/1`);

  assert.equal((await call(`/api/jobs/${detail.id}/saved`, 'PUT')).status, 204);
  assert.equal(((await call('/api/jobs?view=saved')).body as unknown[]).length, 1);
  assert.equal(
    (await call('/api/me/subscription', 'PUT', { locations: ['Siem Reap'] })).body.locations[0],
    'Siem Reap',
  );
  assert.equal(((await call('/api/jobs')).body as unknown[]).length, 1, 'location filter applies');
  assert.equal(
    (await call('/api/me/subscription', 'PUT', { dailyCap: 0 })).status,
    400,
    'invalid settings are rejected',
  );

  assert.equal(
    (await call('/api/sources', 'POST', { url: 'http://localhost/jobs' })).status,
    400,
    'private addresses are rejected',
  );
  assert.equal((await call('/api/sources', 'POST', { url: 't.me/jobs_kh' })).status, 201);
  assert.equal((await call('/api/sources', 'POST', { url: 't.me/jobs_kh' })).status, 409, 'duplicate source');
  assert.equal(
    (await call('/api/sources', 'POST', { url: 't.me/other' }, '2')).status,
    403,
    'non-admins cannot add sources',
  );
  const sources = (await call('/api/sources')).body;
  assert.equal(sources.canManage, true);
  assert.equal(sources.sources[0].newJobsLast24Hours, 3);

  // 3. Notifications: digest is sent once, never twice.
  await userRepository.updateSubscription(1, { locations: [], digestTime: '00:00' });
  const sentDigests: Array<{ chatId: number; jobs: Job[] }> = []; // user 2 (created above) is also due, so we track the chat
  const fakeNotifier: Notifier = {
    sendJob: async () => {},
    sendDigest: async (chatId, jobs) => void sentDigests.push({ chatId, jobs }),
  };
  await sendDueNotifications(fakeNotifier);
  await sendDueNotifications(fakeNotifier);
  const digestsForUserOne = sentDigests.filter((digest) => digest.chatId === 1);
  assert.equal(digestsForUserOne.length, 1, 'the digest is sent once, never twice');
  assert.equal(digestsForUserOne[0].jobs.length, 2);
  assert.equal(
    (await queryRows<{ total: number }>('SELECT count(*)::int AS total FROM deliveries WHERE user_id = 1'))[0].total,
    2,
  );
  assert.equal((await jobRepository.listRecent(new Date(0), 10)).length, 3);

  console.log('Smoke test passed.');
  server.close();
  fakeSite.close();
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
    process.exit();
  }); // also closes the test servers if an assertion failed
