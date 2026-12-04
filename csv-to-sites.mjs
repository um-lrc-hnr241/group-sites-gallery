#!/usr/bin/env node
// Converts a CSV of group sites into sites.json for the gallery page.
//
//   node csv-to-sites.mjs groups.csv            # writes sites.json next to this script
//   node csv-to-sites.mjs groups.csv out.json   # writes somewhere else
//
// The CSV can be a straight export of the Groups registry sheet, or anything
// smaller that has the columns you need. Recognised columns (header names,
// case-insensitive):
//   group_name (or name)   shown under each tile; falls back to group_id, then repo_name
//   site_url   (or url)    the site's address; if blank, built from repo_owner + repo_name.
//                          Sites on hosts that refuse embedding (see NO_EMBED_HOSTS) show
//                          screenshots/<group_id>.jpg if it exists, else a placeholder tile.
//   repo_owner, repo_name  only needed when site_url is blank
//   status                 any value other than "active" shows as a badge
//   site_visibility_applied / site_visibility
//                          "private" or "internal" sites get a placeholder tile
//                          instead of a live preview (default: public)
// This mirrors what the Build Gallery Page node in n8n/group-sites-gallery.json does.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [input, output = join(dirname(fileURLToPath(import.meta.url)), 'sites.json')] = process.argv.slice(2);
if (!input) {
  console.error('Usage: node csv-to-sites.mjs <groups.csv> [sites.json]');
  process.exit(1);
}

// Minimal RFC 4180 parser: quoted fields, "" escapes, commas/newlines inside quotes.
function parseCsv(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows.filter((r) => r.some((v) => v.trim()));
}

const [header, ...body] = parseCsv(readFileSync(input, 'utf8'));
if (!header) {
  console.error(input + ' is empty.');
  process.exit(1);
}
// Hosts that refuse to be shown inside another page (X-Frame-Options or a
// frame-ancestors CSP). Their sites get a placeholder tile with an Open link,
// labelled with the name given here, and are left out of the slideshow.
const NO_EMBED_HOSTS = [
  [/^claude\.ai$/i, 'Claude Artifacts'],
  [/^sites\.google\.com$/i, 'Google Sites'],
];
// A saved screenshot (screenshots/<group_id>.jpg, made with
// capture-screenshot.mjs) stands in for a site that can't be embedded.
const HERE = dirname(fileURLToPath(import.meta.url));
function screenshotFor(row, name) {
  const slug = (row.group_id || name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const rel = 'screenshots/' + slug + '.jpg';
  return slug && existsSync(join(HERE, rel)) ? rel : undefined;
}

function noEmbedHost(url) {
  const host = new URL(url).hostname;
  const hit = NO_EMBED_HOSTS.find(([re]) => re.test(host));
  return hit ? hit[1] : undefined;
}

const keys = header.map((h) => h.trim().toLowerCase());
const norm = (v) => String(v || '').trim();

const sites = [];
const skipped = [];
body.forEach((cells, i) => {
  const row = {};
  keys.forEach((k, j) => { row[k] = norm(cells[j]); });
  const owner = row.repo_owner, repo = row.repo_name;
  const url = row.site_url || row.url || (owner && repo ? 'https://' + owner + '.github.io/' + repo + '/' : '');
  const name = row.group_name || row.name || row.group_id || repo;
  if (!/^https?:\/\//i.test(url)) {
    skipped.push('line ' + (i + 2) + (name ? ' (' + name + ')' : '') + ': no usable site_url, or repo_owner + repo_name');
    return;
  }
  const visibility = (row.site_visibility_applied || row.site_visibility || 'public').toLowerCase();
  sites.push({
    name: name || url,
    url,
    status: (row.status || '').toLowerCase(),
    visibility,
    restricted: visibility !== 'public',
    ...(noEmbedHost(url) ? { noEmbed: noEmbedHost(url) } : {}),
    ...(noEmbedHost(url) && screenshotFor(row, name) ? { screenshot: screenshotFor(row, name) } : {}),
  });
});

sites.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
writeFileSync(output, JSON.stringify(sites, null, 2) + '\n');

console.log('Wrote ' + sites.length + ' site(s) to ' + output);
if (skipped.length) console.warn('Skipped ' + skipped.length + ':\n  ' + skipped.join('\n  '));
