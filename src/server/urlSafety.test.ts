import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractArticleContentFromHtml,
  extractGroundedCitationsFromSteps,
  isPrivateOrBlockedIp,
  reconcileGroundedSources,
  validatePublicUrlSyntax,
} from './urlSafety';

test('isPrivateOrBlockedIp blocks loopback, private, link-local, and metadata IPs', () => {
  assert.equal(isPrivateOrBlockedIp('127.0.0.1'), true);
  assert.equal(isPrivateOrBlockedIp('10.0.0.5'), true);
  assert.equal(isPrivateOrBlockedIp('172.16.0.1'), true);
  assert.equal(isPrivateOrBlockedIp('172.31.255.254'), true);
  assert.equal(isPrivateOrBlockedIp('192.168.1.1'), true);
  assert.equal(isPrivateOrBlockedIp('169.254.169.254'), true);
  assert.equal(isPrivateOrBlockedIp('::1'), true);
  assert.equal(isPrivateOrBlockedIp('::ffff:127.0.0.1'), true);
  assert.equal(isPrivateOrBlockedIp('fc00::1'), true);

  assert.equal(isPrivateOrBlockedIp('8.8.8.8'), false);
  assert.equal(isPrivateOrBlockedIp('151.101.1.69'), false);
  assert.equal(isPrivateOrBlockedIp('2606:4700:4700::1111'), false);
});

test('validatePublicUrlSyntax rejects internal hostnames and embedded credentials', () => {
  assert.equal(validatePublicUrlSyntax('http://localhost:3000/api').valid, false);
  assert.equal(validatePublicUrlSyntax('http://metadata.google.internal/computeMetadata').valid, false);
  assert.equal(validatePublicUrlSyntax('https://user:pass@example.com/news').valid, false);
  assert.equal(validatePublicUrlSyntax('http://127.0.0.1:8080').valid, false);
  assert.equal(validatePublicUrlSyntax('https://apnews.com/article/test').valid, true);
});

test('extractArticleContentFromHtml strips scripts/styles and extracts title, date, and prose', () => {
  const html = `
    <html>
      <head>
        <title>City Council Approves Transit Line</title>
        <meta property="article:published_time" content="2026-11-10T09:00:00Z" />
        <script>window.__SECRET__ = "ignore";</script>
      </head>
      <body>
        <nav>Home | About</nav>
        <article>
          <h1>City Council Approves Transit Line</h1>
          <p>The council voted 9-2 on Tuesday to expand regional rail.</p>
        </article>
        <footer>Copyright 2026</footer>
      </body>
    </html>
  `;
  const extracted = extractArticleContentFromHtml(html);
  assert.equal(extracted.title, 'City Council Approves Transit Line');
  assert.equal(extracted.publishedTime, '2026-11-10T09:00:00Z');
  assert.ok(extracted.textContent.includes('The council voted 9-2 on Tuesday'));
  assert.ok(!extracted.textContent.includes('__SECRET__'));
});

test('reconcileGroundedSources filters out ungrounded or hallucinated URLs', () => {
  const citations = extractGroundedCitationsFromSteps([
    {
      type: 'model_output',
      content: [
        {
          type: 'text',
          annotations: [
            { type: 'url_citation', url: 'https://www.reuters.com/fact-check/123', title: 'Reuters Fact Check' },
          ],
        },
      ],
    },
  ]);

  assert.equal(citations.length, 1);

  const reconciled = reconcileGroundedSources(
    [
      {
        title: 'Reuters Report',
        url: 'https://www.reuters.com/fact-check/123',
        publishedAt: '2026-12-01',
        publisher: 'Reuters',
      },
      {
        title: 'Fabricated Source',
        url: 'https://fake-hallucinated-url.example/999',
        publishedAt: '2026-12-01',
        publisher: 'Fake',
      },
    ],
    citations,
  );

  assert.equal(reconciled.length, 1);
  assert.equal(reconciled[0].url, 'https://www.reuters.com/fact-check/123');
});
