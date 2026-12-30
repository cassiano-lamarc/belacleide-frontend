import { destination } from './destination';

describe('retorno contextual', () => {
  it('preserva links históricos e parâmetros', () => {
    expect(destination('/convite?token=a%2Bb', true)).toBe('/business/convite?token=a%2Bb');
    expect(destination('/?establishment=123', false)).toBe('/customer?establishment=123');
    expect(destination('/agendar/link', false)).toBe('/customer/agendar/link');
  });
  it('recusa outros contextos e endereços externos', () => {
    for (const url of [
      '//host',
      'https://host',
      '/business/painel',
      '/customer/../business',
      '/admin-bela-cleide-adm',
    ])
      expect(destination(url, false)).toBe('/customer');
    expect(destination('/customer', true)).toBe('/business/area-estabelecimento');
  });
});
