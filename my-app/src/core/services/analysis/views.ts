import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type {
  AnalysisViewModel,
  AnalysisViewScope,
} from "@/src/core/models/analysis";
import type { LanguageMode } from "@/src/lib/navigation";

import { getPresetLabel } from "@/src/components/pages/analysis/presetPresentation";
import { analysisReportTemplates } from "@/src/core/domain/analysis/presets";
import { presetToWidgets } from "@/src/core/domain/analysis/widgets";
import { buildAnalysisQuery } from "@/src/lib/analysisQuery";
import { dbPool } from "@/src/lib/db";

export const analysisViewTableName = "tb_analysis_views";
export const maxAnalysisViewNameLength = 80;
/** The longest query the table's `query` column holds. */
export const maxAnalysisViewQueryLength = 2048;

type AnalysisViewRow = RowDataPacket & {
  id: number;
  name: string;
  query: string;
  scope: AnalysisViewScope;
  owner: string;
  templateKey: string | null;
  hidden: number;
  updatedAt: Date | string | null;
};

/** What a template is saved as. */
export type AnalysisViewInput = {
  name: string;
  query: string;
  scope: AnalysisViewScope;
};

// A built-in template's own id is its place in the list, negative, until
// someone edits it and it gets a row.
export const builtInViewId = (index: number) => -(index + 1);
const builtInAt = (id: number) =>
  id < 0 ? analysisReportTemplates[-id - 1] : undefined;

// A deleted built-in keeps a row, so it stays deleted; its name is a
// placeholder no one would type, so it never takes a real name.
const hiddenName = (templateId: string) => `~hidden:${templateId}`;

const isoDate = (value: Date | string | null) =>
  new Date(value ?? Date.now()).toISOString();

/**
 * Report templates of the custom page. Shared ones (the built-in report
 * templates among them) everyone sees and anyone may edit or delete;
 * personal ones only their owner sees.
 */
export class AnalysisViewService {
  /**
   * Templates are a convenience: when their table cannot be reached the
   * workspace still works, with only the built-ins to open.
   */
  async listOrNone(
    owner: string | null,
    language: LanguageMode,
  ): Promise<AnalysisViewModel[]> {
    try {
      return await this.list(owner, language);
    } catch (error) {
      console.error("loading saved analysis views failed", error);

      return this.merge([], language);
    }
  }

  /** The built-ins, then shared and personal templates, each by name. */
  async list(
    owner: string | null,
    language: LanguageMode,
  ): Promise<AnalysisViewModel[]> {
    const [rows] = await dbPool.query<AnalysisViewRow[]>(
      `
        SELECT \`id\`, \`name\`, \`query\`, \`scope\`, \`owner\`,
          \`template_key\` AS templateKey, \`hidden\`,
          \`updated_at\` AS updatedAt
        FROM \`${analysisViewTableName}\`
        WHERE \`scope\` = 'shared' OR (\`scope\` = 'personal' AND \`owner\` = ?)
        ORDER BY \`name\` ASC
      `,
      [owner ?? ""],
    );

    return this.merge(rows, language);
  }

  private merge(
    rows: AnalysisViewRow[],
    language: LanguageMode,
  ): AnalysisViewModel[] {
    const toView = (row: AnalysisViewRow): AnalysisViewModel => ({
      id: Number(row.id),
      name: row.name,
      query: row.query,
      scope: row.scope,
      templateId: row.templateKey ?? undefined,
      updatedAt: isoDate(row.updatedAt),
    });
    const builtIns = analysisReportTemplates.flatMap((template, index) => {
      const row = rows.find((item) => item.templateKey === template.id);

      if (row) return row.hidden ? [] : [toView(row)];

      return [
        {
          id: builtInViewId(index),
          name: getPresetLabel(template, language),
          query: buildAnalysisQuery(presetToWidgets(template.widgets)),
          scope: "shared" as const,
          templateId: template.id,
          updatedAt: isoDate(null),
        },
      ];
    });

    return [
      ...builtIns,
      ...rows
        .filter((row) => !row.templateKey && row.scope === "shared")
        .map(toView),
      ...rows.filter((row) => row.scope === "personal").map(toView),
    ];
  }

  /** A new template; throws ER_DUP_ENTRY when its name is taken there. */
  async create(input: AnalysisViewInput, owner: string) {
    const [result] = await dbPool.query<ResultSetHeader>(
      `
        INSERT INTO \`${analysisViewTableName}\`
          (\`name\`, \`query\`, \`scope\`, \`owner\`)
        VALUES (?, ?, ?, ?)
      `,
      [
        input.name,
        input.query,
        input.scope,
        input.scope === "personal" ? owner : "",
      ],
    );

    return result.insertId;
  }

  /**
   * Overwrites a template: its name, charts, and who sees it. A built-in
   * (negative id) gets its row now and stays shared. False when there is no
   * such template, or it is someone else's; throws ER_DUP_ENTRY when the
   * name is taken.
   */
  async update(
    id: number,
    input: AnalysisViewInput,
    owner: string,
  ): Promise<boolean> {
    const template = builtInAt(id);

    if (template) {
      const existing = await this.findTemplateRow(template.id);

      if (existing !== null) {
        return this.update(existing, { ...input, scope: "shared" }, owner);
      }
      await dbPool.query(
        `
          INSERT INTO \`${analysisViewTableName}\`
            (\`name\`, \`query\`, \`scope\`, \`owner\`, \`template_key\`)
          VALUES (?, ?, 'shared', '', ?)
        `,
        [input.name, input.query, template.id],
      );

      return true;
    }
    const [result] = await dbPool.query<ResultSetHeader>(
      `
        UPDATE \`${analysisViewTableName}\`
        SET \`name\` = ?, \`query\` = ?, \`hidden\` = 0,
          \`scope\` = IF(\`template_key\` IS NULL, ?, 'shared'),
          \`owner\` = IF(\`template_key\` IS NULL AND ? = 'personal', ?, '')
        WHERE \`id\` = ?
          AND (\`scope\` = 'shared' OR \`owner\` = ?)
      `,
      [input.name, input.query, input.scope, input.scope, owner, id, owner],
    );

    return result.affectedRows > 0 || this.exists(id, owner);
  }

  /** Deletes a template; a built-in is hidden instead, so it stays gone. */
  async delete(id: number, owner: string) {
    const template = builtInAt(id);

    if (template) {
      const existing = await this.findTemplateRow(template.id);

      if (existing === null) {
        await dbPool.query(
          `
            INSERT INTO \`${analysisViewTableName}\`
              (\`name\`, \`query\`, \`scope\`, \`owner\`, \`template_key\`, \`hidden\`)
            VALUES (?, '', 'shared', '', ?, 1)
          `,
          [hiddenName(template.id), template.id],
        );

        return;
      }
      id = existing;
    }
    // A built-in's row: hidden, under a name no one would take.
    await dbPool.query(
      `
        UPDATE \`${analysisViewTableName}\`
        SET \`hidden\` = 1, \`name\` = CONCAT('~hidden:', \`template_key\`)
        WHERE \`id\` = ? AND \`template_key\` IS NOT NULL
      `,
      [id],
    );
    await dbPool.query(
      `
        DELETE FROM \`${analysisViewTableName}\`
        WHERE \`id\` = ? AND \`template_key\` IS NULL
          AND (\`scope\` = 'shared' OR \`owner\` = ?)
      `,
      [id, owner],
    );
  }

  private async findTemplateRow(templateId: string) {
    const [rows] = await dbPool.query<RowDataPacket[]>(
      `SELECT \`id\` FROM \`${analysisViewTableName}\` WHERE \`template_key\` = ?`,
      [templateId],
    );

    return rows.length ? Number(rows[0].id) : null;
  }

  // Unchanged rows may count as not affected, so look for the template.
  private async exists(id: number, owner: string) {
    const [rows] = await dbPool.query<RowDataPacket[]>(
      `
        SELECT 1 FROM \`${analysisViewTableName}\`
        WHERE \`id\` = ? AND (\`scope\` = 'shared' OR \`owner\` = ?)
      `,
      [id, owner],
    );

    return rows.length > 0;
  }
}
