import { getDictionary } from "@/src/i18n/dictionary";
import { getServerLanguage } from "@/src/lib/language";

const pulse = "animate-pulse rounded-2xl bg-surface-tertiary/70";

export default async function DashboardLoading() {
  const t = getDictionary(await getServerLanguage()).loading;

  return (
    <div aria-busy className="flex w-full flex-col gap-5" role="status">
      <span className="sr-only">{t.ariaLabel}</span>
      <div className="flex flex-col gap-2 border-b border-separator/70 pb-4">
        <div className={`${pulse} h-3 w-32`} />
        <div className={`${pulse} h-8 w-64`} />
        <div className={`${pulse} h-4 w-96 max-w-full`} />
      </div>
      <div className={`${pulse} h-44`} />
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <div key={index} className={`${pulse} h-24`} />
        ))}
      </div>
      <div className={`${pulse} h-[420px]`} />
    </div>
  );
}
