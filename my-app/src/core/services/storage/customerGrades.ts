import type { ResultSetHeader, RowDataPacket } from "mysql2";
import type {
  CustomerGradeInput,
  CustomerGradeModel,
} from "@/src/core/models/storage";
import type { StorageQualityLimit } from "@/src/core/models/storage";

import { dbPool } from "@/src/lib/db";
import {
  defaultStoragePriorities,
  parseStoragePriorities,
  storageGradeKeys,
  storageGradeLimits,
} from "@/src/core/domain/storage/quality";

export const customerGradeTableName = "tb_customer_grades";
export const customerGradeFactoryTableName = "tb_customer_grade_factories";
export const maxCustomerLength = 120;
export const maxGradeLength = 80;

type CustomerGradeRow = RowDataPacket &
  Record<string, number | string | null> & {
    id: number;
    customer: string;
    grade: string;
    factoryCodes: string | null;
    priorities?: string | null;
  };

/** The column holding a limit, such as `pri_min` or `mv_max`. */
export const limitColumn = ({
  key,
  bound,
}: Omit<StorageQualityLimit, "value">) => `${key}_${bound}`;

/** The column holding a quality's tolerance, such as `pri_tol`. */
export const toleranceColumn = (key: string) => `${key}_tol`;

const quote = (column: string) => `\`${column}\``;
const limitColumns = storageGradeLimits.map(limitColumn);
const toleranceColumns = storageGradeKeys.map(toleranceColumn);

/** Thrown when a customer already has a grade of that name. */
export class DuplicateGradeError extends Error {}

// Grades are shared by everyone who opens the page; there are no accounts
// in this app, so a grade has no owner.
export class CustomerGradeService {
  async list(): Promise<CustomerGradeModel[]> {
    const [rows] = await dbPool.query<CustomerGradeRow[]>(`
      SELECT grade.id, grade.customer, grade.grade, grade.priorities,
        ${[...limitColumns, ...toleranceColumns].map((column) => `grade.${quote(column)}`).join(", ")},
        GROUP_CONCAT(factory.factory_code ORDER BY factory.factory_code SEPARATOR ',') AS factoryCodes
      FROM ${quote(customerGradeTableName)} AS grade
      LEFT JOIN ${quote(customerGradeFactoryTableName)} AS factory
        ON factory.grade_id = grade.id
      GROUP BY grade.id
      ORDER BY grade.customer ASC, grade.grade ASC
    `);

    return rows.map((row) => ({
      id: Number(row.id),
      customer: row.customer,
      grade: row.grade,
      factoryCodes: row.factoryCodes ? row.factoryCodes.split(",") : [],
      // Grades saved before priorities existed use the usual order.
      priorities:
        row.priorities === null || row.priorities === undefined
          ? defaultStoragePriorities
          : parseStoragePriorities(row.priorities),
      limits: storageGradeLimits.flatMap((limit) => {
        const value = row[limitColumn(limit)];

        return value === null || value === undefined
          ? []
          : [{ ...limit, value: Number(value) }];
      }),
      tolerances: Object.fromEntries(
        storageGradeKeys.flatMap((key) => {
          const value = row[toleranceColumn(key)];

          return value === null || value === undefined || Number(value) <= 0
            ? []
            : [[key, Number(value)]];
        }),
      ),
    }));
  }

  /** Adds the grade, or updates it when `id` is set; returns its id. */
  async save(input: CustomerGradeInput) {
    const values = [
      input.customer,
      input.grade,
      input.priorities.join(","),
      ...storageGradeLimits.map(
        ({ key, bound }) =>
          input.limits.find(
            (limit) => limit.key === key && limit.bound === bound,
          )?.value ?? null,
      ),
      ...storageGradeKeys.map((key) => input.tolerances[key] ?? null),
    ];
    const columns = [
      "customer",
      "grade",
      "priorities",
      ...limitColumns,
      ...toleranceColumns,
    ];
    const connection = await dbPool.getConnection();

    try {
      await connection.beginTransaction();
      let id = input.id;

      if (id) {
        await connection.query(
          `UPDATE ${quote(customerGradeTableName)}
           SET ${columns.map((column) => `${quote(column)} = ?`).join(", ")}
           WHERE id = ?`,
          [...values, id],
        );
        await connection.query(
          `DELETE FROM ${quote(customerGradeFactoryTableName)} WHERE grade_id = ?`,
          [id],
        );
      } else {
        const [result] = await connection.query<ResultSetHeader>(
          `INSERT INTO ${quote(customerGradeTableName)} (${columns.map(quote).join(", ")})
           VALUES (${columns.map(() => "?").join(", ")})`,
          values,
        );

        id = result.insertId;
      }
      if (input.factoryCodes.length) {
        await connection.query(
          `INSERT INTO ${quote(customerGradeFactoryTableName)} (grade_id, factory_code) VALUES ?`,
          [input.factoryCodes.map((code) => [id, code])],
        );
      }
      await connection.commit();

      return id;
    } catch (error) {
      await connection.rollback();
      if ((error as { code?: string }).code === "ER_DUP_ENTRY")
        throw new DuplicateGradeError();
      throw error;
    } finally {
      connection.release();
    }
  }

  // The grade's factories go with it (ON DELETE CASCADE).
  async delete(id: number) {
    await dbPool.query(
      `DELETE FROM ${quote(customerGradeTableName)} WHERE id = ?`,
      [id],
    );
  }
}
