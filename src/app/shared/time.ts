export function localDate(zone = 'America/Sao_Paulo', date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const value = (key: string) => parts.find((p) => p.type === key)!.value;
  return value('year') + '-' + value('month') + '-' + value('day');
}
export function clock(instant: string, zone: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: zone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(instant));
}
export function minuteLabel(minute: number): string {
  return (
    String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0')
  );
}
export function toMinute(time: string): number {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}
