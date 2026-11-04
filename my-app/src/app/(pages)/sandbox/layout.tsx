import { notFound } from "next/navigation";

import { SandboxFrame } from "@/src/components/sandbox/sandboxFrame";

export default function SandboxLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  return <SandboxFrame>{children}</SandboxFrame>;
}
