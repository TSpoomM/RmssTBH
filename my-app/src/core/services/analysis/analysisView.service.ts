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

// Saved views are shared by everyone who opens the page; there are no accounts
// in this app, so a view has no owner.
export class AnalysisViewService {
  async list(): Promise<AnalysisViewModel[]> {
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
    await dbPool.query(
      `DELETE FROM \`${analysisViewTableName}\` WHERE \`id\` = ?`,
      [id],
    );
  }
}
