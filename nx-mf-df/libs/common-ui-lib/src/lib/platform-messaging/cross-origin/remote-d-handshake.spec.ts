import {
  isRemoteDPingMessage,
  isRemoteDReadyMessage,
  createRemoteDConnectGate,
  isTrustedRemoteDMessageEvent,
  REMOTE_D_PING_MESSAGE_KIND,
  REMOTE_D_READY_MESSAGE_KIND,
} from './remote-d-handshake';

describe('remote D handshake', () => {
  it('accepts a ready message with the expected kind', () => {
    expect(
      isRemoteDReadyMessage({ kind: REMOTE_D_READY_MESSAGE_KIND }),
    ).toBe(true);
  });

  it('rejects a ready message with another kind', () => {
    expect(isRemoteDReadyMessage({ kind: 'other' })).toBe(false);
  });

  it('accepts a ping message with the expected kind', () => {
    expect(isRemoteDPingMessage({ kind: REMOTE_D_PING_MESSAGE_KIND })).toBe(
      true,
    );
  });

  it('trusts a ready event only from the iframe peer and exact origin', () => {
    const peer = window;
    const event = new MessageEvent('message', {
      data: { kind: REMOTE_D_READY_MESSAGE_KIND },
      origin: 'http://localhost:4204',
      source: peer,
    });
    expect(
      isTrustedRemoteDMessageEvent(
        event,
        peer,
        'http://localhost:4204',
        isRemoteDReadyMessage,
      ),
    ).toBe(true);
  });

  it('rejects a ready event from a different origin', () => {
    const peer = window;
    const event = new MessageEvent('message', {
      data: { kind: REMOTE_D_READY_MESSAGE_KIND },
      origin: 'http://evil.example',
      source: peer,
    });
    expect(
      isTrustedRemoteDMessageEvent(
        event,
        peer,
        'http://localhost:4204',
        isRemoteDReadyMessage,
      ),
    ).toBe(false);
  });

  it('keeps the connect gate closed until iframe load', () => {
    const gate = createRemoteDConnectGate();
    expect(gate.isLoaded()).toBe(false);
    gate.markLoaded();
    expect(gate.isLoaded()).toBe(true);
  });

  it('rejects a wildcard expected origin', () => {
    const peer = window;
    const event = new MessageEvent('message', {
      data: { kind: REMOTE_D_READY_MESSAGE_KIND },
      origin: 'http://localhost:4204',
      source: peer,
    });
    expect(
      isTrustedRemoteDMessageEvent(event, peer, '*', isRemoteDReadyMessage),
    ).toBe(false);
  });
});
