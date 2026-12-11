// Read-only crawl of the public templates; excludes authenticated and action routes.
import assert from 'node:assert/strict';
const origin = new URL(process.argv[2] || 'http://127.0.0.1:3307').origin;
const queue = ['/', '/exams', '/guides', '/snap-mock-test', '/snap-exam-pattern', '/snap-syllabus', '/about', '/contact', '/privacy', '/terms', '/calendar'];
const visited = new Set(), failed = [];
const privatePath = /^\/(?:api|auth|account|admin|analysis|analytics-preferences|challenge|challenges|dashboard|exam|forgot-password|guest-signup|incorrect-questions|leaderboard|login|notebook|personalized-mock|planner|register|reset-password|results|tests|ui-check)(?:\/|$)/;
while(queue.length) {
  const path = queue.shift(); if(visited.has(path))continue; visited.add(path);
  assert.ok(visited.size <= 100, 'Unexpected crawl size; review discovered links before continuing.');
  const response = await fetch(origin + path, {signal:AbortSignal.timeout(30000)});
  if(!response.ok){failed.push(`${path}: ${response.status}`);continue;}
  const html = await response.text();
  for(const match of html.matchAll(/<a\b[^>]*href="([^"]+)"/g)) {
    const href = match[1].replace(/&amp;/g,'&');
    if(!href.startsWith('/') || href.startsWith('//'))continue;
    const url = new URL(href,origin);
    if(privatePath.test(url.pathname))continue;
    if(!visited.has(url.pathname))queue.push(url.pathname);
  }
}
assert.deepEqual(failed,[], 'Broken public links');
console.log(`PASS ${visited.size} discovered public destinations; no broken internal links.`);
