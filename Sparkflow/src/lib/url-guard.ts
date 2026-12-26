const IPV4_REGEX = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

function isPrivateIpv4(ip: string): boolean {
  const m = IPV4_REGEX.exec(ip);
  if (!m) return false;
  const octets = m.slice(1).map(Number);
  if (octets.some((n) => n < 0 || n > 255)) return true;
  const [a, b] = octets;
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 100 && b >= 64 && b <= 127) ||
    a >= 224
  );
}

function isPrivateIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (IPV4_REGEX.test(ip)) return isPrivateIpv4(ip);
  if (ip.startsWith('::ffff:')) {
    const mapped = ip.slice('::ffff:'.length);
    if (IPV4_REGEX.test(mapped)) return isPrivateIpv4(mapped);
  }
  return (
    ip === '::1' ||
    ip === '::' ||
    ip.startsWith('fc') ||
    ip.startsWith('fd') ||
    ip.startsWith('fe80:') ||
    ip.startsWith('ff')
  );
}

async function resolveViaDoH(host: string, type: 'A' | 'AAAA'): Promise<string[]> {
  const dohUrl = `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(host)}&type=${type}`;
  const res = await fetch(dohUrl, {
    headers: { Accept: 'application/dns-json' },
    signal: AbortSignal.timeout(4_000),
  });
  if (!res.ok) return [];
  const data = (await res.json().catch(() => ({}))) as {
    Answer?: { type?: number; data?: string }[];
  };
  const expectedType = type === 'A' ? 1 : 28;
  return (data.Answer ?? [])
    .filter((ans) => ans.type === expectedType && typeof ans.data === 'string')
    .map((ans) => ans.data!);
}

export async function assertSafeExternalUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error(`Invalid URL: ${rawUrl}`);
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error(`Blocked unsupported URL protocol: ${parsed.protocol}`);
  }

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    host === 'localhost' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal'
  ) {
    throw new Error('Blocked internal hostname.');
  }

  // Literal IP check
  if (IPV4_REGEX.test(host) || host.includes(':')) {
    if (isPrivateIp(host)) {
      throw new Error(`Blocked private/loopback IP target: ${host}`);
    }
    return parsed;
  }

  // Hostname resolution check via Cloudflare DNS-over-HTTPS (works natively on Workers)
  const [ipv4s, ipv6s] = await Promise.all([
    resolveViaDoH(host, 'A').catch(() => [] as string[]),
    resolveViaDoH(host, 'AAAA').catch(() => [] as string[]),
  ]);
  for (const ip of [...ipv4s, ...ipv6s]) {
    if (isPrivateIp(ip)) {
      throw new Error(`Blocked domain resolving to private/loopback IP: ${ip}`);
    }
  }

  return parsed;
}
