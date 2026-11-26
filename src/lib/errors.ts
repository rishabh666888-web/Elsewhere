export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}
export const unauthorized = (m = "Sign in to continue.") => new ApiError(401, "AUTH_REQUIRED", m);
export const forbidden = (m = "You are not permitted to do that.") => new ApiError(403, "FORBIDDEN", m);
export const notFound = (m = "Not found.") => new ApiError(404, "NOT_FOUND", m);
export const conflict = (m: string, code = "CONFLICT") => new ApiError(409, code, m);
export const badRequest = (m: string, details?: unknown) => new ApiError(400, "BAD_REQUEST", m, details);
export const tooMany = (m = "Slow down a moment.") => new ApiError(429, "RATE_LIMITED", m);
