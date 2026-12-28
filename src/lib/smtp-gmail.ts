const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64(input: string): string {
  const bytes = encoder.encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function sanitizeHeader(value: string): string {
  return value.replace(/[\r\n]+/g, ' ').trim();
}

function dotStuff(body: string): string {
  return body.replace(/\r?\n/g, '\r\n').replace(/^\./gm, '..');
}

class SmtpLineReader {
  private reader: ReadableStreamDefaultReader<Uint8Array>;
  private buffer = '';

  constructor(readable: ReadableStream<Uint8Array>) {
    this.reader = readable.getReader();
  }

  async readResponse(): Promise<{ code: number; text: string }> {
    const lines: string[] = [];
    while (true) {
      let nlIdx = this.buffer.indexOf('\n');
      while (nlIdx === -1) {
        const { done, value } = await this.reader.read();
        if (done) {
          throw new Error(`SMTP connection closed unexpectedly. Partial: ${lines.join(' ')}`);
        }
        this.buffer += decoder.decode(value, { stream: true });
        nlIdx = this.buffer.indexOf('\n');
      }
      const line = this.buffer.slice(0, nlIdx).replace(/\r$/, '');
      this.buffer = this.buffer.slice(nlIdx + 1);
      lines.push(line);

      // Final line of SMTP reply has space at index 3 (e.g. "250 OK"), continuation has "-" ("250-SIZE")
      if (/^\d{3} /.test(line) || /^\d{3}$/.test(line)) {
        return {
          code: Number(line.slice(0, 3)),
          text: lines.join('\n'),
        };
      }
    }
  }

  async release() {
    try {
      this.reader.releaseLock();
    } catch {
      // ignore
    }
  }
}

export async function sendViaGmailAppPassword(params: {
  gmailUser: string;
  appPassword: string;
  toEmail: string;
  subject: string;
  body: string;
  fromName?: string;
}): Promise<void> {
  const user = params.gmailUser.trim();
  const cleanPass = params.appPassword.replace(/\s+/g, '');
  const to = params.toEmail.trim();
  if (!user || !cleanPass || !to) {
    throw new Error('Gmail address, 16-char App Password, and recipient email are required.');
  }

  // Dynamic import with webpackIgnore so Next.js doesn't try to bundle Workers built-in module
  let socketsMod: { connect: (addr: { hostname: string; port: number }, opts?: { secureTransport?: 'off' | 'on' | 'starttls' }) => { readable: ReadableStream<Uint8Array>; writable: WritableStream<Uint8Array>; close(): Promise<void> } };
  try {
    socketsMod = await import(/* webpackIgnore: true */ 'cloudflare:sockets');
  } catch {
    throw new Error(
      'Direct Gmail SMTP (cloudflare:sockets) is only available on Cloudflare Workers runtime. Use a Gmail Apps Script Relay URL for local Node testing.'
    );
  }

  const socket = socketsMod.connect(
    { hostname: 'smtp.gmail.com', port: 465 },
    { secureTransport: 'on' }
  );

  const writer = socket.writable.getWriter();
  const reader = new SmtpLineReader(socket.readable);

  const send = async (cmd: string, expectedCodes: number[]) => {
    await writer.write(encoder.encode(`${cmd}\r\n`));
    const res = await reader.readResponse();
    if (!expectedCodes.includes(res.code)) {
      throw new Error(`Gmail SMTP error (${res.code}) after "${cmd.split(' ')[0]}": ${res.text.slice(0, 180)}`);
    }
    return res;
  };

  try {
    const greet = await reader.readResponse();
    if (greet.code !== 220) {
      throw new Error(`Gmail SMTP greeting failed (${greet.code}): ${greet.text.slice(0, 180)}`);
    }

    await send('EHLO sparkflow.workers.dev', [250]);
    await send('AUTH LOGIN', [334]);
    await send(toBase64(user), [334]);
    await send(toBase64(cleanPass), [235]);
    await send(`MAIL FROM:<${user}>`, [250]);
    await send(`RCPT TO:<${to}>`, [250, 251]);
    await send('DATA', [354]);

    const fromDisplay = sanitizeHeader(params.fromName || 'Sparkflow Alerts');
    const subjectSafe = `=?UTF-8?B?${toBase64(sanitizeHeader(params.subject))}?=`;
    const isHtml = /<[a-z][\s\S]*>/i.test(params.body);

    const mimeLines = [
      `From: "${fromDisplay}" <${user}>`,
      `To: <${to}>`,
      `Subject: ${subjectSafe}`,
      `Date: ${new Date().toUTCString()}`,
      `MIME-Version: 1.0`,
      isHtml
        ? `Content-Type: text/html; charset=UTF-8`
        : `Content-Type: text/plain; charset=UTF-8`,
      `Content-Transfer-Encoding: 8bit`,
      ``,
      dotStuff(params.body),
      `.`,
    ].join('\r\n');

    await writer.write(encoder.encode(`${mimeLines}\r\n`));
    const dataRes = await reader.readResponse();
    if (dataRes.code !== 250) {
      throw new Error(`Gmail SMTP DATA rejected (${dataRes.code}): ${dataRes.text.slice(0, 180)}`);
    }

    await writer.write(encoder.encode('QUIT\r\n')).catch(() => {});
  } finally {
    await reader.release();
    try {
      writer.releaseLock();
    } catch {
      // ignore
    }
    await socket.close().catch(() => {});
  }
}

export async function sendViaGmailAppsScriptRelay(params: {
  relayUrl: string;
  toEmail: string;
  subject: string;
  body: string;
}): Promise<void> {
  const url = params.relayUrl.trim();
  if (!url.startsWith('https://')) {
    throw new Error('Gmail Apps Script Relay URL must start with https://');
  }
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      to: params.toEmail.trim(),
      subject: params.subject,
      body: params.body,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    const t = await res.text().catch(() => '');
    throw new Error(`Gmail Relay failed (${res.status}): ${t.slice(0, 200)}`);
  }
}
