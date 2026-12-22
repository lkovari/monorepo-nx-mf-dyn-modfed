import { TestBed } from '@angular/core/testing';
import { BUS_TOKEN } from '@lkovari/microfrontend-platform-communication/angular';
import { createBus } from '@lkovari/microfrontend-platform-communication/core';
import {
  createPlatformEventMessage,
  createPlatformMessagingTopicRegistry,
  PLATFORM_BRIDGE_ACCESS_TOKEN,
  platformMessagingValidators,
  SHELL_HOST_ID,
} from '@nx-mf-df/contracts-platform-messaging';

import { HostRemoteDCrossOriginService } from './host-remote-d-cross-origin.service';

describe('HostRemoteDCrossOriginService', () => {
  afterEach(() => {
    TestBed.resetTestingModule();
  });

  it('sets an error when the iframe window is missing', () => {
    const bus = createHostBus();
    TestBed.configureTestingModule({
      providers: [
        HostRemoteDCrossOriginService,
        { provide: BUS_TOKEN, useValue: bus },
      ],
    });
    const service = TestBed.inject(HostRemoteDCrossOriginService);
    service.connect(null, 'http://localhost:4204');
    expect(service.connected()).toBe(false);
    expect(service.errorMessage()).toContain('iframe is not available');
    bus.dispose();
  });

  it('rejects a wildcard peer origin', () => {
    const bus = createHostBus();
    TestBed.configureTestingModule({
      providers: [
        HostRemoteDCrossOriginService,
        { provide: BUS_TOKEN, useValue: bus },
      ],
    });
    const service = TestBed.inject(HostRemoteDCrossOriginService);
    service.connect(window, '*');
    expect(service.connected()).toBe(false);
    expect(service.errorMessage()).toBe('Remote D peer origin is invalid.');
    bus.dispose();
  });

  it('forwards a host broadcast to the Remote D peer', async () => {
    const bus = createHostBus();
    TestBed.configureTestingModule({
      providers: [
        HostRemoteDCrossOriginService,
        { provide: BUS_TOKEN, useValue: bus },
      ],
    });
    const service = TestBed.inject(HostRemoteDCrossOriginService);
    const postMessage = vi.spyOn(window, 'postMessage');
    service.connect(window, window.location.origin);
    expect(service.connected()).toBe(true);
    const message = createPlatformEventMessage({
      source: SHELL_HOST_ID,
      target: undefined,
      sensitivity: 'public',
      payload: {
        title: 'Broadcast to all',
        body: 'Includes Remote D',
        severity: 'info',
        createdByApp: SHELL_HOST_ID,
      },
    });
    const outcome = bus.attemptPublish(message);
    expect(outcome.status).toBe('delivered');
    await Promise.resolve();
    expect(postMessage).toHaveBeenCalledWith(
      expect.objectContaining({
        token: PLATFORM_BRIDGE_ACCESS_TOKEN,
        env: expect.objectContaining({
          kind: 'publish',
          message: expect.objectContaining({
            messageId: message.messageId,
            source: SHELL_HOST_ID,
          }),
        }),
      }),
      window.location.origin,
    );
    postMessage.mockRestore();
    service.disconnect();
    bus.dispose();
  });

  it('disconnect clears the connected flag', () => {
    const bus = createHostBus();
    TestBed.configureTestingModule({
      providers: [
        HostRemoteDCrossOriginService,
        { provide: BUS_TOKEN, useValue: bus },
      ],
    });
    const service = TestBed.inject(HostRemoteDCrossOriginService);
    service.connect(window, 'http://localhost:4204');
    service.disconnect();
    expect(service.connected()).toBe(false);
    bus.dispose();
  });
});

function createHostBus() {
  return createBus({
    appId: SHELL_HOST_ID,
    validators: platformMessagingValidators,
    registry: createPlatformMessagingTopicRegistry(),
    dedupe: { enabled: true, windowMs: 5000 },
  });
}
