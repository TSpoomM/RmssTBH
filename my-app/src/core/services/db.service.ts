import mysql, { type Pool, type RowDataPacket } from "mysql2/promise";

export class DbService {
  private pool: Pool | null = null;

  private getPool(): Pool {
    if (!this.pool) {
      this.pool = mysql.createPool({
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT ?? 3306),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME,
        waitForConnections: true,
        connectionLimit: 10,
      });
    }

    return this.pool;
  }

  async query<T extends RowDataPacket[]>(sql: string): Promise<T> {
    const [rows] = await this.getPool().query<T>(sql);

    return rows;
  }
}

export const dbService = new DbService();
