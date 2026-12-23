import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const raw = process.env.PUBLIC_API_URL?.trim() || 'https://belacleide-api.onrender.com/api';
const googleId = process.env.PUBLIC_GOOGLE_CLIENT_ID?.trim() || '';
let apiUrl = '';
if (raw) {
  const url = URL.parse(raw);
  if (
    !url ||
    url.protocol !== 'https:' ||
    /(^|\.)localhost\.?$|^127\.|^0\.0\.0\.0$|^\[::1\]$/i.test(url.hostname) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !/\/api\/?$/.test(url.pathname)
  ) {
    throw new Error('PUBLIC_API_URL deve ser uma URL pública HTTPS terminada em /api.');
  }
  apiUrl = url.origin + url.pathname.replace(/\/$/, '');
}
if (googleId && (!apiUrl || !/^[\w-]+\.apps\.googleusercontent\.com$/.test(googleId))) {
  throw new Error('Configure PUBLIC_API_URL e use somente o Client ID público do Google.');
}

const projects = process.argv.includes('--apps') ? ['cliente', 'estabelecimento'] : ['frontend'];
for (const project of projects) {
  execFileSync(
    process.execPath,
    [
      'node_modules/@angular/cli/bin/ng.js',
      'build',
      project,
      '--configuration=production',
      '--define',
      'BELA_PUBLIC_API_URL=' + JSON.stringify(apiUrl),
      '--define',
      'BELA_PUBLIC_GOOGLE_CLIENT_ID=' + JSON.stringify(googleId),
    ],
    { stdio: 'inherit' },
  );
  if (!existsSync('dist/' + project + '/browser/index.html')) {
    throw new Error('index.html ausente no build de ' + project);
  }
}
