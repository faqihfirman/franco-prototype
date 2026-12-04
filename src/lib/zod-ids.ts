import { z } from "zod";

/**
 * ID baris: 8-4-4-4-12 heksadesimal. Sengaja tidak memakai `z.string().uuid()` karena Zod 4 hanya
 * menerima UUID RFC 4122 (versi dan varian benar), sedangkan ID seeder dibuat dari hash dan tidak
 * memenuhi aturan itu. Keamanan akses tidak bergantung pada bentuk ID, tetapi pada filter sesi.
 */
export const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const zid = z.string().regex(uuidRe, "ID tidak valid");
