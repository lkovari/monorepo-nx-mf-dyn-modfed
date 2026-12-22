import type { AckResult } from '@lkovari/microfrontend-platform-communication/contracts';
import type { PublishOutcome } from '@lkovari/microfrontend-platform-communication/core';

export function ackResultFromPublishOutcome(
  outcome: PublishOutcome,
  correlationId: string,
): AckResult {
  const receivedAtUtc = new Date().toISOString();
  if (outcome.status === 'delivered') {
    return { accepted: true, correlationId, receivedAtUtc };
  }
  if (outcome.status === 'dedupe') {
    return {
      accepted: false,
      correlationId,
      errorCode: 'dedupe',
      message: 'Duplicate messageId',
      receivedAtUtc,
    };
  }
  return {
    accepted: false,
    correlationId,
    errorCode: 'delivery',
    message: 'Message was rejected',
    receivedAtUtc,
  };
}
