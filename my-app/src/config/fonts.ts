import localFont from "next/font/local";

export const fontSans = localFont({
  src: [
    {
      path: "../fonts/IBMPlexSansThai-Regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../fonts/IBMPlexSansThai-Medium.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "../fonts/IBMPlexSansThai-Bold.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  variable: "--font-sans",
  display: "swap",
});

export const fontMono = localFont({
  src: "../fonts/IBMPlexSans-Regular.woff2",
  variable: "--font-mono",
  display: "swap",
});
