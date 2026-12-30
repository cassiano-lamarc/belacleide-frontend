export function destination(value: string | null, business: boolean, combined = true): string {
  const root = business ? '/business' : '/customer';
  if (!combined)
    return destination(value, business)
      .replace(/^\/(customer|business)(?=\/)/, '')
      .replace(/^\/customer(?=\?|$)/, '/');
  const fallback = business ? '/business/area-estabelecimento' : root;
  if (!value) return fallback;
  const [path] = value.split(/[?#]/);
  const relative = path.startsWith(root + '/') ? path.slice(root.length) : path;
  const allowed = business
    ? /^\/(area-estabelecimento|painel|equipe|servicos|convite|estabelecimento(\/[\w-]+\/editar)?)$/
    : /^\/(meus-agendamentos|agendar\/[\w-]+)?$/;
  if (!business && path === root) return value;
  if (!allowed.test(relative)) return fallback;
  return root + (relative === '/' ? '' : relative) + value.slice(path.length);
}
