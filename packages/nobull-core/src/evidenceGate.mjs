import fs from 'fs';
import { statSync, readFileSync } from 'fs';
import fetch from 'node-fetch';
import crypto from 'crypto';
import { URL } from 'url';
import dns from 'dns/promises';
import path from 'path';
import { ALLOWED_HOSTS } from './allowlist.mjs';

const PRIVATE = [/^127\./,/^10\./,/^172\.(1[6-9]|2\d|3[0-1])\./,/^192\.168\./,/^::1$/];
const ART_ROOT = path.resolve(process.cwd(), 'artifacts') + path.sep;

export function smellsLikeMock(s = '') {
  const BAD = [/lorem ipsum/i, /mock(ed)?/i, /tbd/i, /placeholder/i];
  return BAD.some((r) => r.test(s));
}

function assertAllowedHost(u) {
  const host = new URL(u).host;
  if (!ALLOWED_HOSTS.has(host)) throw new Error(`UNTRUSTED_HOST ${host}`);
}

async function assertPublicHttp(url) {
  const u = new URL(url);
  const ips = await dns.lookup(u.hostname, { all: true });
  if (ips.some(i=>PRIVATE.some(rx=>rx.test(i.address)))) throw new Error(`HTTP_PRIVATE_NET ${u.hostname}`);
}

function assertInsideArtifacts(p) {
  const real = fs.realpathSync(p);
  if (!real.startsWith(ART_ROOT)) throw new Error(`ARTIFACT_PATH_OUTSIDE ${p}`);
}

function sha256File(path) {
  const buf = readFileSync(path);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function checkArtifact(ev) {
  const full = path.resolve(ev.path);
  assertInsideArtifacts(full);
  const st = statSync(full);
  if (!st || st.size <= (ev.minBytes ?? 1)) throw new Error(`ARTIFACT_EMPTY ${ev.path}`);
  const ageSec = (Date.now() - st.mtimeMs) / 1000;
  if (ev.maxAgeSec && ageSec > ev.maxAgeSec) throw new Error(`ARTIFACT_STALE ${ev.path}`);
  return { bytes: st.size, sha256: sha256File(full) };
}

async function checkHttp(ev, schemas) {
  assertAllowedHost(ev.url);
  await assertPublicHttp(ev.url);
  const res = await fetch(ev.url, { method: 'GET', redirect: 'manual' });
  if (res.status !== (ev.expectStatus ?? 200)) throw new Error(`HTTP_STATUS ${res.status} ${ev.url}`);
  if (ev.schemaName) {
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('json')) throw new Error(`SCHEMA_NEEDS_JSON ${ev.url}`);
    const json = await res.json();
    const ok = schemas[ev.schemaName]?.(json);
    if (!ok) throw new Error(`SCHEMA_FAIL ${ev.schemaName} ${ev.url}`);
  }
}

async function checkCitation(ev) {
  assertAllowedHost(ev.url);
  const txt = await (await fetch(ev.url)).text();
  for (const needle of ev.mustContain ?? []) {
    if (!txt.toLowerCase().includes(String(needle).toLowerCase())) {
      throw new Error(`CITATION_MISSING "${needle}" ${ev.url}`);
    }
  }
  if (ev.quote && !txt.includes(ev.quote)) throw new Error(`QUOTE_MISMATCH ${ev.url}`);
}

export async function enforceEvidence(payload, schemas) {
  if (!payload || typeof payload !== 'object') throw new Error('INVALID_ENVELOPE');
  if (smellsLikeMock(payload.message || '')) throw new Error('PLACEHOLDER_CONTENT');
  if (!Array.isArray(payload.claims) || payload.claims.length === 0) throw new Error('NO_CLAIMS');

  const enriched = [];
  for (const c of payload.claims) {
    if (!Array.isArray(c.evidence) || c.evidence.length === 0) throw new Error(`NO_EVIDENCE ${c.id}`);
    const evOut = [];
    for (const ev of c.evidence) {
      if (ev.type === 'artifact') evOut.push({ ...ev, ...checkArtifact(ev) });
      else if (ev.type === 'http') await checkHttp(ev, schemas);
      else if (ev.type === 'citation') await checkCitation(ev);
      else throw new Error(`UNKNOWN_EVIDENCE ${c.id}`);
    }
    enriched.push({ ...c, evidence: evOut });
  }
  return { ...payload, claims: enriched };
}