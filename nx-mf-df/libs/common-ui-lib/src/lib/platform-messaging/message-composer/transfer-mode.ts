import {
  MF_REMOTE_A_ID,
  MF_REMOTE_B_ID,
  MF_REMOTE_C_ID,
  MF_REMOTE_D_ID,
} from '@nx-mf-df/contracts-platform-messaging';

import { BROADCAST_TARGET_VALUE } from '../message-options';

export const SAME_ORIGIN_TRANSFER_MODE = 'SameOrigin';

export const CROSS_ORIGIN_TRANSFER_MODE = 'CrossOrigin';

export const MIXED_TRANSFER_MODE = 'Mixed';

export type TransferModeLabel =
  | typeof SAME_ORIGIN_TRANSFER_MODE
  | typeof CROSS_ORIGIN_TRANSFER_MODE
  | typeof MIXED_TRANSFER_MODE;

export const TRANSFER_MODE_OPTIONS: readonly {
  label: TransferModeLabel;
  value: TransferModeLabel;
}[] = [
  { label: SAME_ORIGIN_TRANSFER_MODE, value: SAME_ORIGIN_TRANSFER_MODE },
  { label: CROSS_ORIGIN_TRANSFER_MODE, value: CROSS_ORIGIN_TRANSFER_MODE },
  { label: MIXED_TRANSFER_MODE, value: MIXED_TRANSFER_MODE },
];

export const SAME_ORIGIN_IFRAME_CONFLICT_MESSAGE =
  'This app is not running in an iframe. You can use SameOrigin transfer mode.';

export const REMOTE_D_SAME_ORIGIN_CONFLICT_MESSAGE =
  'Remote D is not prepared to use SameOrigin transfer mode. It can only use CrossOrigin transfer mode.';

export function defaultTransferModeForTarget(
  target: string,
  currentAppId?: string,
): TransferModeLabel {
  if (target === BROADCAST_TARGET_VALUE) {
    return MIXED_TRANSFER_MODE;
  }
  if (currentAppId === MF_REMOTE_D_ID || target === MF_REMOTE_D_ID) {
    return CROSS_ORIGIN_TRANSFER_MODE;
  }
  return SAME_ORIGIN_TRANSFER_MODE;
}

export function transferModeConflictMessage(
  target: string,
  mode: string,
  currentAppId?: string,
): string | null {
  if (target === BROADCAST_TARGET_VALUE) {
    if (mode === MIXED_TRANSFER_MODE) {
      return null;
    }
    if (mode === SAME_ORIGIN_TRANSFER_MODE) {
      return REMOTE_D_SAME_ORIGIN_CONFLICT_MESSAGE;
    }
    return SAME_ORIGIN_IFRAME_CONFLICT_MESSAGE;
  }
  if (currentAppId === MF_REMOTE_D_ID) {
    if (mode === CROSS_ORIGIN_TRANSFER_MODE) {
      return null;
    }
    return REMOTE_D_SAME_ORIGIN_CONFLICT_MESSAGE;
  }
  if (target === MF_REMOTE_D_ID) {
    if (mode === CROSS_ORIGIN_TRANSFER_MODE) {
      return null;
    }
    return REMOTE_D_SAME_ORIGIN_CONFLICT_MESSAGE;
  }
  if (isSameOriginParticipant(target)) {
    if (mode === SAME_ORIGIN_TRANSFER_MODE) {
      return null;
    }
    return SAME_ORIGIN_IFRAME_CONFLICT_MESSAGE;
  }
  return null;
}

export function isTransferModeLabel(value: string): value is TransferModeLabel {
  return (
    value === SAME_ORIGIN_TRANSFER_MODE ||
    value === CROSS_ORIGIN_TRANSFER_MODE ||
    value === MIXED_TRANSFER_MODE
  );
}

function isSameOriginParticipant(target: string): boolean {
  return (
    target === MF_REMOTE_A_ID ||
    target === MF_REMOTE_B_ID ||
    target === MF_REMOTE_C_ID ||
    target === 'main-host'
  );
}
