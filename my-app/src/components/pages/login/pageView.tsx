"use client";

import type { LanguageMode } from "@/src/lib/navigation";

import { Component, useActionState } from "react";
import Image from "next/image";
import clsx from "clsx";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  FlaskConical,
  Lock,
  Percent,
  Truck,
  User,
} from "lucide-react";

import { Button } from "@/src/components/ui/button";
import { Checkbox } from "@/src/components/ui/checkbox";
import { Input } from "@/src/components/ui/input";
import { ThemeSwitch } from "@/src/components/layout/themeSwitch";
import { siteConfig } from "@/src/config/site";
import { useLanguagePreference } from "@/src/hooks/language";
import { login, type LoginState } from "@/src/app/login/actions";
import { getDictionary } from "@/src/i18n/dictionary";

type LoginViewProps = {
  language: LanguageMode;
  setLanguage: (language: LanguageMode) => void;
  /** Where to go once signed in. */
  next: string;
  /** Signs in with the form's username, password and "remember me". */
  formAction: (formData: FormData) => void;
  result: LoginState;
  isPending: boolean;
};

type LoginViewState = {
  isPasswordVisible: boolean;
};

// The logo's diamonds, repeated as a faint texture on the brand panel.
const diamondPattern = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="56" height="96" viewBox="0 0 56 96"><path d="M28 4 L52 48 L28 92 L4 48 Z" fill="none" stroke="white" stroke-width="1.5"/></svg>',
)}")`;

const highlightIcons = {
  intake: Truck,
  drc: Percent,
  quality: FlaskConical,
} as const;

class LoginView extends Component<LoginViewProps, LoginViewState> {
  state: LoginViewState = {
    isPasswordVisible: false,
  };

  private togglePassword = () => {
    this.setState((state) => ({
      isPasswordVisible: !state.isPasswordVisible,
    }));
  };

  private renderLogo(size: "large" | "small") {
    return (
      <span
        className={clsx(
          "grid shrink-0 place-items-center bg-white shadow-lg",
          size === "large"
            ? "size-16 rounded-2xl p-2.5 shadow-black/20"
            : "size-12 rounded-xl p-2 shadow-[var(--accent)]/15 ring-1 ring-[var(--separator)]",
        )}
      >
        <Image
          priority
          alt={`${siteConfig.name} logo`}
          className="h-full w-full object-contain"
          height={120}
          src="/Logo.png"
          width={120}
        />
      </span>
    );
  }

  private renderBrandPanel() {
    const t = getDictionary(this.props.language).login;

    return (
      <section className="relative hidden overflow-hidden bg-gradient-to-br from-[#0b2e20] via-[#11573a] to-[#14935a] text-white lg:flex lg:w-[46%] xl:w-1/2">
        <div
          aria-hidden
          className="absolute inset-0 opacity-[0.07]"
          style={{ backgroundImage: diamondPattern }}
        />
        <div
          aria-hidden
          className="absolute -right-32 -top-32 size-[28rem] rounded-full bg-[#6aa312]/35 blur-3xl"
        />
        <div
          aria-hidden
          className="absolute -bottom-40 -left-24 size-[30rem] rounded-full bg-[#0e9aa7]/30 blur-3xl"
        />

        <div className="relative flex w-full flex-col justify-between p-15 xl:p-30">
          <div className="flex items-center gap-4">
            {this.renderLogo("large")}
            <div>
              <p className="text-xl font-extrabold tracking-wide">
                {siteConfig.name}
              </p>
              <p className="text-sm text-white/70">Raw Material Smart System</p>
            </div>
          </div>

          <div className="max-w-lg">
            <h2 className="text-4xl font-bold leading-tight xl:text-5xl">
              {t.brandTitle}
            </h2>
            <p className="mt-5 text-lg leading-relaxed text-white/80">
              {t.brandText}
            </p>
            <ul className="mt-10 flex flex-col gap-3">
              {(
                Object.keys(highlightIcons) as (keyof typeof highlightIcons)[]
              ).map((key) => {
                const Icon = highlightIcons[key];

                return (
                  <li
                    key={key}
                    className="flex items-center gap-4 rounded-2xl border border-white/15 bg-white/10 px-4 py-3 backdrop-blur-sm"
                  >
                    <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/15">
                      <Icon size={20} strokeWidth={2.2} />
                    </span>
                    <span className="font-medium">{t.highlights[key]}</span>
                  </li>
                );
              })}
            </ul>
          </div>

          <p className="text-sm text-white/60">
            © {new Date().getFullYear()} {siteConfig.name}
          </p>
        </div>
      </section>
    );
  }

  private renderLanguageSwitch() {
    const { language, setLanguage } = this.props;
    const options = [
      { key: "th" as const, label: "ไทย" },
      { key: "en" as const, label: "EN" },
    ];

    return (
      <div
        aria-label="Language mode"
        className="inline-flex h-10 items-center gap-1 rounded-xl bg-[var(--default)] p-1"
        role="group"
      >
        {options.map((option) => {
          const isActive = language === option.key;

          return (
            <Button.Native
              key={option.key}
              aria-pressed={isActive}
              className={clsx(
                "h-8 rounded-lg px-3 text-xs font-bold transition-colors",
                isActive
                  ? "bg-[var(--surface)] text-[var(--accent)] shadow-sm"
                  : "text-muted hover:text-foreground",
              )}
              type="button"
              onClick={() => setLanguage(option.key)}
            >
              {option.label}
            </Button.Native>
          );
        })}
      </div>
    );
  }

  private renderForm() {
    const t = getDictionary(this.props.language).login;
    const { isPasswordVisible } = this.state;
    const { isPending, result } = this.props;

    return (
      <form className="flex flex-col gap-5" action={this.props.formAction}>
        <input name="next" type="hidden" value={this.props.next} />
        {result ? (
          <p
            className="flex items-start gap-2 rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-3 py-2.5 text-sm font-semibold text-[var(--danger)]"
            role="alert"
          >
            <AlertCircle className="mt-0.5 shrink-0" size={16} />
            {t.errors[result.error]}
          </p>
        ) : null}
        <Input
          isRequired
          autoComplete="username"
          label={t.username}
          name="username"
          placeholder={t.usernamePlaceholder}
          prefix={<User className="text-muted" size={18} />}
          wrapperProps={{ className: "h-12" }}
        />
        <Input
          isRequired
          autoComplete="current-password"
          label={t.password}
          name="password"
          placeholder={t.passwordPlaceholder}
          prefix={<Lock className="text-muted" size={18} />}
          suffix={
            <Button.Native
              aria-label={isPasswordVisible ? t.hidePassword : t.showPassword}
              className="grid size-8 place-items-center rounded-lg text-muted transition-colors hover:bg-[var(--default)] hover:text-foreground"
              type="button"
              onClick={this.togglePassword}
            >
              {isPasswordVisible ? <EyeOff size={18} /> : <Eye size={18} />}
            </Button.Native>
          }
          type={isPasswordVisible ? "text" : "password"}
          wrapperProps={{ className: "h-12" }}
        />

        <div className="flex items-center justify-between gap-4 text-sm">
          <Checkbox name="remember">{t.remember}</Checkbox>
          <Button.Native
            className="font-semibold text-[var(--link)] hover:underline"
            type="button"
          >
            {t.forgot}
          </Button.Native>
        </div>

        <Button
          fullWidth
          className="group mt-2 h-12 rounded-xl text-base font-semibold shadow-lg shadow-[var(--accent)]/25"
          endContent={
            <ArrowRight
              className="transition-transform group-hover:translate-x-1"
              size={18}
            />
          }
          isDisabled={isPending}
          type="submit"
          variant="primary"
        >
          {isPending ? t.submitting : t.submit}
        </Button>
      </form>
    );
  }

  render() {
    const t = getDictionary(this.props.language).login;

    return (
      <div className="flex min-h-screen w-full bg-background">
        {this.renderBrandPanel()}

        <section className="relative flex flex-1 flex-col">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-[var(--accent-soft)]/60 to-transparent lg:hidden"
          />
          <header className="relative flex items-center justify-end gap-2 p-4 sm:p-6">
            {this.renderLanguageSwitch()}
            <ThemeSwitch
              className="size-10 rounded-xl hover:bg-[var(--default)]"
              size={18}
            />
          </header>

          <div className="relative flex flex-1 items-center justify-center px-4 pb-12 sm:px-6">
            <div className="w-full max-w-md">
              <div className="mb-8 flex items-center gap-3 lg:hidden">
                {this.renderLogo("small")}
                <div>
                  <p className="text-lg font-extrabold">{siteConfig.name}</p>
                  <p className="text-xs text-muted">
                    Raw Material Smart System
                  </p>
                </div>
              </div>

              <p className="text-sm font-semibold uppercase tracking-wider text-[var(--accent)]">
                {t.welcome}
              </p>
              <h1 className="mt-2 text-3xl font-bold sm:text-4xl">{t.title}</h1>
              <p className="mt-3 text-muted">{t.subtitle}</p>

              <div className="mt-8 rounded-3xl border border-[var(--separator)] bg-[var(--surface)] p-6 shadow-xl shadow-black/[0.04] sm:p-8">
                {this.renderForm()}
              </div>

              <p className="mt-8 text-center text-sm text-muted">{t.help}</p>
            </div>
          </div>
        </section>
      </div>
    );
  }
}

export function LoginPageView({
  initialLanguage,
  next,
}: {
  initialLanguage: LanguageMode;
  next: string;
}) {
  const { language, setLanguage } = useLanguagePreference(initialLanguage);
  const [result, formAction, isPending] = useActionState(login, null);

  return (
    <LoginView
      formAction={formAction}
      isPending={isPending}
      language={language}
      next={next}
      result={result}
      setLanguage={setLanguage}
    />
  );
}
