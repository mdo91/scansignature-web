import {locales} from '../lib/locale-registry.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getPosts, parsePost, renderPost, contentUnits } from '../lib/posts.mjs';
const source = readFileSync(
  'content/blog/sign-pdf-iphone-without-printing.md',
  'utf8',
);
test('published guides render with prefixed links and valid table of contents', () => {
  const posts = getPosts();
  assert.ok(posts.length >= 6);
  for (const post of posts) {
    const { html, headings } = renderPost(post, '/scansignature-web');
    assert.ok(headings.length);
    assert.ok(!html.includes('src="/mockup/'));
    for (const h of headings) assert.ok(html.includes(`id="${h.id}"`));
    assert.ok(!html.includes('href="/blog/'));
  }
});
test('localized guides are complete and keep links inside their own independent library', () => {
  const englishSlugs = getPosts({ locale: 'en' }).map((post) => post.slug).sort();
  for (const locale of locales.filter(locale=>locale!=='en')) {
    const posts = getPosts({ locale });
    assert.ok(posts.length >= 6);
    for (const post of posts) {
      const { html } = renderPost(post, '/scansignature-web', locale);
      assert.ok(contentUnits(post.body) >= 250, `${locale}/${post.slug} is too short`);
      assert.match(html, new RegExp(`href="/scansignature-web/${locale}/blog/`));
    }
  }
});
test('the photo crop screenshot keeps its intrinsic aspect ratio and deferred loading', () => {
  const png = readFileSync('public/mockup/photos-to-pdf-crop-review.png');
  assert.equal(png.readUInt32BE(16), 590);
  assert.equal(png.readUInt32BE(20), 1279);
  const post = getPosts().find((post) => post.slug === 'turn-photos-into-single-pdf-iphone');
  assert.ok(post);
  const { html } = renderPost(post, '/scansignature-web');
  assert.match(html, /<img src="\/scansignature-web\/mockup\/photos-to-pdf-crop-review\.png"[^>]* width="590" height="1279" loading="lazy" decoding="async"/);
});
test('invalid metadata, dates, HTML, and executable URLs are rejected', () => {
  for (const bad of [
    source.replace('status: "published"', 'status: "unknown"'),
    source.replace('2026-10-19', '2026-02-30'),
    source + '\n<script>alert(1)</script>',
    source + '\n[click](javascript:alert(1))',
  ])
    assert.throws(() => parsePost(bad, 'test-guide.md'));
});
test('draft status is preserved and duplicate headings have unique anchors', () => {
  const draft = parsePost(
    source.replace('status: "published"', 'status: "draft"'),
    'test-guide.md',
  );
  assert.equal(draft.status, 'draft');
  const rendered = renderPost({
    ...draft,
    body: draft.body + '\n## Check\nFirst\n## Check\nSecond',
  });
  assert.ok(rendered.html.includes('id="check-2"'));
});
