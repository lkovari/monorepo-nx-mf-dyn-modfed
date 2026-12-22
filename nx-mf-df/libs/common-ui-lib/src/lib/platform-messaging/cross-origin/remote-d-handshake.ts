export const REMOTE_D_READY_MESSAGE_KIND = 'mf-remote-d-ready';

export const REMOTE_D_PING_MESSAGE_KIND = 'mf-remote-d-ping';

export function isRemoteDReadyMessage(value: unknown): boolean {
  return hasMessageKind(value, REMOTE_D_READY_MESSAGE_KIND);
}

export function isRemoteDPingMessage(value: unknown): boolean {
  return hasMessageKind(value, REMOTE_D_PING_MESSAGE_KIND);
}

export function isTrustedRemoteDMessageEvent(
  event: MessageEvent,
  peer: Window | null,
  expectedOrigin: string,
  isExpectedMessage: (value: unknown) => boolean,
): boolean {
  if (peer === null) {
    return false;
  }
  if (expectedOrigin.length === 0 || expectedOrigin === '*') {
    return false;
  }
  if (event.origin !== expectedOrigin) {
    return false;
  }
  if (event.source !== peer) {
    return false;
  }
  return isExpectedMessage(event.data);
}

export function createRemoteDConnectGate(): {
  markLoaded: () => void;
  isLoaded: () => boolean;
} {
  let loaded = false;
  return {
    markLoaded: () => {
      loaded = true;
    },
    isLoaded: () => loaded,
  };
}

function hasMessageKind(value: unknown, kind: string): boolean {
  if (value === null || typeof value !== 'object') {
    return false;
  }
  return Reflect.get(value, 'kind') === kind;
}
