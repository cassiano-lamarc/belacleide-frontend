import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { prepareCloudflare } from './prepare-cloudflare.mjs';

test('packs both builds at isolated public paths and validates base href', async () => {
  const root = await mkdtemp(join(tmpdir(), 'bela-cloudflare-'));
  try {
    for (const app of ['cliente', 'estabelecimento']) {
      const dir = join(root, 'dist', app, 'browser');
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, 'index.html'), `<base href="/agenda-beleza/${app}/">`);
      await writeFile(join(dir, 'main.js'), app);
    }
    await prepareCloudflare(root);
    for (const app of ['cliente', 'estabelecimento']) {
      assert.equal(await readFile(join(root, 'dist/cloudflare/agenda-beleza', app, 'main.js'), 'utf8'), app);
    }
    await writeFile(join(root, 'dist/cliente/browser/index.html'), '<base href="/">');
    await assert.rejects(() => prepareCloudflare(root), /Base href inválido/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
