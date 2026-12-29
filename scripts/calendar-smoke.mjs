// Build cliente --configuration development --output-path dist/calendar-check first.
import { createServer } from 'node:http';
import { readFileSync, mkdtempSync } from 'node:fs';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

async function scenario() {
  const e = {
    id: 'salon',
    name: 'Bela',
    address: 'Rua A, 23',
    latitude: -13,
    longitude: -38,
    timeZone: 'America/Bahia',
    type: 'Salão',
  };
  const a = {
    id: 'own',
    establishmentId: e.id,
    establishmentName: e.name,
    address: e.address,
    latitude: e.latitude,
    longitude: e.longitude,
    serviceName: 'Pé & mão',
    professionalName: 'Ana',
    status: 'Confirmed',
    startsAt: '2099-01-01T12:00:00Z',
    endsAt: '2099-01-01T13:00:00Z',
    durationMinutes: 60,
    timeZone: e.timeZone,
  };
  const send = window.fetch.bind(window);
  let opened = 0;
  window.open = () => {
    opened++;
  };
  window.fetch = async (req) => {
    const path = new URL(req.url || req, location.href).pathname;
    const data = path.endsWith('/refresh')
      ? { token: 'fake' }
      : path.endsWith('/me')
        ? { user: { id: 'me', name: 'Ana Silva', customerEnabled: true }, memberships: [] }
        : path.endsWith('/public')
          ? { establishment: e, services: [], periods: [] }
          : path.endsWith('/my-appointments')
            ? [a]
            : [];
    return Response.json(data);
  };
  const wait = async (check) => {
    for (let i = 0; i < 150; i++) {
      const result = check();
      if (result) return result;
      await new Promise((r) => setTimeout(r, 100));
    }
    throw Error(String(check) + ' ' + document.body.innerText.slice(0, 250));
  };
  const button = (text) =>
    [...document.querySelectorAll('button,[role=tab]')].find((x) => x.innerText.includes(text));
  const assert = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  try {
    (await wait(() => button('Ver no mapa'))).click();
    await wait(() => document.querySelector('.map-labels button'));
    const c = ng.getComponent(document.querySelector('app-booking'));
    c.service.set({ name: a.serviceName });
    c.professional.set({ name: a.professionalName });
    c.reservation.set(a);
    c.completed.set(true);
    const menu = await wait(() => button('Adicionar ao calendário'));
    assert(document.documentElement.scrollWidth <= innerWidth, 'overflow ' + innerWidth);
    assert(document.querySelector('a[href*="m.uber.com/ul/"]'), 'Uber');
    menu.focus();
    menu.click();
    await wait(() => document.querySelectorAll('[role=menuitem]').length === 4);
    assert(document.querySelector('a[href*="calendar.google.com"]'), 'calendar');
    document
      .querySelector('[role=menu]')
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27, bubbles: true }));
    await wait(() => !document.querySelector('[role=menu]'));
    c.selectTab(1);
    (await wait(() => document.querySelector('app-customer-bookings summary'))).click();
    await wait(() => document.querySelector('details[open] a[href*="waze.com"]'));
    assert(document.documentElement.scrollWidth <= innerWidth, 'details overflow ' + innerWidth);
    assert(!opened, 'popup');
    await send('/result', { method: 'POST', body: 'OK ' + innerWidth });
  } catch (err) {
    await send('/result', { method: 'POST', body: String(err) });
  }
}

const root = fileURLToPath(new URL('../dist/calendar-check/browser/', import.meta.url));
const html = readFileSync(join(root, 'index.html'), 'utf8').replace(
  '<head>',
  '<head><meta name="map-tiles" content="/tile/{z}/{x}/{y}"><script>(' +
    scenario.toString() +
    ')()</script>',
);
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://localhost').pathname;
  if (path === '/mobile') {
    res.setHeader('Content-Type', 'text/html');
    res.end(
      '<iframe style="width:320px;height:800px;border:0" src="/?establishment=salon"></iframe>',
    );
    return;
  }
  if (path === '/result') {
    let result = '';
    req.on('data', (x) => (result += x));
    req.on('end', () => {
      console.log(result);
      if (!result.startsWith('OK')) process.exitCode = 1;
      res.end();
      finish();
    });
    return;
  }
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self' data: blob: 'unsafe-inline' 'unsafe-eval'",
  );
  if (path === '/') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end(html);
    return;
  }
  if (path.startsWith('/tile/')) {
    res.setHeader('Content-Type', 'image/svg+xml');
    res.end('<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>');
    return;
  }
  if (/^\/[\w.-]+\.(css|js|svg)$/.test(path)) {
    res.setHeader(
      'Content-Type',
      { '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }[extname(path)],
    );
    try {
      res.end(readFileSync(join(root, path)));
      return;
    } catch {}
  }
  res.writeHead(404);
  res.end();
});
let finish;
server.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
for (const width of [375, 1280]) {
  const profile = mkdtempSync(join(tmpdir(), 'bc-edge-'));
  const edge = spawn(
    process.env.EDGE_PATH || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    [
      '--headless=new',
      '--no-first-run',
      '--disable-background-networking',
      '--disable-sync',
      '--user-data-dir=' + profile,
      '--window-size=' + width + ',850',
      'http://127.0.0.1:' +
        server.address().port +
        (width === 375 ? '/mobile' : '/?establishment=salon'),
    ],
    { windowsHide: true, stdio: 'ignore' },
  );
  await new Promise((resolve) => {
    const timer = setTimeout(() => {
      console.error('Timeout');
      process.exitCode = 1;
      resolve();
    }, 35000);
    finish = () => {
      clearTimeout(timer);
      resolve();
    };
  });
  edge.kill();
}
server.close();
