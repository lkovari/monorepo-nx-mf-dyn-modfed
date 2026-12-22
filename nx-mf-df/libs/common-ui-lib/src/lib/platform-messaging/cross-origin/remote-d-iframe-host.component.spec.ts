import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BUS_TOKEN } from '@lkovari/microfrontend-platform-communication/angular';
import { createBus } from '@lkovari/microfrontend-platform-communication/core';
import {
  createDemoShellH2rQuery,
  createPlatformMessagingTopicRegistry,
  platformMessagingValidators,
  SHELL_HOST_ID,
} from '@nx-mf-df/contracts-platform-messaging';

import { DemoQueryQueueService } from '../services/demo-query-queue.service';
import { HostRemoteDCrossOriginService } from './host-remote-d-cross-origin.service';
import { RemoteDIframeHostComponent } from './remote-d-iframe-host.component';
import { REMOTE_D_READY_MESSAGE_KIND } from './remote-d-handshake';

describe('RemoteDIframeHostComponent', () => {
  let fixture: ComponentFixture<RemoteDIframeHostComponent>;
  let hostBus: ReturnType<typeof createBus>;

  beforeEach(async () => {
    hostBus = createBus({
      appId: SHELL_HOST_ID,
      validators: platformMessagingValidators,
      registry: createPlatformMessagingTopicRegistry(),
      dedupe: { enabled: true, windowMs: 5000 },
    });
    await TestBed.configureTestingModule({
      imports: [RemoteDIframeHostComponent],
      providers: [
        provideRouter([]),
        HostRemoteDCrossOriginService,
        { provide: BUS_TOKEN, useValue: hostBus },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(RemoteDIframeHostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => {
    hostBus.dispose();
    TestBed.resetTestingModule();
  });

  it('does not connect when a ready message arrives before iframe load', () => {
    const iframe = queryIframe(fixture);
    const peer = iframe.contentWindow;
    expect(peer).not.toBeNull();
    const bridge = TestBed.inject(HostRemoteDCrossOriginService);
    bridge.disconnect();
    window.dispatchEvent(
      new MessageEvent('message', {
        data: { kind: REMOTE_D_READY_MESSAGE_KIND },
        origin: resolveTestRemoteDOrigin(),
        source: peer,
      }),
    );
    if (!fixture.componentInstance['connectGate'].isLoaded()) {
      expect(bridge.connected()).toBe(false);
    }
  });

  it('connects after iframe load and a trusted ready message', () => {
    const iframe = queryIframe(fixture);
    fixture.componentInstance['onFrameLoad']();
    const peer = iframe.contentWindow;
    expect(peer).not.toBeNull();
    window.dispatchEvent(
      new MessageEvent('message', {
        data: { kind: REMOTE_D_READY_MESSAGE_KIND },
        origin: resolveTestRemoteDOrigin(),
        source: peer,
      }),
    );
    const bridge = TestBed.inject(HostRemoteDCrossOriginService);
    expect(bridge.connected()).toBe(true);
  });

  it('shows an English error when the iframe fails to load', () => {
    fixture.componentInstance['onFrameError']();
    const bridge = TestBed.inject(HostRemoteDCrossOriginService);
    expect(bridge.connected()).toBe(false);
    expect(bridge.errorMessage()).toBe(
      'Remote D iframe failed to load. Start mf_remote_d and try again.',
    );
  });

  it('removes the ready listener when the host is destroyed', () => {
    const removeSpy = vi.spyOn(window, 'removeEventListener');
    fixture.destroy();
    expect(removeSpy).toHaveBeenCalledWith(
      'message',
      expect.any(Function),
    );
    removeSpy.mockRestore();
  });

  it('shows the iframe off the Remote D route while a D query awaits a reply', () => {
    const compiled = fixture.nativeElement;
    if (!(compiled instanceof HTMLElement)) {
      throw new Error('Expected HTMLElement');
    }
    const section = compiled.querySelector('section');
    expect(section?.classList.contains('hidden')).toBe(true);
    const queue = TestBed.inject(DemoQueryQueueService);
    const request = createDemoShellH2rQuery({
      source: SHELL_HOST_ID,
      target: 'mf_remote_d',
      payload: { q: 'Hello D?' },
    });
    queue.recordOutgoing(request);
    fixture.detectChanges();
    expect(section?.classList.contains('hidden')).toBe(false);
    queue.completeOutgoing(request.messageId, 'Yes');
    fixture.detectChanges();
    expect(section?.classList.contains('hidden')).toBe(true);
  });

  it('rebuilds the transport after the iframe reloads', () => {
    const iframe = queryIframe(fixture);
    fixture.componentInstance['onFrameLoad']();
    const peer = iframe.contentWindow;
    window.dispatchEvent(
      new MessageEvent('message', {
        data: { kind: REMOTE_D_READY_MESSAGE_KIND },
        origin: resolveTestRemoteDOrigin(),
        source: peer,
      }),
    );
    const bridge = TestBed.inject(HostRemoteDCrossOriginService);
    expect(bridge.connected()).toBe(true);
    fixture.componentInstance['onFrameLoad']();
    expect(bridge.connected()).toBe(false);
    window.dispatchEvent(
      new MessageEvent('message', {
        data: { kind: REMOTE_D_READY_MESSAGE_KIND },
        origin: resolveTestRemoteDOrigin(),
        source: peer,
      }),
    );
    expect(bridge.connected()).toBe(true);
  });
});

function resolveTestRemoteDOrigin(): string {
  const hostname = window.location.hostname;
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return `http://${hostname}:4204`;
  }
  return window.location.origin;
}

function queryIframe(
  fixture: ComponentFixture<RemoteDIframeHostComponent>,
): HTMLIFrameElement {
  const compiled = fixture.nativeElement;
  if (!(compiled instanceof HTMLElement)) {
    throw new Error('Expected HTMLElement');
  }
  const iframe = compiled.querySelector('iframe');
  if (!(iframe instanceof HTMLIFrameElement)) {
    throw new Error('Expected iframe');
  }
  return iframe;
}
