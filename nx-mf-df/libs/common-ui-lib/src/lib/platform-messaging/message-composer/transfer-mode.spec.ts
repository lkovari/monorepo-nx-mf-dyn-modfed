import { BROADCAST_TARGET_VALUE } from '../message-options';
import {
  CROSS_ORIGIN_TRANSFER_MODE,
  defaultTransferModeForTarget,
  MIXED_TRANSFER_MODE,
  SAME_ORIGIN_TRANSFER_MODE,
  transferModeConflictMessage,
} from './transfer-mode';

describe('transfer mode', () => {
  it('defaults Remote A B and C to SameOrigin', () => {
    expect(defaultTransferModeForTarget('mf_remote_a')).toBe(
      SAME_ORIGIN_TRANSFER_MODE,
    );
    expect(defaultTransferModeForTarget('mf_remote_b')).toBe(
      SAME_ORIGIN_TRANSFER_MODE,
    );
    expect(defaultTransferModeForTarget('mf_remote_c')).toBe(
      SAME_ORIGIN_TRANSFER_MODE,
    );
  });

  it('defaults Remote D to CrossOrigin', () => {
    expect(defaultTransferModeForTarget('mf_remote_d')).toBe(
      CROSS_ORIGIN_TRANSFER_MODE,
    );
  });

  it('defaults Broadcast to Mixed', () => {
    expect(defaultTransferModeForTarget(BROADCAST_TARGET_VALUE)).toBe(
      MIXED_TRANSFER_MODE,
    );
  });

  it('defaults Remote D composer targets to CrossOrigin', () => {
    expect(defaultTransferModeForTarget('main-host', 'mf_remote_d')).toBe(
      CROSS_ORIGIN_TRANSFER_MODE,
    );
    expect(defaultTransferModeForTarget('mf_remote_a', 'mf_remote_d')).toBe(
      CROSS_ORIGIN_TRANSFER_MODE,
    );
    expect(
      defaultTransferModeForTarget(BROADCAST_TARGET_VALUE, 'mf_remote_d'),
    ).toBe(MIXED_TRANSFER_MODE);
  });

  it('explains that A B and C cannot use CrossOrigin', () => {
    expect(
      transferModeConflictMessage('mf_remote_a', CROSS_ORIGIN_TRANSFER_MODE),
    ).toBe(
      'This app is not running in an iframe. You can use SameOrigin transfer mode.',
    );
  });

  it('explains that Remote D cannot use SameOrigin', () => {
    expect(
      transferModeConflictMessage('mf_remote_d', SAME_ORIGIN_TRANSFER_MODE),
    ).toBe(
      'Remote D is not prepared to use SameOrigin transfer mode. It can only use CrossOrigin transfer mode.',
    );
  });

  it('rejects Broadcast modes other than Mixed', () => {
    expect(
      transferModeConflictMessage(
        BROADCAST_TARGET_VALUE,
        SAME_ORIGIN_TRANSFER_MODE,
      ),
    ).toBe(
      'Remote D is not prepared to use SameOrigin transfer mode. It can only use CrossOrigin transfer mode.',
    );
    expect(
      transferModeConflictMessage(
        BROADCAST_TARGET_VALUE,
        CROSS_ORIGIN_TRANSFER_MODE,
      ),
    ).toBe(
      'This app is not running in an iframe. You can use SameOrigin transfer mode.',
    );
  });

  it('accepts supported target and mode combinations', () => {
    expect(
      transferModeConflictMessage('mf_remote_a', SAME_ORIGIN_TRANSFER_MODE),
    ).toBeNull();
    expect(
      transferModeConflictMessage('mf_remote_d', CROSS_ORIGIN_TRANSFER_MODE),
    ).toBeNull();
    expect(
      transferModeConflictMessage(BROADCAST_TARGET_VALUE, MIXED_TRANSFER_MODE),
    ).toBeNull();
  });

  it('rejects SameOrigin when Remote D is the sender', () => {
    expect(
      transferModeConflictMessage(
        'main-host',
        SAME_ORIGIN_TRANSFER_MODE,
        'mf_remote_d',
      ),
    ).toBe(
      'Remote D is not prepared to use SameOrigin transfer mode. It can only use CrossOrigin transfer mode.',
    );
    expect(
      transferModeConflictMessage(
        'main-host',
        CROSS_ORIGIN_TRANSFER_MODE,
        'mf_remote_d',
      ),
    ).toBeNull();
  });
});
