import mysql, { Pool, RowDataPacket, ResultSetHeader } from 'mysql2/promise';

let pool: Pool | null = null;

export function getPool(): Pool {
  if (!pool) {
    pool = mysql.createPool({
      host: process.env.MYSQL_HOST || 'localhost',
      port: parseInt(process.env.MYSQL_PORT || '3306'),
      user: process.env.MYSQL_USER || 'root',
      password: process.env.MYSQL_PASSWORD || '',
      database: process.env.MYSQL_DATABASE || 'r4_showdown',
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
    });
  }
  return pool;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Params = any[];

// Helper: run a SELECT query and return rows
export async function query<T extends RowDataPacket[]>(
  sql: string,
  params?: Params
): Promise<T> {
  const db = getPool();
  const [rows] = await db.execute<T>(sql, params);
  return rows;
}

// Helper: run an INSERT/UPDATE/DELETE and return result
export async function execute(
  sql: string,
  params?: Params
): Promise<ResultSetHeader> {
  const db = getPool();
  const [result] = await db.execute<ResultSetHeader>(sql, params);
  return result;
}

// Helper: generate a UUID
export function uuid(): string {
  return crypto.randomUUID();
}

// Check if MySQL is configured
export function isDBConfigured(): boolean {
  return !!(process.env.MYSQL_HOST && process.env.MYSQL_DATABASE);
}
