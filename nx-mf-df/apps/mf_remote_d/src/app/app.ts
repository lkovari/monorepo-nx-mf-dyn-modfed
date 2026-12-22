import { Component, DestroyRef, inject } from '@angular/core';
import { RouterModule } from '@angular/router';
import { Toast } from 'primeng/toast';
import {
  DemoShellH2rQuerySuiteComponent,
  isRemoteDPingMessage,
  isTrustedRemoteDMessageEvent,
  MF_REMOTE_D_ID,
  PlatformMessageHistoryPanelComponent,
  PlatformMessagingTriggerComponent,
  PlatformWelcomeLastMessageService,
  RemoteDCrossOriginBannerComponent,
  REMOTE_D_CROSS_ORIGIN_RUNTIME,
  REMOTE_D_READY_MESSAGE_KIND,
  resolveHostPeerOriginForRemoteD,
  WELCOME_REMOTE_PARTICIPANT_ID,
} from '@nx-mf-df/common-ui-lib';

@Component({
  imports: [
    RouterModule,
    Toast,
    RemoteDCrossOriginBannerComponent,
    DemoShellH2rQuerySuiteComponent,
    PlatformMessagingTriggerComponent,
    PlatformMessageHistoryPanelComponent,
  ],
  selector: 'nxmfdf-mf-remote-d-root',
  templateUrl: './app.html',
  styleUrl: './app.css',
  providers: [
    { provide: WELCOME_REMOTE_PARTICIPANT_ID, useValue: MF_REMOTE_D_ID },
    PlatformWelcomeLastMessageService,
  ],
})
export class App {
  protected title = 'mf_remote_d';

  private readonly runtime = inject(REMOTE_D_CROSS_ORIGIN_RUNTIME);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    if (typeof window === 'undefined' || window.parent === window) {
      return;
    }
    window.addEventListener('message', this.onHostPing);
    this.destroyRef.onDestroy(() => {
      window.removeEventListener('message', this.onHostPing);
    });
    this.postReadyToHost();
  }

  private readonly onHostPing = (event: MessageEvent): void => {
    const hostOrigin = resolveHostOrigin();
    if (
      !isTrustedRemoteDMessageEvent(
        event,
        window.parent,
        hostOrigin,
        isRemoteDPingMessage,
      )
    ) {
      return;
    }
    this.postReadyToHost();
  };

  private postReadyToHost(): void {
    if (!this.runtime.connected) {
      return;
    }
    const hostOrigin = resolveHostOrigin();
    if (hostOrigin.length === 0 || hostOrigin === '*') {
      return;
    }
    window.parent.postMessage(
      { kind: REMOTE_D_READY_MESSAGE_KIND },
      hostOrigin,
    );
  }
}

function resolveHostOrigin(): string {
  return resolveHostPeerOriginForRemoteD({
    hostname: window.location.hostname,
    origin: window.location.origin,
  });
}
