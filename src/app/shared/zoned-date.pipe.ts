import { Pipe, PipeTransform } from '@angular/core';
@Pipe({ name: 'zonedDate' })
export class ZonedDatePipe implements PipeTransform {
  transform(value: string, zone: string, mode: 'time' | 'date' | 'both' = 'both'): string {
    const options: Intl.DateTimeFormatOptions = { timeZone: zone };
    if (mode !== 'time')
      Object.assign(options, { day: '2-digit', month: '2-digit', year: 'numeric' });
    if (mode !== 'date')
      Object.assign(options, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
    return new Intl.DateTimeFormat('pt-BR', options).format(new Date(value));
  }
}
