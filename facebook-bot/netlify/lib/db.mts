import { getDatabase } from "@netlify/database";

type Rows<T> = { rows: T[]; rowCount: number | null };
export type Query = <T = any>(text: string, params?: unknown[]) => Promise<Rows<T>>;

type Client = { query(text: string, params?: unknown[]): Promise<any>; release(): void };
type Pool = { query(text: string, params?: unknown[]): Promise<any>; connect(): Promise<Client> };

let db: Pool | undefined;
const pool = () => (db ??= getDatabase().pool as unknown as Pool);

export const q: Query = (text, params) => pool().query(text, params);

export async function tx<T>(work: (q: Query) => Promise<T>): Promise<T> {
  const c = await pool().connect();
  try {
    await c.query("BEGIN");
    const out = await work((text, params) => c.query(text, params));
    await c.query("COMMIT");
    return out;
  } catch (e) {
    await c.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}

export async function setting<T = Record<string, any>>(key: string): Promise<Partial<T>> {
  return (await q("SELECT data FROM settings WHERE key = $1", [key])).rows[0]?.data ?? {};
}
export const saveSetting = (key: string, data: object) =>
  q("INSERT INTO settings VALUES ($1, $2) ON CONFLICT (key) DO UPDATE SET data = settings.data || EXCLUDED.data", [key, JSON.stringify(data)]);

let kept: { session: string; verify: string; sheet: string } | undefined;
export async function secrets() {
  return (kept ??= (await setting("secrets")) as any)!;
}
export const env = (k: string) => process.env[k]?.trim() || "";
