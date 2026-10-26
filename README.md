# RMSS-TBH

A dashboard for viewing and analyzing rubber raw material purchases, including purchase volume, quality, and vendor data.

## Setup

1. Install Node.js and prepare the project MySQL database with the `tb_materials`, `tb_material_imports`, and `tb_analysis_views` tables.
2. Install dependencies:

   ```bash
   cd my-app
   npm ci
   ```

3. Create `my-app/.env.local` with your database connection settings:

   ```env
   DB_HOST=localhost
   DB_USER=your_user
   DB_PASSWORD=your_password
   DB_NAME=your_database
   DB_PORT=3306
   ```

4. Start the app and open `http://localhost:5000`:

   ```bash
   npm run dev
   ```
