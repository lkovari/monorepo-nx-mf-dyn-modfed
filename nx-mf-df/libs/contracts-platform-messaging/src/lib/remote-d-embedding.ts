export const MAIN_HOST_DEV_ORIGIN = 'http://localhost:4200';

export const MF_REMOTE_D_DEV_ORIGIN = 'http://localhost:4204';

export interface RemoteDEmbeddingLocation {
  readonly hostname: string;
  readonly origin: string;
}

export function isLocalDevHostname(hostname: string): boolean {
  return hostname === 'localhost' || hostname === '127.0.0.1';
}

export function resolveRemoteDIframeUrl(
  location: RemoteDEmbeddingLocation,
  baseHref: string,
): string {
  if (isLocalDevHostname(location.hostname)) {
    return `${localDevOrigin(location.hostname, 4204)}/`;
  }
  return `${location.origin}${normalizeBaseHref(baseHref)}mf_remote_d/`;
}

export function resolveRemoteDPeerOrigin(
  location: RemoteDEmbeddingLocation,
): string {
  if (isLocalDevHostname(location.hostname)) {
    return localDevOrigin(location.hostname, 4204);
  }
  return location.origin;
}

export function resolveHostPeerOriginForRemoteD(
  location: RemoteDEmbeddingLocation,
): string {
  if (isLocalDevHostname(location.hostname)) {
    return localDevOrigin(location.hostname, 4200);
  }
  return location.origin;
}

function localDevOrigin(hostname: string, port: number): string {
  return `http://${hostname}:${port}`;
}

function normalizeBaseHref(baseHref: string): string {
  const withLeadingSlash = baseHref.startsWith('/') ? baseHref : `/${baseHref}`;
  return withLeadingSlash.endsWith('/')
    ? withLeadingSlash
    : `${withLeadingSlash}/`;
}
