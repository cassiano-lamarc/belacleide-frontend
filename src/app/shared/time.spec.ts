import { clock, localDate, minuteLabel, toMinute } from './time';
import { ZonedDatePipe } from './zoned-date.pipe';
describe('Establishment timezone', () => {
  it('uses the establishment date across a UTC day boundary', () => {
    expect(localDate('America/Bahia', new Date('2030-01-02T01:00:00Z'))).toBe('2030-01-01');
    expect(clock('2030-01-02T01:07:00Z', 'America/Bahia')).toBe('22:07');
  });
  it('roundtrips arbitrary minute choices', () => {
    expect(toMinute('09:07')).toBe(547);
    expect(minuteLabel(547)).toBe('09:07');
  });
  it('renders IANA zones independently of browser timezone', () => {
    expect(new ZonedDatePipe().transform('2030-01-02T01:07:00Z', 'America/Bahia', 'date')).toBe(
      '01/01/2030',
    );
    expect(new ZonedDatePipe().transform('2030-01-02T01:07:00Z', 'America/Bahia', 'time')).toBe(
      '22:07',
    );
  });
});
