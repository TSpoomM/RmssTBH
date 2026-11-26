// The roles page. English is typed by the Thai text, so a missing key fails to compile.
const th = {
  title: "สิทธิ์ผู้ใช้",
  description:
    "กำหนดว่าใครเป็น admin หรือ super admin ทุกคนที่ไม่อยู่ในรายการเป็น user",
  roles: {
    user: "User",
    admin: "Admin",
    superAdmin: "Super admin",
  },
  roleHints: {
    user: "ดูทุก dashboard, export, ดูหน้าแนะนำบ่อ และสร้าง template",
    admin:
      "ทำได้ทุกอย่างที่ user ทำได้ + นำเข้า ลบ และล้างข้อมูล, แก้เกรดลูกค้า, แก้หรือลบ template ที่แชร์ของคนอื่น",
    superAdmin:
      "ทำได้ทุกอย่างที่ admin ทำได้ + ดูบันทึกการใช้งาน และกำหนดสิทธิ์ผู้ใช้",
  },
  form: {
    title: "กำหนดสิทธิ์",
    account: "พนักงาน",
    accountPlaceholder: "เลือกพนักงาน",
    accountSearch: "ค้นหาชื่อ ชื่อผู้ใช้ หรือรหัสพนักงาน",
    noMatch: "ไม่พบพนักงาน",
    allRoles: "ทั้งหมด",
    role: "สิทธิ์",
    save: "บันทึก",
  },
  list: {
    title: "ผู้ที่มีสิทธิ์มากกว่า user",
    employee: "พนักงาน",
    role: "สิทธิ์",
    updated: "แก้ไขล่าสุด",
    empty: "ยังไม่มีใครเป็น admin หรือ super admin",
    fromEnv: "กำหนดใน SUPER_ADMIN_IDS",
    changeRole: (name: string) => `เปลี่ยนสิทธิ์ของ ${name}`,
    you: "คุณ",
  },
  messages: {
    saved: (name: string, role: string) => `ตั้ง ${name} เป็น ${role} แล้ว`,
    notFound: "ไม่พบบัญชีนี้ หรือพบมากกว่าหนึ่งบัญชี",
    fromEnv: "สิทธิ์ของคนนี้กำหนดใน SUPER_ADMIN_IDS แก้จากหน้านี้ไม่ได้",
    self: "เปลี่ยนสิทธิ์ของตัวเองไม่ได้",
    missingTable:
      "ยังไม่มีตาราง tb_user_roles ในฐานข้อมูล ให้สร้างตามที่ README (Database) บอกไว้ก่อน",
    failed: "บันทึกสิทธิ์ไม่สำเร็จ",
  },
};

const en: typeof th = {
  title: "User roles",
  description:
    "Who is an admin or a super admin. Everyone not listed is a user.",
  roles: {
    user: "User",
    admin: "Admin",
    superAdmin: "Super admin",
  },
  roleHints: {
    user: "Views every dashboard, exports, uses the storage page and makes templates",
    admin:
      "Everything a user can + imports, deletes and cleans data, edits customer grades, changes or deletes other people's shared templates",
    superAdmin:
      "Everything an admin can + reads the activity logs and sets user roles",
  },
  form: {
    title: "Set a role",
    account: "Employee",
    accountPlaceholder: "Choose an employee",
    accountSearch: "Search name, username or employee id",
    noMatch: "No matching employee",
    allRoles: "All",
    role: "Role",
    save: "Save",
  },
  list: {
    title: "Everyone above user",
    employee: "Employee",
    role: "Role",
    updated: "Last changed",
    empty: "No one is an admin or a super admin yet",
    fromEnv: "Set in SUPER_ADMIN_IDS",
    changeRole: (name) => `Change ${name}'s role`,
    you: "You",
  },
  messages: {
    saved: (name, role) => `${name} is now ${role}`,
    notFound: "No such account, or more than one",
    fromEnv: "This person's role is set in SUPER_ADMIN_IDS, not here",
    self: "You cannot change your own role",
    missingTable:
      "The tb_user_roles table is missing; create it as the README (Database) says",
    failed: "Could not save the role",
  },
};

export const rolesPage = { th, en };
