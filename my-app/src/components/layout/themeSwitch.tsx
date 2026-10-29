"use client";

import { Button } from "@/src/components/ui/button";

import { Component, useEffect, useState } from "react";
import { useTheme } from "next-themes";
import clsx from "clsx";
import { Moon, Sun } from "lucide-react";

export interface ThemeSwitchProps {
  className?: string;
  size?: number;
}

type ThemeSwitchViewProps = ThemeSwitchProps & {
  isMounted: boolean;
  isLight: boolean;
  onToggle: () => void;
};

class ThemeSwitchView extends Component<ThemeSwitchViewProps> {
  render() {
    const { className, size = 40, isMounted, isLight, onToggle } = this.props;

    if (!isMounted) {
      return <div aria-hidden className={clsx("w-6 h-6", className)} />;
    }

    return (
      <Button.Native
        aria-label={`Switch to ${isLight ? "dark" : "light"} mode`}
        className={clsx(
          "px-px transition-opacity hover:opacity-80 cursor-pointer",
          "inline-flex items-center justify-center",
          "w-auto h-auto bg-transparent rounded-lg text-muted",
          className,
        )}
        onClick={onToggle}
      >
        {isLight ? <Sun size={size} /> : <Moon size={size} />}
      </Button.Native>
    );
  }
}

export function ThemeSwitch(props: ThemeSwitchProps) {
  const [isMounted, setIsMounted] = useState(false);
  const { setTheme, resolvedTheme } = useTheme();

  const isLight = resolvedTheme === "light";

  useEffect(() => {
    setIsMounted(true);
  }, []);

  return (
    <ThemeSwitchView
      {...props}
      isLight={isLight}
      isMounted={isMounted}
      onToggle={() => setTheme(isLight ? "dark" : "light")}
    />
  );
}
