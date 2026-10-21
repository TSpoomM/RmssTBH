# RMSS-TBH

Dashboard สำหรับวิเคราะห์การรับซื้อวัตถุดิบยาง: ปริมาณรับซื้อ, Top 10 ผู้ขาย/จังหวัด, %DRC,
ความครอบคลุมการทดสอบและคุณภาพ, และความเสี่ยงการพึ่งพาผู้ขาย

Next.js 16 (App Router) · React 19 · HeroUI v3 · Tailwind 4 · Highcharts · MySQL (mysql2)

## เริ่มใช้งาน

```bash
cd my-app
npm ci
# ตั้งค่า DB_HOST, DB_USER, DB_PASSWORD, DB_NAME ใน .env.local
npm run dev                  # http://localhost:5000
```

เตรียมตาราง `tb_material_imports` และ `tb_analysis_views` รวมถึงคอลัมน์
`tb_materials.rmss_import_batch_id` ใน MySQL ก่อนเริ่มแอป และผูกข้อมูลเดิมกับ import batch เริ่มต้น
สามารถตั้งค่าตัวแปร `DB_*` ผ่านสภาพแวดล้อมแทน `.env.local` ได้ และกำหนด `DB_PORT` ได้ (ค่าเริ่มต้น 3306)

| คำสั่ง | หน้าที่ |
| --- | --- |
| `npm run dev` | dev server (port 5000) |
| `npm run build` / `npm start` | build / รัน production |
| `npm test` | unit test (vitest) |

## โครงสร้าง

```
my-app/
└─ src/
   ├─ app/
   │  ├─ (dashboard)/       purchasing, top-vendors, drc, quality, risk, analysis
   │  ├─ (pages)/           import, sandbox (sandbox เปิดเฉพาะ dev)
   │  └─ api/health
   ├─ components/
   │  ├─ analysis/, charts/, dashboard/, layout/, ui/
   ├─ core/
   │  ├─ application.ts     page registry + site config
   │  ├─ models/            type ของข้อมูล
   │  ├─ domain/            กฎธุรกิจและรายการ metric/preset
   │  └─ services/          analysis/, import/, summary/
   ├─ hooks/                React hook สำหรับสถานะภาษาฝั่ง client
   ├─ i18n/                 ข้อความภาษาไทยและอังกฤษ
   └─ lib/                  db, formatters, chartData, dashboardFilter ฯลฯ
```

ตัวกรองทั้งหมดอยู่ใน URL search params (`lib/dashboardFilter.ts`) แต่ละหน้าเป็น Server Component
ที่สร้าง service ตามโดเมนที่ต้องใช้แล้วดึงข้อมูลแบบขนาน
ทะเบียนหน้าและ URL อยู่ใน `core/application.ts`; ข้อความเมนูอยู่ใน `i18n/dictionary.ts`
และไอคอนเมนูอยู่ใน `components/layout/navigationIcons.ts`

## Import data

Open **Import data** from the Tools menu. Give the commit a name (default `new`);
each CSV file becomes one named data set in the import history. Download the template and keep its column headers. Use
UTF-8 and ISO dates (`YYYY-MM-DD`). Files are limited to 5 MB and 10,000 data
rows. The whole file is validated and inserted in one transaction.

Select one or more data sets to remove every row contributed by those imports.
The original contents of `tb_materials` appear as an initial data set.
The database schema is managed directly in MySQL. The app user needs `SELECT`,
`INSERT`, `UPDATE`, and `DELETE` privileges.

## Environment variables

กำหนด `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` และ `DB_PORT` (ถ้าไม่ใช้ 3306)
ผ่านตัวแปรสภาพแวดล้อมหรือไฟล์ `my-app/.env.local` ซึ่งถูกละเว้นโดย Git
