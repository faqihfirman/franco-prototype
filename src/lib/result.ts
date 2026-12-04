export type AppError = { code: string; message: string };
export type Result<T> = { ok: true; data: T } | { ok: false; error: AppError };
export type Paged<T> = { rows: T[]; total: number; page: number; pageSize: number };

export type ErrorCode =
  | "VALIDATION" // 400
  | "UNAUTHENTICATED" // 401
  | "FORBIDDEN" // 403
  | "NOT_FOUND" // 404
  | "CONFLICT" // 409
  | "INTERNAL"; // 500

export const HTTP_STATUS: Record<ErrorCode, number> = {
  VALIDATION: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INTERNAL: 500,
};

/** Dilempar di service, diubah menjadi Result oleh `run`. */
export class AppException extends Error {
  constructor(
    public code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export const ok = <T>(data: T): Result<T> => ({ ok: true, data });
export const fail = (code: string, message: string): Result<never> => ({
  ok: false,
  error: { code, message },
});

export const bad = (message: string) => new AppException("VALIDATION", message);
export const forbidden = (message = "Anda tidak berhak melakukan aksi ini.") =>
  new AppException("FORBIDDEN", message);
export const notFound = (message = "Data tidak ditemukan.") => new AppException("NOT_FOUND", message);
export const conflict = (message: string) => new AppException("CONFLICT", message);

/** Menjalankan fungsi service dan mengubah pengecualian menjadi Result. */
export async function run<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    return ok(await fn());
  } catch (e) {
    if (e instanceof AppException) return fail(e.code, e.message);
    if (e && typeof e === "object" && "digest" in e) throw e; // redirect() dan notFound() Next
    if (e && typeof e === "object" && "issues" in e) {
      const issues = (e as { issues: { message: string; path: (string | number)[] }[] }).issues;
      return fail("VALIDATION", issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
    }
    console.error(e);
    return fail("INTERNAL", "Terjadi kesalahan pada server.");
  }
}

/** Mengambil data dari Result atau melempar AppException (untuk panggilan antar modul). */
export function unwrap<T>(r: Result<T>): T {
  if (r.ok) return r.data;
  throw new AppException(r.error.code as ErrorCode, r.error.message);
}
