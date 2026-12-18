import type { SqlDriverAdapterFactory } from "@prisma/client/runtime/client";
import { PrismaClient } from "../../src/generated/prisma/client.js";

export interface RecordedQuery {
  sql: string;
  args: unknown[];
}

const INT64 = 1 as const; // ColumnTypeEnum.Int64

/**
 * A PrismaClient whose driver adapter records the SQL Prisma generates instead of running it.
 * Prisma compiles queries in-process, so this shows the exact SQL (WHERE, ORDER BY, LIKE escaping)
 * without a database. Results are empty: COUNT queries return 0, everything else no rows.
 */
export function createRecordingPrisma(): { prisma: PrismaClient; queries: RecordedQuery[] } {
  const queries: RecordedQuery[] = [];
  const info = { provider: "postgres" as const, adapterName: "recording" };

  const queryable = {
    ...info,
    queryRaw: (query: { sql: string; args: unknown[] }) => {
      queries.push({ sql: query.sql, args: query.args });
      const isCount = /COUNT\(/i.test(query.sql);
      return Promise.resolve(
        isCount
          ? { columnNames: ["_count$_all"], columnTypes: [INT64], rows: [[0]] }
          : { columnNames: [], columnTypes: [] as (typeof INT64)[], rows: [] },
      );
    },
    executeRaw: (query: { sql: string; args: unknown[] }) => {
      queries.push({ sql: query.sql, args: query.args });
      return Promise.resolve(0);
    },
  };

  const adapter: SqlDriverAdapterFactory = {
    ...info,
    connect: () =>
      Promise.resolve({
        ...queryable,
        executeScript: () => Promise.resolve(),
        startTransaction: () =>
          Promise.resolve({
            ...queryable,
            options: { usePhantomQuery: false },
            commit: () => Promise.resolve(),
            rollback: () => Promise.resolve(),
          }),
        dispose: () => Promise.resolve(),
      }),
  };

  return { prisma: new PrismaClient({ adapter }), queries };
}
