import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  ElementRef,
  inject,
  viewChild,
} from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import {
  MF_REMOTE_D_ID,
  resolveRemoteDIframeUrl,
  resolveRemoteDPeerOrigin,
} from '@nx-mf-df/contracts-platform-messaging';
import { filter, map } from 'rxjs';

import { DemoQueryQueueService } from '../services/demo-query-queue.service';
import { HostRemoteDCrossOriginService } from './host-remote-d-cross-origin.service';
import {
  createRemoteDConnectGate,
  isRemoteDReadyMessage,
  isTrustedRemoteDMessageEvent,
  REMOTE_D_PING_MESSAGE_KIND,
} from './remote-d-handshake';

@Component({
  selector: 'lib-remote-d-iframe-host',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      class="c-remote-d-iframe flex min-h-0 flex-1 flex-col"
      [class.hidden]="!visible()"
      [attr.aria-hidden]="!visible()"
    >
      @if (visible()) {
        <div
          class="border-b border-sky-200 bg-sky-50 px-4 py-2 text-center text-sm text-sky-950"
          role="status"
        >
          Transfer mode: CrossOrigin (iframe)
        </div>
      }
      @if (visible() && bridge.errorMessage(); as errorMessage) {
        <div
          class="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-950"
          role="status"
        >
          {{ errorMessage }}
        </div>
      }
      <iframe
        #remoteDFrame
        class="min-h-[70vh] w-full flex-1 border-0"
        title="Remote D CrossOrigin iframe"
        [src]="safeIframeUrl"
        (load)="onFrameLoad()"
        (error)="onFrameError()"
      ></iframe>
    </section>
  `,
})
export class RemoteDIframeHostComponent {
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly sanitizer = inject(DomSanitizer);
  protected readonly bridge = inject(HostRemoteDCrossOriginService);
  private readonly queue = inject(DemoQueryQueueService);
  private readonly frame =
    viewChild<ElementRef<HTMLIFrameElement>>('remoteDFrame');

  protected readonly safeIframeUrl =
    this.sanitizer.bypassSecurityTrustResourceUrl(resolveIframeUrl());

  private readonly urlPath = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map(() => this.router.url.split('?')[0] ?? ''),
    ),
    { initialValue: this.router.url.split('?')[0] ?? '' },
  );

  protected readonly visible = computed(() => {
    if (this.urlPath().startsWith('/mf_remote_d')) {
      return true;
    }
    return this.queue.entries().some(
      (entry) =>
        entry.kind === 'outgoing' &&
        entry.target === MF_REMOTE_D_ID &&
        entry.status === 'awaiting-remote',
    );
  });

  private readyTimeoutId: number | null = null;
  private readonly connectGate = createRemoteDConnectGate();

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('message', this.onReadyMessage);
    }
    this.destroyRef.onDestroy(() => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('message', this.onReadyMessage);
      }
      this.clearReadyTimeout();
      this.bridge.disconnect();
    });
  }

  protected onFrameLoad(): void {
    const frame = this.frame()?.nativeElement;
    const peer = frame?.contentWindow ?? null;
    if (peer === null) {
      this.bridge.connectFromLocation(null);
      return;
    }
    this.connectGate.markLoaded();
    this.bridge.disconnect();
    this.clearReadyTimeout();
    this.pingRemoteD(peer);
    this.readyTimeoutId = window.setTimeout(() => {
      if (!this.bridge.connected()) {
        this.bridge.errorMessage.set(
          'Remote D iframe failed to load. Start mf_remote_d and try again.',
        );
      }
    }, 8000);
  }

  private readonly onReadyMessage = (event: MessageEvent): void => {
    if (!this.connectGate.isLoaded()) {
      return;
    }
    const frame = this.frame()?.nativeElement;
    const peer = frame?.contentWindow ?? null;
    const expectedOrigin = resolvePeerOrigin();
    if (
      !isTrustedRemoteDMessageEvent(
        event,
        peer,
        expectedOrigin,
        isRemoteDReadyMessage,
      )
    ) {
      return;
    }
    this.clearReadyTimeout();
    this.bridge.connectFromLocation(peer);
  };

  private pingRemoteD(peer: Window): void {
    const peerOrigin = resolvePeerOrigin();
    if (peerOrigin.length === 0 || peerOrigin === '*') {
      this.bridge.errorMessage.set('Remote D peer origin is invalid.');
      return;
    }
    peer.postMessage({ kind: REMOTE_D_PING_MESSAGE_KIND }, peerOrigin);
  }

  private clearReadyTimeout(): void {
    if (this.readyTimeoutId !== null) {
      window.clearTimeout(this.readyTimeoutId);
      this.readyTimeoutId = null;
    }
  }

  protected onFrameError(): void {
    this.bridge.disconnect();
    this.bridge.errorMessage.set(
      'Remote D iframe failed to load. Start mf_remote_d and try again.',
    );
  }
}

function resolveIframeUrl(): string {
  if (typeof window === 'undefined') {
    return 'about:blank';
  }
  const baseHref =
    document.querySelector('base')?.getAttribute('href') ?? '/';
  return resolveRemoteDIframeUrl(
    {
      hostname: window.location.hostname,
      origin: window.location.origin,
    },
    baseHref,
  );
}

function resolvePeerOrigin(): string {
  if (typeof window === 'undefined') {
    return '';
  }
  return resolveRemoteDPeerOrigin({
    hostname: window.location.hostname,
    origin: window.location.origin,
  });
}
