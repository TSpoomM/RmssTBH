// The login page. English is typed by the Thai text, so a missing key fails to compile.
const th = {
  login: {
    title: "เข้าสู่ระบบ",
    welcome: "ยินดีต้อนรับกลับ",
    subtitle: "ลงชื่อเข้าใช้เพื่อดูข้อมูลการรับยางและคุณภาพวัตถุดิบ",
    username: "ชื่อผู้ใช้",
    usernamePlaceholder: "กรอกชื่อผู้ใช้",
    password: "รหัสผ่าน",
    passwordPlaceholder: "กรอกรหัสผ่าน",
    showPassword: "แสดงรหัสผ่าน",
    hidePassword: "ซ่อนรหัสผ่าน",
    remember: "จดจำฉันไว้",
    forgot: "ลืมรหัสผ่าน?",
    submit: "เข้าสู่ระบบ",
    submitting: "กำลังเข้าสู่ระบบ…",
    errors: {
      missing: "กรอกชื่อผู้ใช้และรหัสผ่าน",
      invalid: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง",
      failed: "เข้าสู่ระบบไม่สำเร็จ ลองใหม่อีกครั้ง",
    },
    help: "มีปัญหาการเข้าใช้งาน? ติดต่อฝ่าย IT",
    brandTitle: "ระบบวิเคระห์ยางอัจฉริยะ",
    brandText:
      "ติดตามการรับยาง คุณภาพ ความเสี่ยงของแต่ละสาขา รวมถึง แนะนำบ่อ ครบในที่เดียว",
    highlights: {
      intake: "ปริมาณการรับยาง รายวัน - รายปี",
      drc: "ติดตามคุณภาพแยกสาขาและพื้นที่",
      quality: "ผลแล็บ และ รายงาน Excel",
    },
  },
};

const en: typeof th = {
  login: {
    title: "Sign in",
    welcome: "Welcome back",
    subtitle: "Sign in to see rubber intake and raw material quality.",
    username: "Username",
    usernamePlaceholder: "Enter your username",
    password: "Password",
    passwordPlaceholder: "Enter your password",
    showPassword: "Show password",
    hidePassword: "Hide password",
    remember: "Remember me",
    forgot: "Forgot password?",
    submit: "Sign in",
    submitting: "Signing in…",
    errors: {
      missing: "Enter your username and password.",
      invalid: "Wrong username or password.",
      failed: "Couldn't sign in. Please try again.",
    },
    help: "Trouble signing in? Contact IT.",
    brandTitle: "Raw Material Smart System",
    brandText:
      "Rubber intake, %DRC, lab quality and supplier risk, all in one place.",
    highlights: {
      intake: "Intake from daily to yearly",
      drc: "%DRC by branch and area",
      quality: "Lab results and Excel reports",
    },
  },
};

export const login = { th, en };
