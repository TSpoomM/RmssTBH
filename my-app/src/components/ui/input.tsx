"use client";

import type {
  InputGroupInputProps,
  InputGroupProps,
  InputGroupTextAreaProps,
  TextFieldProps,
} from "@heroui/react";

import {
  Component,
  forwardRef,
  type ComponentPropsWithRef,
  type ReactNode,
} from "react";
import {
  Description,
  FieldError,
  InputGroup as HeroInputGroup,
  InputGroupInput,
  InputGroupPrefix,
  InputGroupSuffix,
  InputGroupTextArea,
  Label,
  TextField,
} from "@heroui/react";
import clsx from "clsx";

import { BorderStyles, type BorderProps } from "@/src/lib/borderStyles";

export type InputProps = Omit<TextFieldProps, "children"> & {
  description?: ReactNode;
  errorMessage?: ReactNode;
  inputClassName?: string;
  inputProps?: InputGroupInputProps;
  isMultiline?: boolean;
  label?: ReactNode;
  placeholder?: string;
  prefix?: ReactNode;
  rows?: number;
  suffix?: ReactNode;
  textAreaProps?: InputGroupTextAreaProps;
  wrapperProps?: InputGroupProps;
} & BorderProps;

// File inputs need the native FileList and ref, but still enter through the
// shared input module so upload controls can use the same API surface.
const FileInput = forwardRef<
  HTMLInputElement,
  Omit<ComponentPropsWithRef<"input">, "type">
>((props, ref) => <input ref={ref} type="file" {...props} />);

FileInput.displayName = "FileInput";

// For fields whose compact, custom look is part of where they sit (a value
// inside a range pill, text typed in place on a canvas), keep the native
// element and its styling, as `Button.Native` does for buttons.
const NativeInput = forwardRef<
  HTMLInputElement,
  ComponentPropsWithRef<"input">
>((props, ref) => <input ref={ref} {...props} />);

NativeInput.displayName = "NativeInput";

const NativeTextArea = forwardRef<
  HTMLTextAreaElement,
  ComponentPropsWithRef<"textarea">
>((props, ref) => <textarea ref={ref} {...props} />);

NativeTextArea.displayName = "NativeTextArea";

export class Input extends Component<InputProps> {
  static readonly File = FileInput;
  static readonly Native = NativeInput;
  static readonly NativeTextArea = NativeTextArea;
  render() {
    const {
      className,
      bordered,
      borderColor,
      borderRadius = "lg",
      borderWidth,
      description,
      errorMessage,
      inputClassName,
      inputProps,
      isMultiline,
      label,
      placeholder,
      prefix,
      rows,
      suffix,
      textAreaProps,
      variant = "secondary",
      wrapperProps,
      ...props
    } = this.props;

    return (
      <TextField className={clsx("flex flex-col gap-2", className)} {...props}>
        {label ? (
          <Label className="text-base font-medium">{label}</Label>
        ) : null}
        <HeroInputGroup
          {...wrapperProps}
          className={clsx(
            BorderStyles.classNames({
              bordered,
              borderColor,
              borderRadius,
              borderWidth,
            }),
            wrapperProps?.className,
          )}
          variant={variant}
        >
          {prefix ? (
            <InputGroupPrefix className="mr-3">{prefix}</InputGroupPrefix>
          ) : null}
          {isMultiline ? (
            <InputGroupTextArea
              {...textAreaProps}
              className={clsx(
                "text-base",
                inputClassName,
                textAreaProps?.className,
              )}
              placeholder={placeholder}
              rows={rows}
            />
          ) : (
            <InputGroupInput
              {...inputProps}
              className={clsx(
                "text-base",
                inputClassName,
                inputProps?.className,
              )}
              placeholder={placeholder}
            />
          )}
          {suffix ? (
            <InputGroupSuffix className="ml-3">{suffix}</InputGroupSuffix>
          ) : null}
        </HeroInputGroup>
        {description ? (
          <Description className="text-base text-muted">
            {description}
          </Description>
        ) : null}
        {errorMessage ? (
          <FieldError className="text-base text-danger">
            {errorMessage}
          </FieldError>
        ) : null}
      </TextField>
    );
  }
}
