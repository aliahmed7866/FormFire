import { Buffer } from 'node:buffer';
// Stream request bodies through the application’s per-route limits. Preserve repeated
// Set-Cookie headers rather than joining them with commas.
export async function handleRequest(handle: any, request: Request) {
  const headers = Object.fromEntries(request.headers.entries());
  headers.host = new URL(request.url).host;
  const req = {
    url: new URL(request.url).pathname + new URL(request.url).search,
    method: request.method,
    headers,
    socket: { remoteAddress: request.headers.get('cf-connecting-ip') || 'local' },
    async *[Symbol.asyncIterator]() {
      if (request.body) for await (const part of request.body as any) yield Buffer.from(part);
    },
  };
  const out = new Headers();
  let status = 200,
    body: any = null;
  const res = {
    setHeader(name: string, value: string | string[]) {
      out.delete(name);
      for (const v of Array.isArray(value) ? value : [value]) out.append(name, v);
    },
    writeHead(code: number, values: Record<string, string>) {
      status = code;
      for (const [k, v] of Object.entries(values || {})) this.setHeader(k, v);
    },
    end(value?: any) {
      body = value ?? null;
    },
  };
  await handle(req, res);
  return new Response(body, { status, headers: out });
}
