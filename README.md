# RMSS-TBH

Dashboard สำหรับวิเคราะห์การรับซื้อวัตถุดิบยาง: ปริมาณรับซื้อ, Top 10 ผู้ขาย/จังหวัด, %DRC,
ความครอบคลุมการทดสอบและคุณภาพ, และความเสี่ยงการพึ่งพาผู้ขาย

Next.js 16 (App Router) · React 19 · HeroUI v3 · Tailwind 4 · Highcharts · MySQL (mysql2)

## เริ่มใช้งาน

```bash
npm install
cp .env.example .env.local   # แล้วกรอกค่า DB_*
npm run dev                  # http://localhost:5000
```

| คำสั่ง | หน้าที่ |
| --- | --- |
| `npm run dev` | dev server (port 5000) |
| `npm run build` / `npm start` | build / รัน production |
| `npm test` | unit test (vitest) |

## โครงสร้าง

```
src/
├─ app/
│  ├─ (dashboard)/   purchasing, top-vendors, drc, quality, risk
│  ├─ (pages)/       analysis, sandbox (sandbox เปิดเฉพาะ dev)
│  └─ api/health
├─ components/
│  ├─ charts/        Chart wrapper + Highcharts renderer
│  ├─ dashboard/     ส่วนประกอบเฉพาะหน้า dashboard และตัวกรอง
│  ├─ layout/        sidebar, themeSwitch, pageHeader, panel, kpiTile
│  └─ ui/            wrapper ของ HeroUI
├─ core/
│  ├─ application.ts        page registry + site config
│  ├─ models/               type ของข้อมูล
│  └─ services/summary/     query ต่อโดเมน (purchasing, vendor, quality, drc)
│                           สืบทอดจาก MaterialQueryService (filter + SQL กลาง)
└─ lib/              db, formatters, chartData, dashboardFilter ฯลฯ
```

ตัวกรองทั้งหมดอยู่ใน URL search params (`lib/dashboardFilter.ts`) แต่ละหน้าเป็น Server Component
ที่สร้าง service ตามโดเมนที่ต้องใช้แล้วดึงข้อมูลแบบขนาน

## Environment variables

ดู [.env.example](.env.example)
