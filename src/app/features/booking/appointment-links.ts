import { Appointment, Establishment } from '../../core/models';
import { mapPlaces } from './discovery-map';

function link(base: string, params: Record<string, string>) {
  const url = new URL(base);
  url.search = new URLSearchParams(params).toString();
  return url.href;
}

export function destination(e: Establishment) {
  const point = mapPlaces([e])[0]?.point;
  const address = e.address?.trim() || '';
  const query = point?.join(',') || address;
  if (!query) return null;
  return {
    point,
    map: link('https://www.google.com/maps/search/', { api: '1', query }),
    route: link('https://www.google.com/maps/dir/', { api: '1', destination: query }),
    waze: link('https://waze.com/ul', {
      ...(point ? { ll: query } : { q: query }),
      navigate: 'yes',
    }),
    uber: point
      ? link('https://m.uber.com/ul/', {
          action: 'setPickup',
          pickup: 'my_location',
          'dropoff[latitude]': String(point[0]),
          'dropoff[longitude]': String(point[1]),
          'dropoff[nickname]': e.name,
          'dropoff[formatted_address]': address,
        })
      : null,
  };
}

export function events(a: Appointment, address: string, now = Date.now()) {
  const start = Date.parse(a.startsAt),
    end = Date.parse(a.endsAt);
  if (!a.id || a.status !== 'Confirmed' || !(start > now && end > start)) return null;
  const subject = a.serviceName + ' – ' + a.establishmentName;
  const details = new URL('/meus-agendamentos', location.origin);
  details.searchParams.set('appointmentId', a.id);
  const body = [
    'Profissional: ' + a.professionalName,
    ...(a.price == null
      ? []
      : ['Valor: ' + a.price.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })]),
    details.href,
    'Consulte alterações no Bela Cleide.',
  ].join('\n');
  const [startdt, enddt] = [start, end].map((t) => new Date(t).toISOString());
  const dates = [startdt, enddt]
    .map((t) => t.replace(/[-:]/g, '').replace(/\.\d+Z/, 'Z'))
    .join('/');
  return {
    google: link('https://calendar.google.com/calendar/render', {
      action: 'TEMPLATE',
      text: subject,
      dates,
      details: body,
      location: address,
    }),
    outlook: link('https://outlook.live.com/calendar/0/deeplink/compose', {
      subject,
      startdt,
      enddt,
      body,
      location: address,
    }),
  };
}
