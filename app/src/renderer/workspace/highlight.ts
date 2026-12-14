// highlight.js with the languages the app bundles, for code blocks in conversations and plan pages. (The editor registers
// the same languages for files in workspace.ts; the registry is shared.)
import hljs from 'highlight.js/lib/core';
import python from 'highlight.js/lib/languages/python';
import bash from 'highlight.js/lib/languages/bash';
import javascript from 'highlight.js/lib/languages/javascript';
import typescript from 'highlight.js/lib/languages/typescript';
import json from 'highlight.js/lib/languages/json';
import yaml from 'highlight.js/lib/languages/yaml';
import ini from 'highlight.js/lib/languages/ini';
import xml from 'highlight.js/lib/languages/xml';
import css from 'highlight.js/lib/languages/css';
import markdown from 'highlight.js/lib/languages/markdown';
import sql from 'highlight.js/lib/languages/sql';
import diff from 'highlight.js/lib/languages/diff';
import makefile from 'highlight.js/lib/languages/makefile';
import dockerfile from 'highlight.js/lib/languages/dockerfile';

const LANGS = { python, bash, javascript, typescript, json, yaml, ini, xml, css, markdown, sql, diff, makefile, dockerfile };
for (const [name, lang] of Object.entries(LANGS)) if (!hljs.getLanguage(name)) hljs.registerLanguage(name, lang);
const ALIAS: Record<string, string> = { sh: 'bash', shell: 'bash', zsh: 'bash', console: 'bash', js: 'javascript', jsx: 'javascript', ts: 'typescript', tsx: 'typescript', py: 'python', yml: 'yaml', html: 'xml', toml: 'ini', md: 'markdown', patch: 'diff' };

// The code as highlighted HTML (escaped by highlight.js), or null when its language is unknown or none was given.
export function highlight(code: string, lang?: string): string | null {
  const l = lang && (hljs.getLanguage(lang) ? lang : ALIAS[lang.toLowerCase()]);
  if (!l || !hljs.getLanguage(l)) return null;
  try { return hljs.highlight(code, { language: l, ignoreIllegals: true }).value; } catch { return null; }
}
