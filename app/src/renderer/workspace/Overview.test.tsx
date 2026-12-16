// The agent's inline markdown: links, code, bold, and bare web addresses shown as links.
import { expect, test } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { Inline, inReview, ReviewLane, type Copy } from './Overview';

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

test('a card moves to Review only when its copy holds finished work and its agent is not at it', () => {
  const card = 'Build it (agent). → [plan](plans/build-it.md)';
  const copy: Copy = { name: 'build-it', branch: 'task/build-it', folder: '/x', ahead: 1, behind: 0, dirty: false, plan: 'plans/build-it.md', subject: 's' };
  const moved = (c: Partial<Copy>, state = 'idle', cards = [card]) => inReview([{ ...copy, ...c }], cards, [{ plan: copy.plan, state }]).map(r => r.item);
  expect(moved({})).toEqual([card]);
  expect(moved({}, 'working')).toEqual([]);      // feedback sets it working again: back in Now
  expect(moved({}, 'waiting')).toEqual([]);
  expect(moved({ dirty: true })).toEqual([]);
  expect(moved({ ahead: 0 })).toEqual([]);
  expect(moved({ ahead: 0 }, 'idle', [])).toEqual([undefined]);   // a copy no card stands for is never hidden
});

test('the Review column is there with nothing in it', () => {
  const lane = renderToStaticMarkup(<ReviewLane review={[]} go={() => {}} reload={() => {}} />);
  expect(lane).toContain('<h3>Review<span></span></h3>');
  expect(lane).toContain('Finished work waits here');
});
