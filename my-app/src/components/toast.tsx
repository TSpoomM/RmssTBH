import {
  Toast as HeroToast,
  ToastProvider as HeroToastProvider,
  toast,
} from "@heroui/react";
import { Component } from "react";
import type {
  ToastProps,
  ToastProviderProps,
} from "@heroui/react";
import clsx from "clsx";

export type AppToastProps = ToastProviderProps;

export class Toast extends Component<AppToastProps> {
  static readonly toast = toast;
  static readonly success = toast.success;
  static readonly danger = toast.danger;
  static readonly info = toast.info;
  static readonly warning = toast.warning;

  render() {
    const { className, placement = "bottom end", ...props } = this.props;

    return (
      <HeroToastProvider
        className={clsx("border-separator", className)}
        placement={placement}
        {...props}
      />
    );
  }
}

export type { ToastProps, ToastProviderProps };
