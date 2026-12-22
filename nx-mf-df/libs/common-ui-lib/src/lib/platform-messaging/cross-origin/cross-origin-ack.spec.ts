import { ackResultFromPublishOutcome } from './cross-origin-ack';

describe('ackResultFromPublishOutcome', () => {
  it('maps delivered to an accepted ack', () => {
    expect(
      ackResultFromPublishOutcome({ status: 'delivered' }, 'corr-1').accepted,
    ).toBe(true);
  });

  it('maps dedupe to a rejected ack', () => {
    const result = ackResultFromPublishOutcome({ status: 'dedupe' }, 'corr-1');
    expect(result.accepted).toBe(false);
    if (!result.accepted) {
      expect(result.errorCode).toBe('dedupe');
    }
  });
});
