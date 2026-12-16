import { Pool, types } from "pg";
import { config } from "./config";

// PostgreSQL returns BIGINT (type id 20) as a string by default. Our ids fit safely in a JS number.
types.setTypeParser(20, (value) => Number.parseInt(value, 10));

export const pool = new Pool({ connectionString: config.DATABASE_URL });

const snakeToCamelCase = (name: string) => name.replace(/_([a-z0-9])/g, (_, letter: string) => letter.toUpperCase());

/** Runs a SQL query and converts column names from snake_case to camelCase. */
export async function queryRows<Row extends object>(sql: string, parameters: unknown[] = []): Promise<Row[]> {
  const result = await pool.query(sql, parameters);
  return result.rows.map(
    (row) => Object.fromEntries(Object.entries(row).map(([column, value]) => [snakeToCamelCase(column), value])) as Row,
  );
}
