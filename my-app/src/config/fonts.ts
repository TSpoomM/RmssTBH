import localFont from "next/font/local";

export const fontSans = localFont({
  src: [
    {
      path: "../../public/font/IBMPlexSansThai-Regular.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../public/font/IBMPlexSansThai-Medium.ttf",
      weight: "500",
      style: "normal",
    },
    {
      path: "../../public/font/IBMPlexSansThai-Bold.ttf",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-sans",
  display: "swap",
});

export const fontMono = localFont({
  src: "../../public/font/IBMPlexSans-Regular.ttf",
  variable: "--font-mono",
  display: "swap",
});
