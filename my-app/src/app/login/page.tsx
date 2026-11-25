import type { Metadata } from "next";

import { LoginPageView } from "@/src/components/pages/login/pageView";
import { getDictionary } from "@/src/i18n/dictionary";
import { getServerLanguage } from "@/src/lib/language/server";

export async function generateMetadata(): Promise<Metadata> {
  const language = await getServerLanguage();

  return { title: getDictionary(language).login.title };
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [language, params] = await Promise.all([
    getServerLanguage(),
    searchParams,
  ]);
  // Where the person was going before being sent here; the sign-in action
  // checks it is a page of this site.
  const next = typeof params.next === "string" ? params.next : "";

  return <LoginPageView initialLanguage={language} next={next} />;
}
