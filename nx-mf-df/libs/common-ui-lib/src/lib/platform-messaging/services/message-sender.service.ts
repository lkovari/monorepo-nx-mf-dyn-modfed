import { Injectable, inject } from '@angular/core';
import type { AckResult } from '@lkovari/microfrontend-platform-communication/contracts';
import type { MessageBase } from '@lkovari/microfrontend-platform-communication/contracts';
import {
  BUS_TOKEN,
  HOST_BRIDGE_TOKEN,
} from '@lkovari/microfrontend-platform-communication/angular';
import {
  PLATFORM_BRIDGE_ACCESS_TOKEN,
  platformMessageEventSchema,
} from '@nx-mf-df/contracts-platform-messaging';

import { ackResultFromPublishOutcome } from '../cross-origin/cross-origin-ack';
import { appendPlatformMessageForReplay } from '../platform-message/platform-message-replay.storage';
import { RemotePlatformBusService } from './remote-platform-bus.service';

@Injectable({ providedIn: 'root' })
export class MessageSenderService {
  private readonly hostBridgeHandle = inject(HOST_BRIDGE_TOKEN, {
    optional: true,
  });

  private readonly busToken = inject(BUS_TOKEN, { optional: true });

  private readonly remoteBus = inject(RemotePlatformBusService);

  trySend(message: MessageBase): AckResult | null {
    const handle = this.hostBridgeHandle;
    const result = handle
      ? handle.tryPublish(message, PLATFORM_BRIDGE_ACCESS_TOKEN)
      : this.publishWithoutHostBridge(message);
    if (result !== null && result.accepted) {
      const parsed = platformMessageEventSchema.safeParse(message);
      if (parsed.success) {
        appendPlatformMessageForReplay(parsed.data);
      }
    }
    return result;
  }

  private publishWithoutHostBridge(message: MessageBase): AckResult | null {
    const bus = this.busToken;
    if (bus) {
      return ackResultFromPublishOutcome(
        bus.attemptPublish(message),
        message.correlationId,
      );
    }
    return this.remoteBus.tryPublish(message);
  }
}
