import { FeedbackService } from './feedback.service';

it('keeps simultaneous notifications for eight seconds each', () => {
  vi.useFakeTimers();
  const feedback = new FeedbackService();
  try {
    feedback.done('Salvo');
    vi.advanceTimersByTime(1000);
    feedback.fail('Conflito');
    expect(feedback.messages()).toHaveLength(2);
    vi.advanceTimersByTime(7000);
    expect(feedback.messages().map((t) => t.message)).toEqual(['Conflito']);
    vi.advanceTimersByTime(1000);
    expect(feedback.messages()).toEqual([]);
  } finally {
    feedback.ngOnDestroy();
    vi.useRealTimers();
  }
});
