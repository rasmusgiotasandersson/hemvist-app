// The agent's inline markdown: links, code, bold, and bare web addresses shown as links.
import { expect, test } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Inline } from './Overview';

const html = (text: string) => renderToStaticMarkup(<Inline text={text} go={() => {}} />);
const a = (url: string) => `<a href="${url.replace(/&/g, '&amp;')}" title="${url.replace(/&/g, '&amp;')}">${url.replace(/&/g, '&amp;')}</a>`;

test('a bare web address becomes a link, without the punctuation that ends its sentence', () => {
  const url = 'https://expo.dev/accounts/example/projects/my-app/builds/00000000-0000-4000-8000-000000000000';
  expect(html(`You can follow it here: ${url}`)).toBe(`You can follow it here: ${a(url)}`);
  expect(html(`Done (see ${url}).`)).toBe(`Done (see ${a(url)}).`);
  expect(html(`Open https://example.com/a?b=1&c=2, then wait.`)).toBe(`Open ${a('https://example.com/a?b=1&c=2')}, then wait.`);
  expect(html('The page https://en.wikipedia.org/wiki/Ark_(ship) says so')).toBe(`The page ${a('https://en.wikipedia.org/wiki/Ark_(ship)')} says so`);
});

test('an address in angle brackets, in a markdown link or in code stays as written there', () => {
  expect(html('See <https://example.com>.')).toBe(`See ${a('https://example.com')}.`);
  expect(html('[the build](https://example.com/b)')).toBe('<a href="https://example.com/b" title="https://example.com/b">the build</a>');
  expect(html('run `curl https://example.com`')).toBe('run <code>curl https://example.com</code>');
});
