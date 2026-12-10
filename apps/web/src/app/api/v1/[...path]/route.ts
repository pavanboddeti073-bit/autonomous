import { EventEmitter } from 'node:events';
import type { NextRequest } from 'next/server';
import { createApp } from '../../../../../../api/src/app';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const expressApp = createApp();

async function handleRequest(req: NextRequest): Promise<Response> {
  const url = new URL(req.url);
  const fullPath = `${url.pathname}${url.search}`;
  const rawBody =
    req.method === 'GET' || req.method === 'HEAD' ? undefined : await req.text();

  return new Promise<Response>((resolve) => {
    const reqHeaders: Record<string, string> = {};
    req.headers.forEach((value, key) => {
      reqHeaders[key.toLowerCase()] = value;
    });

    const mockReq = new EventEmitter() as EventEmitter & {
      method: string;
      url: string;
      originalUrl: string;
      headers: Record<string, string>;
      body: unknown;
      _body: boolean;
      ip: string;
      socket: { remoteAddress: string };
      connection: { remoteAddress: string };
      unpipe: () => void;
      resume: () => void;
      pause: () => void;
    };

    mockReq.method = req.method;
    mockReq.url = fullPath;
    mockReq.originalUrl = fullPath;
    mockReq.headers = reqHeaders;
    mockReq.ip = reqHeaders['x-forwarded-for']?.split(',')[0]?.trim() || '127.0.0.1';
    mockReq.socket = { remoteAddress: mockReq.ip };
    mockReq.connection = { remoteAddress: mockReq.ip };
    mockReq.unpipe = () => undefined;
    mockReq.resume = () => undefined;
    mockReq.pause = () => undefined;

    if (rawBody && reqHeaders['content-type']?.includes('application/json')) {
      try {
        mockReq.body = JSON.parse(rawBody);
        mockReq._body = true;
      } catch {
        mockReq.body = rawBody;
      }
    } else if (rawBody === undefined) {
      mockReq._body = true;
    }

    const resHeaders = new Headers();
    const chunks: Buffer[] = [];
    let statusCode = 200;
    let finished = false;

    const finish = (chunk?: unknown) => {
      if (finished) return;
      finished = true;
      if (chunk !== undefined && chunk !== null) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      }
      const bodyBuffer = Buffer.concat(chunks);
      resolve(
        new Response(bodyBuffer, {
          status: statusCode,
          headers: resHeaders,
        })
      );
    };

    const mockRes = new EventEmitter() as EventEmitter & {
      statusCode: number;
      locals: Record<string, unknown>;
      headersSent: boolean;
      setHeader: (name: string, value: string | string[]) => unknown;
      getHeader: (name: string) => string | null;
      getHeaders: () => Record<string, string>;
      hasHeader: (name: string) => boolean;
      removeHeader: (name: string) => void;
      writeHead: (code: number, headers?: Record<string, string | string[]>) => unknown;
      write: (chunk: unknown) => boolean;
      end: (chunk?: unknown) => void;
      status: (code: number) => unknown;
      json: (data: unknown) => unknown;
      send: (data: unknown) => unknown;
    };

    mockRes.statusCode = 200;
    mockRes.locals = {};
    mockRes.headersSent = false;

    mockRes.setHeader = (name, value) => {
      if (Array.isArray(value)) {
        resHeaders.delete(name);
        value.forEach((v) => resHeaders.append(name, v));
      } else {
        resHeaders.set(name, String(value));
      }
      return mockRes;
    };
    mockRes.getHeader = (name) => resHeaders.get(name);
    mockRes.getHeaders = () => Object.fromEntries(resHeaders.entries());
    mockRes.hasHeader = (name) => resHeaders.has(name);
    mockRes.removeHeader = (name) => resHeaders.delete(name);
    mockRes.writeHead = (code, headers) => {
      statusCode = code;
      mockRes.statusCode = code;
      if (headers) {
        for (const [k, v] of Object.entries(headers)) {
          mockRes.setHeader(k, v);
        }
      }
      return mockRes;
    };
    mockRes.write = (chunk) => {
      if (chunk !== undefined && chunk !== null) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
      }
      return true;
    };
    mockRes.end = (chunk) => {
      statusCode = mockRes.statusCode || statusCode;
      mockRes.headersSent = true;
      finish(chunk);
    };
    mockRes.status = (code) => {
      statusCode = code;
      mockRes.statusCode = code;
      return mockRes;
    };
    mockRes.json = (data) => {
      resHeaders.set('content-type', 'application/json; charset=utf-8');
      mockRes.end(JSON.stringify(data));
      return mockRes;
    };
    mockRes.send = (data) => {
      if (typeof data === 'object' && !Buffer.isBuffer(data)) {
        return mockRes.json(data);
      }
      mockRes.end(data);
      return mockRes;
    };

    expressApp(mockReq as never, mockRes as never, () => {
      statusCode = 404;
      mockRes.json({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Endpoint not found' },
      });
    });

    // Emit body stream events in case express.json() reads the stream
    queueMicrotask(() => {
      if (rawBody !== undefined) {
        mockReq.emit('data', Buffer.from(rawBody));
      }
      mockReq.emit('end');
    });
  });
}

export const GET = handleRequest;
export const POST = handleRequest;
export const PUT = handleRequest;
export const PATCH = handleRequest;
export const DELETE = handleRequest;
export const OPTIONS = handleRequest;
