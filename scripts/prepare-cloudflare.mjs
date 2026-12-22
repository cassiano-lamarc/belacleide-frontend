import { cp, mkdir, readFile, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export async function prepareCloudflare(root = process.cwd()) {
  const apps = ['cliente', 'estabelecimento'];
  const target = resolve(root, 'dist/cloudflare');
  // Validate both builds before replacing the deploy directory.
  for (const app of apps) {
    const index = await readFile(resolve(root, 'dist', app, 'browser/index.html'), 'utf8');
    const base = index.match(/<base\s+href=["']([^"']+)["']/i)?.[1];
    if (base !== `/agenda-beleza/${app}/`) {
      throw new Error(`Base href inválido para ${app}: ${base ?? '(ausente)'}`);
    }
  }
  await rm(target, { recursive: true, force: true });
  await mkdir(resolve(target, 'agenda-beleza'), { recursive: true });
  for (const app of apps) {
    await cp(resolve(root, 'dist', app, 'browser'), resolve(target, 'agenda-beleza', app), {
      recursive: true,
    });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await prepareCloudflare();
  console.log('Cloudflare: cliente e estabelecimento prontos em dist/cloudflare.');
}
