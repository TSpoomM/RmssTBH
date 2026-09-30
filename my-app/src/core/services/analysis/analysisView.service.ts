import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type { AnalysisViewModel } from "@/src/core/models/analysis/analysisWidget.model";
import { dbPool } from "@/src/lib/db";

export const analysisViewTableName = "tb_analysis_views";
export const maxAnalysisViewNameLength = 80;

type AnalysisViewRow = RowDataPacket & {
  id: number;
  name: string;
  query: string;
  updatedAt: Date | string | null;
};

// The project has no migration runner, so the table is created on first use.
const createTableSql = `
  CREATE TABLE IF NOT EXISTS \`${analysisViewTableName}\` (
    \`id\` INT UNSIGNED NOT NULL AUTO_INCREMENT,
    \`name\` VARCHAR(${maxAnalysisViewNameLength}) NOT NULL,
    \`query\` VARCHAR(2048) NOT NULL,
    \`created_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    \`updated_at\` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (\`id\`),
    UNIQUE KEY \`uq_analysis_view_name\` (\`name\`)
  ) ENGINE = InnoDB DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_unicode_ci
`;

declare global {
  var analysisViewTableReady: Promise<void> | undefined;
}

// Saved views are shared by everyone who opens the page; there are no accounts
// in this app, so a view has no owner.
export class AnalysisViewService {
  async list(): Promise<AnalysisViewModel[]> {
    await this.ensureTable();

    const [rows] = await dbPool.query<AnalysisViewRow[]>(`
      SELECT \`id\`, \`name\`, \`query\`, \`updated_at\` AS updatedAt
      FROM \`${analysisViewTableName}\`
      ORDER BY \`name\` ASC
    `);

    return rows.map((row) => ({
      id: Number(row.id),
      name: row.name,
      query: row.query,
      updatedAt: new Date(row.updatedAt ?? Date.now()).toISOString(),
    }));
  }

  /** Saving under an existing name overwrites that view. */
  async save(name: string, query: string) {
    await this.ensureTable();

    const [result] = await dbPool.query<ResultSetHeader>(
      `
        INSERT INTO \`${analysisViewTableName}\` (\`name\`, \`query\`)
        VALUES (?, ?)
        ON DUPLICATE KEY UPDATE \`query\` = VALUES(\`query\`)
      `,
      [name, query],
    );

    return result.insertId;
  }

  async delete(id: number) {
    await this.ensureTable();

    await dbPool.query(
      `DELETE FROM \`${analysisViewTableName}\` WHERE \`id\` = ?`,
      [id],
    );
  }

  private ensureTable() {
    return (globalThis.analysisViewTableReady ??= dbPool
      .query(createTableSql)
      .then(() => undefined)
      .catch((error: unknown) => {
        globalThis.analysisViewTableReady = undefined;

        throw error;
      }));
  }
}
