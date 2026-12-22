const prefix = '/agenda-beleza';
const apps = {
  cliente: /^(?:\/?|\/agendar\/[^/]+\/?|\/login\/cliente\/?|\/entrar\/?|\/meus-agendamentos\/?)$/,
  estabelecimento: /^(?:\/?|\/area-estabelecimento\/?|\/login\/estabelecimento\/?|\/entrar\/?|\/painel\/?|\/estabelecimento(?:\/[^/]+\/editar)?\/?|\/equipe\/?|\/servicos\/?|\/convite\/?)$/,
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    // The backend is not deployed yet. Never return Angular HTML to an API request.
    if (path === `${prefix}/api` || path.startsWith(`${prefix}/api/`)) {
      return Response.json(
        { title: 'A API Bela Cleide ainda não está publicada.' },
        { status: 503, headers: { 'Cache-Control': 'no-store' } },
      );
    }

    if (method !== 'GET' && method !== 'HEAD') {
      return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
    }

    if (path === '/' || path === prefix || path === `${prefix}/`) {
      url.pathname = `${prefix}/cliente/`;
      return Response.redirect(url, 302);
    }

    for (const [app, routes] of Object.entries(apps)) {
      const base = `${prefix}/${app}`;
      if (path === base) {
        url.pathname = `${base}/`;
        return Response.redirect(url, 308);
      }
      if (!path.startsWith(`${base}/`)) continue;

      // Real static assets are served directly by Cloudflare before this Worker.
      const relative = path.slice(base.length);
      const navigation = request.headers.get('sec-fetch-mode') === 'navigate'
        || (request.headers.get('accept') ?? '').includes('text/html');
      if (routes.test(relative) || (navigation && !/\.[^/]+$/.test(relative))) {
        const index = new URL(`${base}/index.html`, url);
        return env.ASSETS.fetch(new Request(index, request));
      }
      break;
    }
    return new Response('Not found', { status: 404 });
  },
};
