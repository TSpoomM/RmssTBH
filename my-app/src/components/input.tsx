import { Component, type ReactNode } from "react";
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
import type {
  InputGroupInputProps,
  InputGroupProps,
  InputGroupTextAreaProps,
  TextFieldProps,
} from "@heroui/react";
import clsx from "clsx";
import { borderClassNames, type BorderProps } from "@/src/components/border";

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

export class Input extends Component<InputProps> {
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
        {label ? <Label className="text-sm font-medium">{label}</Label> : null}
        <HeroInputGroup
          {...wrapperProps}
          className={clsx(
            borderClassNames({ bordered, borderColor, borderRadius, borderWidth }),
            wrapperProps?.className,
          )}
          variant={variant}
        >
          {prefix ? <InputGroupPrefix>{prefix}</InputGroupPrefix> : null}
          {isMultiline ? (
            <InputGroupTextArea
              {...textAreaProps}
              className={clsx("text-sm", inputClassName, textAreaProps?.className)}
              placeholder={placeholder}
              rows={rows}
            />
          ) : (
            <InputGroupInput
              {...inputProps}
              className={clsx("text-sm", inputClassName, inputProps?.className)}
              placeholder={placeholder}
            />
          )}
          {suffix ? <InputGroupSuffix>{suffix}</InputGroupSuffix> : null}
        </HeroInputGroup>
        {description ? (
          <Description className="text-sm text-muted">{description}</Description>
        ) : null}
        {errorMessage ? (
          <FieldError className="text-sm text-danger">{errorMessage}</FieldError>
        ) : null}
      </TextField>
    );
  }
}
