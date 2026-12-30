import test from 'ava';
import http from 'node:http';
import path from 'node:path';
import { promisify } from 'node:util';
import { execFile as _execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const execFile = promisify(_execFile);
const __dirname = fileURLToPath(new URL('.', import.meta.url));
const cli = path.join(__dirname, '../bin/sitespeed.js');

// Starts a server that acts as the onlinetest API and returns the test that
// sitespeed.io sends to /api/add.
async function addTest(arguments_) {
  let body;
  const server = http.createServer((request, response) => {
    let data = '';
    request.on('data', chunk => (data += chunk));
    request.on('end', () => {
      body = JSON.parse(data);
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify({ id: 'test-id' }));
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try {
    await execFile('node', [
      cli,
      ...arguments_,
      '--api.hostname',
      '127.0.0.1',
      '--api.port',
      String(server.address().port),
      '--api.action',
      'add'
    ]);
  } finally {
    server.close();
  }
  return body;
}

const url = 'https://www.sitespeed.io/';

test('A flag before the URL does not take the URL as its value', async t => {
  const body = await addTest(['--mobile', url]);
  t.deepEqual(body._, [url]);
  t.is(body.mobile, true);
  t.is(body.api.testType, 'emulatedMobile');
});

test('Without a flag the test is desktop', async t => {
  const body = await addTest([url]);
  t.is(body.api.testType, 'desktop');
  t.is(body.mobile, undefined);
});

test('An explicit --api.testType is kept and emulatedMobile runs as mobile', async t => {
  const body = await addTest([url, '--api.testType', 'emulatedMobile']);
  t.is(body.api.testType, 'emulatedMobile');
  t.is(body.mobile, true);
});

test('Only the options that you typed are sent to the API', async t => {
  const body = await addTest([url, '-n', '1']);
  t.is(body.n, 1);
  t.is(body.headless, undefined);
  t.is(body.cpu, undefined);
});
