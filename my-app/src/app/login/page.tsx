import type { Metadata } from "next";

import { LoginPageView } from "@/src/components/pages/login/pageView";
import { getDictionary } from "@/src/i18n/dictionary";
import { getServerLanguage } from "@/src/lib/language/server";

export async function generateMetadata(): Promise<Metadata> {
  const language = await getServerLanguage();

  return { title: getDictionary(language).login.title };
}

export default async function LoginPage() {
  const language = await getServerLanguage();

  return <LoginPageView initialLanguage={language} />;
}
