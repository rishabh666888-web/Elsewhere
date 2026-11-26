import "server-only";
import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { ApiError, badRequest } from "./errors";
import { assertSameOrigin } from "./origin";

export function ok<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

function fail(status: number, code: string, message: string, details?: unknown) {
  return NextResponse.json({ ok: false, error: { code, message, details } }, { status });
}

type Ctx<P> = { params: Promise<P> };

/** Wraps a route handler: same-origin guard for mutations, consistent errors, no stack leaks. */
export function handle<P = Record<string, string>>(
  fn: (req: Request, ctx: Ctx<P>) => Promise<Response>,
) {
  return async (req: Request, ctx: Ctx<P>) => {
    try {
      if (!["GET", "HEAD", "OPTIONS"].includes(req.method)) assertSameOrigin(req.headers);
      return await fn(req, ctx);
    } catch (e) {
      if (e instanceof ApiError) return fail(e.status, e.code, e.message, e.details);
      if (e instanceof ZodError) {
        const fields: Record<string, string> = {};
        for (const issue of e.issues) fields[issue.path.join(".") || "_"] ??= issue.message;
        return fail(422, "VALIDATION", "Some fields need attention.", fields);
      }
      console.error("[api]", req.method, new URL(req.url).pathname, e);
      return fail(500, "INTERNAL", "Something went wrong on our side.");
    }
  };
}

const MAX_BODY = 128 * 1024;

export async function readBody<T>(req: Request, schema: ZodType<T>): Promise<T> {
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_BODY) throw new ApiError(413, "PAYLOAD_TOO_LARGE", "Request body is too large.");
  const raw = await req.text();
  if (raw.length > MAX_BODY) throw new ApiError(413, "PAYLOAD_TOO_LARGE", "Request body is too large.");
  let json: unknown;
  try {
    json = raw ? JSON.parse(raw) : {};
  } catch {
    throw badRequest("Request body must be valid JSON.");
  }
  return schema.parse(json);
}

export function readQuery<T>(req: Request, schema: ZodType<T>): T {
  const sp = new URL(req.url).searchParams;
  return schema.parse(Object.fromEntries(sp.entries()));
}
