"use client";

import type {
  ButtonProps as HeroButtonProps,
  ButtonRootProps,
} from "@heroui/react";

import { Component, type ComponentPropsWithRef, type ReactNode } from "react";
import { Button as HeroButton, ButtonRoot } from "@heroui/react";
import clsx from "clsx";

import { BorderStyles, type BorderProps } from "@/src/lib/borderStyles";

export type ButtonProps = Omit<HeroButtonProps, "children" | "title"> &
  BorderProps & {
    children?: ReactNode;
    endContent?: ReactNode;
    startContent?: ReactNode;
    title?: ReactNode;
  };

// For controls whose custom geometry is part of their behavior (chart toggles,
// overlay hit areas, and icon controls), keep native button styling intact.
const NativeButton = ({
  type = "button",
  ...props
}: ComponentPropsWithRef<"button">) => <button type={type} {...props} />;

export class Button extends Component<ButtonProps> {
  static readonly Root = ButtonRoot;
  static readonly Native = NativeButton;

  render() {
    const {
      bordered,
      borderColor,
      borderRadius,
      borderWidth,
      children,
      className,
      endContent,
      startContent,
      title,
      variant = "secondary",
      ...props
    } = this.props;

    return (
      <HeroButton
        className={clsx(
          "text-base font-medium transition-transform",
          bordered || borderColor || borderWidth || borderRadius
            ? BorderStyles.classNames({
                bordered,
                borderColor,
                borderRadius,
                borderWidth,
              })
            : null,
          className,
        )}
        variant={variant}
        {...props}
      >
        {startContent}
        {children ?? title}
        {endContent}
      </HeroButton>
    );
  }
}

export { ButtonRoot };
export type { ButtonRootProps };
