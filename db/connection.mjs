/**
 * Configure verified TLS and offer SCRAM channel binding for Neon endpoints.
 * Keep the connection settings supplied for other PostgreSQL servers.
 * @param {string | undefined} value
 */
export function databaseConnection(value) {
  const connectionString = value?.trim();
  if (!connectionString) return null;

  try {
    const url = new URL(connectionString);
    if (!['postgres:', 'postgresql:'].includes(url.protocol) || !url.hostname) return null;

    const neon = url.hostname.toLowerCase().endsWith('.neon.tech');
    if (neon) url.searchParams.set('sslmode', 'verify-full');
    return {
      connectionString: neon ? url.toString() : connectionString,
      enableChannelBinding: neon,
      neonPooler: neon && url.hostname.toLowerCase().split('.')[0].endsWith('-pooler'),
    };
  } catch {
    return null;
  }
}
