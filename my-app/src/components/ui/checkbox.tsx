"use client";

import type { CheckboxProps as HeroCheckboxProps } from "@heroui/react";

import { Component, type ReactNode } from "react";
import { Checkbox as HeroCheckbox } from "@heroui/react";
import clsx from "clsx";

export type CheckboxProps = Omit<HeroCheckboxProps, "children"> & {
  children?: ReactNode;
};

export class Checkbox extends Component<CheckboxProps> {
  render() {
    const { children, className, ...props } = this.props;

    return (
      <HeroCheckbox
        className={clsx("inline-flex items-center", className)}
        {...props}
      >
        <HeroCheckbox.Content className="inline-flex items-center gap-2">
          <HeroCheckbox.Control>
            <HeroCheckbox.Indicator />
          </HeroCheckbox.Control>
          {children ? <span>{children}</span> : null}
        </HeroCheckbox.Content>
      </HeroCheckbox>
    );
  }
}
