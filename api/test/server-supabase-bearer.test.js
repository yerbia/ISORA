import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { boundPort } from './helpers.mjs';

const API = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SECRET = crypto.randomBytes(32).toString('hex');
const ACCOUNT_A = 'u_cookie_a';
const ACCOUNT_B = 'u_supabase_b';
const OLD_UPDATED_AT = '2026-11-30T12:00:00.000Z';

function cookie(uid) {
  const payload = `${uid}:${Date.now() + 86400000}:0`;
  const signature = crypto.createHmac('sha256', SECRET).update(payload).digest('base64url');
  return `gymsid=${payload}.${signature}`;
}

function json(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(value));
}

async function start(t) {
  const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'gym-supabase-bearer-'));
  fs.writeFileSync(path.join(dataDir, 'secret'), SECRET, { mode: 0o600 });
  fs.writeFileSync(path.join(dataDir, 'db.json'), JSON.stringify({
    users: [{ id: ACCOUNT_A, name: 'Old account', created: new Date().toISOString() }],
    creds: [], subs: [], invites: []
  }));
  const stateA = { workouts: [{ id: 'old-account-workout' }], routines: [] };
  fs.writeFileSync(path.join(dataDir, `state-${ACCOUNT_A}.json`), JSON.stringify(stateA));

  let stateB = {
    profile: { rotationDays: [1, 3, 5] },
    workouts: [{ id: 'supabase-workout' }],
    routines: []
  };
  let updatedAt = OLD_UPDATED_AT;
  const supabase = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname === '/auth/v1/user') {
      if (req.headers.authorization !== 'Bearer ACCOUNT-B') return json(res, 401, { message: 'invalid token' });
      return json(res, 200, { id: ACCOUNT_B, email: 'b@example.test', user_metadata: { name: 'Current account' } });
    }
    if (url.pathname === '/rest/v1/profiles') {
      return json(res, 200, [{ id: ACCOUNT_B, name: 'Current account', admin: false, disabled: false }]);
    }
    if (url.pathname === '/rest/v1/workout_states') {
      if (req.method === 'GET') return json(res, 200, [{ state: stateB, updated_at: updatedAt }]);
      if (req.method === 'PATCH') {
        let body = '';
        req.on('data', chunk => { body += chunk; });
        req.on('end', () => {
          if (url.searchParams.get('updated_at') !== `eq.${updatedAt}`) return json(res, 200, []);
          const next = JSON.parse(body);
          stateB = next.state;
          updatedAt = next.updated_at;
          return json(res, 200, [{ updated_at: updatedAt }]);
        });
        return;
      }
    }
    return json(res, 404, { message: 'not found' });
  });
  await new Promise(resolve => supabase.listen(0, '127.0.0.1', resolve));
  const supabaseUrl = `http://127.0.0.1:${supabase.address().port}`;

  const child = spawn(process.execPath, ['server.js'], {
    cwd: API, stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      ...process.env,
      PORT: '0',
      DATA_DIR: dataDir,
      ORIGIN: 'http://localhost:8080',
      RP_ID: 'localhost',
      SUPABASE_URL: supabaseUrl,
      SUPABASE_ANON_KEY: 'test-anon-key'
    }
  });
  const h = { log: '' };
  child.stdout.on('data', d => { h.log += d; });
  child.stderr.on('data', d => { h.log += d; });
  t.after(async () => {
    child.kill('SIGKILL');
    await new Promise(resolve => supabase.close(resolve));
    fs.rmSync(dataDir, { recursive: true, force: true });
  });
  h.port = await boundPort(child, () => h.log);
  h.api = `http://127.0.0.1:${h.port}`;
  h.headers = { Authorization: 'Bearer ACCOUNT-B', Cookie: cookie(ACCOUNT_A) };
  h.state = () => stateB;
  return h;
}

test('Supabase bearer identity overrides an old cookie and serves that account state', async t => {
  const h = await start(t);
  const me = await fetch(`${h.api}/api/me`, { headers: h.headers });
  assert.equal(me.status, 200);
  assert.equal((await me.json()).user.id, ACCOUNT_B);

  const response = await fetch(`${h.api}/api/data`, { headers: h.headers });
  assert.equal(response.status, 200);
  const answer = await response.json();
  assert.equal(answer.state.workouts[0].id, 'supabase-workout');
  assert.deepEqual(answer.state.profile.rotationDays, [1, 3, 5]);
  assert.equal(answer.rev, Date.parse(OLD_UPDATED_AT));
});

test('Supabase state writes return revisions and refuse stale writes with the current profile', async t => {
  const h = await start(t);
  const put = async baseRev => fetch(`${h.api}/api/data`, {
    method: 'PUT',
    headers: { ...h.headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      baseRev,
      state: { profile: { rotationDays: [2, 4, 6] }, workouts: [{ id: 'new-workout' }], routines: [] }
    })
  });

  const stale = await put(Date.parse('2026-11-29T00:00:00.000Z'));
  assert.equal(stale.status, 409);
  const conflict = await stale.json();
  assert.equal(conflict.rev, Date.parse(OLD_UPDATED_AT));
  assert.equal(conflict.state.workouts[0].id, 'supabase-workout');

  const saved = await put(Date.parse(OLD_UPDATED_AT));
  assert.equal(saved.status, 200);
  const result = await saved.json();
  assert.ok(result.rev > Date.parse(OLD_UPDATED_AT));
  assert.equal(result.wid, null);
  assert.deepEqual(h.state().profile.rotationDays, [2, 4, 6]);

  const current = await fetch(`${h.api}/api/data`, { headers: h.headers });
  assert.equal((await current.json()).rev, result.rev);
});

test('an invalid Supabase bearer does not fall back to a valid cookie', async t => {
  const h = await start(t);
  const response = await fetch(`${h.api}/api/me`, {
    headers: { Authorization: 'Bearer INVALID', Cookie: cookie(ACCOUNT_A) }
  });
  assert.equal(response.status, 401);
});
