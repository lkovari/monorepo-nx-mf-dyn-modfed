import { isPlatformBrowser } from '@angular/common';
import {
  DestroyRef,
  inject,
  Injectable,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import { BUS_TOKEN } from '@lkovari/microfrontend-platform-communication/angular';
import type { Bus } from '@lkovari/microfrontend-platform-communication/core';
import {
  createCrossOriginTransport,
  createTransportBus,
  type MessageTransport,
} from '@lkovari/microfrontend-platform-communication/transport';
import {
  PLATFORM_BRIDGE_ACCESS_TOKEN,
  resolveRemoteDPeerOrigin,
} from '@nx-mf-df/contracts-platform-messaging';

@Injectable({ providedIn: 'root' })
export class HostRemoteDCrossOriginService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly hostBus = inject(BUS_TOKEN, { optional: true });

  readonly connected = signal(false);
  readonly errorMessage = signal<string | null>(null);

  private transport: MessageTransport | null = null;
  private transportBus: Bus | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      this.disconnect();
    });
  }

  connect(peer: Window | null, peerOrigin: string): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    this.disconnect();
    const hostBus = this.hostBus;
    if (!hostBus) {
      this.errorMessage.set('Host platform bus is not available.');
      return;
    }
    if (peer === null) {
      this.errorMessage.set(
        'Remote D iframe is not available. CrossOrigin transport was not started.',
      );
      return;
    }
    if (peerOrigin.length === 0 || peerOrigin === '*') {
      this.errorMessage.set('Remote D peer origin is invalid.');
      return;
    }
    try {
      const transport = createCrossOriginTransport({
        peer,
        peerOrigin,
        token: PLATFORM_BRIDGE_ACCESS_TOKEN,
      });
      const transportBus = createTransportBus({
        local: hostBus,
        transport,
      });
      this.transport = transport;
      this.transportBus = transportBus;
      this.connected.set(true);
      this.errorMessage.set(null);
    } catch {
      this.disconnect();
      this.errorMessage.set(
        'Remote D CrossOrigin transport could not be started.',
      );
    }
  }

  connectFromLocation(peer: Window | null): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    this.connect(
      peer,
      resolveRemoteDPeerOrigin({
        hostname: window.location.hostname,
        origin: window.location.origin,
      }),
    );
  }

  disconnect(): void {
    this.transportBus?.dispose();
    this.transport?.dispose();
    this.transportBus = null;
    this.transport = null;
    this.connected.set(false);
  }
}
