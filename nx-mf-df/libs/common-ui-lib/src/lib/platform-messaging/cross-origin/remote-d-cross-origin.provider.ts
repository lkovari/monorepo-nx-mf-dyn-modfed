import {
  DestroyRef,
  inject,
  InjectionToken,
  makeEnvironmentProviders,
} from '@angular/core';
import { BUS_TOKEN } from '@lkovari/microfrontend-platform-communication/angular';
import {
  createBus,
  type Bus,
} from '@lkovari/microfrontend-platform-communication/core';
import {
  createCrossOriginTransport,
  createTransportBus,
} from '@lkovari/microfrontend-platform-communication/transport';
import {
  createPlatformMessagingTopicRegistry,
  MF_REMOTE_D_ID,
  PLATFORM_BRIDGE_ACCESS_TOKEN,
  platformMessagingValidators,
  resolveHostPeerOriginForRemoteD,
} from '@nx-mf-df/contracts-platform-messaging';

export interface RemoteDCrossOriginRuntime {
  readonly bus: Bus;
  readonly connected: boolean;
  readonly errorMessage: string | null;
}

export const REMOTE_D_CROSS_ORIGIN_RUNTIME =
  new InjectionToken<RemoteDCrossOriginRuntime>('REMOTE_D_CROSS_ORIGIN_RUNTIME');

export function provideRemoteDCrossOriginBus() {
  return makeEnvironmentProviders([
    {
      provide: REMOTE_D_CROSS_ORIGIN_RUNTIME,
      useFactory: () => createRemoteDCrossOriginRuntime(),
    },
    {
      provide: BUS_TOKEN,
      useFactory: (runtime: RemoteDCrossOriginRuntime) => runtime.bus,
      deps: [REMOTE_D_CROSS_ORIGIN_RUNTIME],
    },
  ]);
}

function createRemoteDCrossOriginRuntime(): RemoteDCrossOriginRuntime {
  const destroyRef = inject(DestroyRef);
  const local = createBus({
    appId: MF_REMOTE_D_ID,
    defaultSubscriberId: MF_REMOTE_D_ID,
    dispatch: 'microtask',
    validators: platformMessagingValidators,
    dedupe: { enabled: true, windowMs: 5000 },
    registry: createPlatformMessagingTopicRegistry(),
    allowUnregisteredMessageNames: false,
  });

  destroyRef.onDestroy(() => {
    local.dispose();
  });

  if (typeof window === 'undefined') {
    return {
      bus: local,
      connected: false,
      errorMessage: 'Remote D CrossOrigin transport requires a browser window.',
    };
  }

  if (window.parent === window) {
    return {
      bus: local,
      connected: false,
      errorMessage:
        'Remote D is not running in an iframe. CrossOrigin transfer mode needs the host page.',
    };
  }

  const peerOrigin = resolveHostPeerOriginForRemoteD({
    hostname: window.location.hostname,
    origin: window.location.origin,
  });

  try {
    const transport = createCrossOriginTransport({
      peer: window.parent,
      peerOrigin,
      token: PLATFORM_BRIDGE_ACCESS_TOKEN,
    });
    const transportBus = createTransportBus({
      local,
      transport,
    });
    destroyRef.onDestroy(() => {
      transportBus.dispose();
      transport.dispose();
    });
    return {
      bus: transportBus,
      connected: true,
      errorMessage: null,
    };
  } catch {
    return {
      bus: local,
      connected: false,
      errorMessage: 'Remote D CrossOrigin transport could not be started.',
    };
  }
}
