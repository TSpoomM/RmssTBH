"use client";

import { Component, type Key, type ReactNode } from "react";
import {
  Description,
  FieldError,
  Label,
  ListBox,
  Select as HeroSelect,
} from "@heroui/react";
import type { SelectProps as HeroSelectProps } from "@heroui/react";
import clsx from "clsx";
import { borderClassNames, type BorderProps } from "@/src/lib/borderStyles";

export type SelectOption = {
  id: string;
  description?: ReactNode;
  isDisabled?: boolean;
  label: ReactNode;
  textValue?: string;
};

export type SelectionModeType = "single" | "multiple";

export type SelectProps = Omit<
  HeroSelectProps<SelectOption, SelectionModeType>,
  | "children"
  | "items"
  | "onSelectionChange"
  | "onChange"
  | "value"
  | "selectedKey"
  | "selectionMode"
> &
  BorderProps & {
    children?: ReactNode;
    description?: ReactNode;
    emptyContent?: ReactNode;
    errorMessage?: ReactNode;
    itemClassName?: string;
    label?: ReactNode;
    listBoxClassName?: string;
    /** Fires with the selected id. Used when `selectionMode` is "single" (the default). */
    onSelectionChange?: (key: string, option?: SelectOption) => void;
    /** Fires with the selected ids. Used when `selectionMode` is "multiple". */
    onMultiSelectionChange?: (keys: string[], options: SelectOption[]) => void;
    options?: SelectOption[];
    popoverClassName?: string;
    selectedKey?: string;
    selectedKeys?: string[];
    selectionMode?: SelectionModeType;
    triggerClassName?: string;
    /** Formats the trigger label once more than one item is selected. Defaults to "N selected". */
    formatMultipleSelection?: (count: number) => ReactNode;
  };

type SelectState = {
  portalContainer: Element | null;
};

export class Select extends Component<SelectProps, SelectState> {
  state: SelectState = {
    portalContainer: null,
  };

  componentDidMount() {
    this.setState({
      portalContainer: document.getElementById("app-popover-root"),
    });
  }

  private getOptionText(option: SelectOption) {
    return option.textValue ?? String(option.label);
  }

  private handleSingleSelectionChange = (key: Key | null) => {
    if (key === null) {
      return;
    }

    const selectedKey = String(key);
    const selectedOption = this.props.options?.find(
      (option) => option.id === selectedKey,
    );

    this.props.onSelectionChange?.(selectedKey, selectedOption);
  };

  private handleMultiSelectionChange = (value: readonly Key[]) => {
    const keys = value.map(String);
    const selectedOptions =
      this.props.options?.filter((option) => keys.includes(option.id)) ?? [];

    this.props.onMultiSelectionChange?.(keys, selectedOptions);
  };

  render() {
    const {
      bordered,
      borderColor,
      borderRadius = "lg",
      borderWidth,
      children,
      className,
      description,
      emptyContent = "No options",
      errorMessage,
      formatMultipleSelection = (count) => `${count} selected`,
      itemClassName,
      label,
      listBoxClassName,
      onMultiSelectionChange,
      onSelectionChange,
      options = [],
      placeholder = "Select an item",
      popoverClassName,
      selectedKey,
      selectedKeys,
      selectionMode = "single",
      triggerClassName,
      variant = "secondary",
      ...props
    } = this.props;
    const items = options as Iterable<SelectOption, SelectionModeType>;
    const isMultiple = selectionMode === "multiple";

    return (
      <HeroSelect<SelectOption, SelectionModeType>
        className={clsx("flex flex-col gap-2", className)}
        items={items}
        placeholder={placeholder}
        selectionMode={selectionMode}
        variant={variant}
        {...(isMultiple
          ? {
              value: (selectedKeys ?? []) as unknown as readonly (
                | string
                | number
              )[],
              onChange: this.handleMultiSelectionChange as (
                value: unknown,
              ) => void,
            }
          : {
              selectedKey,
              onSelectionChange: this.handleSingleSelectionChange,
            })}
        {...props}
      >
        {children ?? (
          <>
            {label ? (
              <Label className="text-base font-medium">{label}</Label>
            ) : null}
            <HeroSelect.Trigger
              className={clsx(
                "min-w-0",
                borderClassNames({
                  bordered,
                  borderColor,
                  borderRadius,
                  borderWidth,
                }),
                triggerClassName,
              )}
            >
              <HeroSelect.Value className="min-w-0 flex-1 truncate whitespace-nowrap text-left">
                {({ selectedItems, isPlaceholder }) => {
                  if (isPlaceholder) {
                    return placeholder;
                  }

                  const items = selectedItems as (SelectOption | null)[];

                  if (items.length > 1) {
                    return formatMultipleSelection(items.length);
                  }

                  return items[0]?.label ?? placeholder;
                }}
              </HeroSelect.Value>
              <HeroSelect.Indicator />
            </HeroSelect.Trigger>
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
            <HeroSelect.Popover
              className={popoverClassName}
              maxHeight={320}
              UNSTABLE_portalContainer={this.state.portalContainer ?? undefined}
              children={
                <ListBox
                  className={listBoxClassName}
                  items={options}
                  renderEmptyState={() => emptyContent}
                >
                  {(item) => (
                    <ListBox.Item
                      className={clsx(
                        "items-center justify-between",
                        itemClassName,
                      )}
                      id={item.id}
                      isDisabled={item.isDisabled}
                      textValue={this.getOptionText(item)}
                    >
                      <span className="flex flex-col gap-1">
                        <span className="font-medium">{item.label}</span>
                        {item.description ? (
                          <span className="text-sm text-muted">
                            {item.description}
                          </span>
                        ) : null}
                      </span>
                      <ListBox.ItemIndicator />
                    </ListBox.Item>
                  )}
                </ListBox>
              }
            />
          </>
        )}
      </HeroSelect>
    );
  }
}
