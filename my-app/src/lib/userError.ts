/**
 * An error whose message is written for the person using the app, such as a
 * bad row in an import file. Any other error (a database failure, a bug) may
 * carry table names or SQL, so only its fallback text reaches the browser.
 */
export class UserError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UserError";
  }
}

export const publicErrorMessage = (error: unknown, fallback: string) =>
  error instanceof UserError ? error.message : fallback;
