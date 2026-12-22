import {
  MAIN_HOST_DEV_ORIGIN,
  MF_REMOTE_D_DEV_ORIGIN,
  resolveHostPeerOriginForRemoteD,
  resolveRemoteDIframeUrl,
  resolveRemoteDPeerOrigin,
} from './remote-d-embedding';

describe('remote D embedding', () => {
  it('uses localhost:4204 for the iframe URL during local host serve', () => {
    expect(
      resolveRemoteDIframeUrl(
        { hostname: 'localhost', origin: 'http://localhost:4200' },
        '/',
      ),
    ).toBe(`${MF_REMOTE_D_DEV_ORIGIN}/`);
  });

  it('uses localhost:4204 as the host peer origin for Remote D locally', () => {
    expect(
      resolveRemoteDPeerOrigin({
        hostname: 'localhost',
        origin: 'http://localhost:4200',
      }),
    ).toBe(MF_REMOTE_D_DEV_ORIGIN);
  });

  it('uses localhost:4200 as the Remote D peer origin for the host locally', () => {
    expect(
      resolveHostPeerOriginForRemoteD({
        hostname: 'localhost',
        origin: MF_REMOTE_D_DEV_ORIGIN,
      }),
    ).toBe(MAIN_HOST_DEV_ORIGIN);
  });

  it('builds a same-origin GitHub Pages iframe URL from the base href', () => {
    expect(
      resolveRemoteDIframeUrl(
        {
          hostname: 'example.github.io',
          origin: 'https://example.github.io',
        },
        '/monorepo-nx-mf-dyn-modfed/',
      ),
    ).toBe('https://example.github.io/monorepo-nx-mf-dyn-modfed/mf_remote_d/');
  });

  it('uses location.origin as the CrossOrigin peer on GitHub Pages', () => {
    const pagesLocation = {
      hostname: 'example.github.io',
      origin: 'https://example.github.io',
    };
    expect(resolveRemoteDPeerOrigin(pagesLocation)).toBe(
      'https://example.github.io',
    );
    expect(resolveHostPeerOriginForRemoteD(pagesLocation)).toBe(
      'https://example.github.io',
    );
  });

  it('builds local origins from 127.0.0.1 when the host uses that hostname', () => {
    expect(
      resolveRemoteDIframeUrl(
        { hostname: '127.0.0.1', origin: 'http://127.0.0.1:4200' },
        '/',
      ),
    ).toBe('http://127.0.0.1:4204/');
    expect(
      resolveRemoteDPeerOrigin({
        hostname: '127.0.0.1',
        origin: 'http://127.0.0.1:4200',
      }),
    ).toBe('http://127.0.0.1:4204');
    expect(
      resolveHostPeerOriginForRemoteD({
        hostname: '127.0.0.1',
        origin: 'http://127.0.0.1:4204',
      }),
    ).toBe('http://127.0.0.1:4200');
  });

  it('normalizes a base href without a trailing slash', () => {
    expect(
      resolveRemoteDIframeUrl(
        {
          hostname: 'example.github.io',
          origin: 'https://example.github.io',
        },
        '/monorepo-nx-mf-dyn-modfed',
      ),
    ).toBe('https://example.github.io/monorepo-nx-mf-dyn-modfed/mf_remote_d/');
  });
});
