"use client";

import type { ThemeProviderProps } from "next-themes";

import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";

import { Toast } from "@/src/components/ui/toast";

export interface ProvidersProps {
  children: React.ReactNode;
  themeProps?: ThemeProviderProps;
}

export class Providers extends React.Component<ProvidersProps> {
  render() {
    const { children, themeProps } = this.props;

    return (
      <NextThemesProvider {...themeProps}>
        {children}
        <Toast />
      </NextThemesProvider>
    );
  }
}
