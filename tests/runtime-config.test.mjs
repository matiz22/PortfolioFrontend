import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { test } from 'node:test';

// Every worker imports the SAME production artifact with different deployment env.
for (const scenario of ['test', 'prod', 'public-fallback']) {
  test(`SSR and browser hydration: ${scenario}`, { timeout: 60_000 }, async () => {
    const child = spawn(process.execPath, ['tests/runtime-config-smoke.mjs', scenario], {
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, NODE_ENV: 'production' },
    });
    let output = '';
    child.stdout.on('data', chunk => output += chunk);
    child.stderr.on('data', chunk => output += chunk);
    const timer = setTimeout(() => child.kill('SIGKILL'), 55_000);
    const code = await new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('exit', resolve);
    });
    clearTimeout(timer);
    assert.equal(code, 0, output);
  });
}

for (const [name, value] of [['missing', undefined], ['invalid', 'https://user:secret@example.com/api']]) {
  test(`production startup rejects ${name} API_URL before listening`, { timeout: 15_000 }, async () => {
    const env = { ...process.env, NODE_ENV: 'production' };
    delete env.API_INTERNAL_URL;
    if (value === undefined) delete env.API_URL;
    else env.API_URL = value;
    const child = spawn(process.execPath, ['dist/PortfolioFrontend/server/server.mjs'], { env });
    let output = '';
    child.stdout.on('data', chunk => output += chunk);
    child.stderr.on('data', chunk => output += chunk);
    const timer = setTimeout(() => child.kill('SIGKILL'), 10_000);
    const code = await new Promise(resolve => child.once('exit', resolve));
    clearTimeout(timer);
    assert.equal(code, 1, output);
    assert.match(output, /API_URL must be/);
    assert.doesNotMatch(output, /server listening|user:secret/);
  });
}
