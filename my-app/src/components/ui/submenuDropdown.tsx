"use client";

import { Component, type ReactNode } from "react";
import { Dropdown, Label } from "@heroui/react";
import { ChevronDown } from "lucide-react";
import clsx from "clsx";

export type SubmenuDropdownOption = {
  id: string;
  label: ReactNode;
  textValue: string;
};

export type SubmenuDropdownGroup = {
  id: string;
  label: string;
  options: SubmenuDropdownOption[];
};

type SubmenuDropdownProps = {
  label: string;
  placeholder: string;
  groups: SubmenuDropdownGroup[];
  selectedKeys: string[];
  formatMultipleSelection: (count: number) => ReactNode;
  onChange: (keys: string[]) => void;
};

export class SubmenuDropdown extends Component<SubmenuDropdownProps> {
  render() {
    const {
      label,
      placeholder,
      groups,
      selectedKeys,
      formatMultipleSelection,
      onChange,
    } = this.props;
    const selectedOption = groups
      .flatMap((group) => group.options)
      .find((option) => option.id === selectedKeys[0]);
    const selectedLabel =
      selectedKeys.length === 0
        ? placeholder
        : selectedKeys.length === 1
          ? (selectedOption?.label ?? selectedKeys[0])
          : formatMultipleSelection(selectedKeys.length);
    const optionGroup = new Map(
      groups.flatMap((group) =>
        group.options.map((option) => [option.id, group.id] as const),
      ),
    );

    return (
      <div className="flex min-w-0 flex-col gap-2">
        <span className="text-base font-medium">{label}</span>
        <Dropdown>
          <Dropdown.Trigger
            aria-label={label}
            className="material-filter-trigger flex h-10 min-h-10 min-w-0 items-center justify-between gap-2 rounded-lg border border-separator bg-field-background px-3 text-left text-sm text-field-foreground shadow-none transition-colors hover:border-[var(--field-border-hover)] hover:bg-[var(--field-hover)] data-[focus-visible=true]:border-[var(--field-border-focus)] data-[focus-visible=true]:bg-[var(--field-focus)]"
          >
            <span
              className={clsx(
                "min-w-0 flex-1 truncate",
                selectedKeys.length === 0 && "text-field-placeholder",
              )}
            >
              {selectedLabel}
            </span>
            <ChevronDown className="shrink-0 text-muted" size={16} />
          </Dropdown.Trigger>
          <Dropdown.Popover
            className="max-h-80 overflow-y-auto"
            placement="bottom start"
          >
            <Dropdown.Menu aria-label={label}>
              {groups.map((group) => (
                <Dropdown.SubmenuTrigger key={group.id}>
                  <Dropdown.Item
                    id={`group-${group.id}`}
                    isDisabled={group.options.length === 0}
                    textValue={group.label}
                  >
                    <Label>{group.label}</Label>
                    <Dropdown.SubmenuIndicator />
                  </Dropdown.Item>
                  <Dropdown.Popover className="max-h-80 overflow-y-auto">
                    <Dropdown.Menu
                      aria-label={group.label}
                      selectedKeys={selectedKeys.filter(
                        (key) => optionGroup.get(key) === group.id,
                      )}
                      selectionMode="multiple"
                      shouldCloseOnSelect={false}
                      onSelectionChange={(keys) => {
                        const groupSelection =
                          keys === "all"
                            ? group.options.map((option) => option.id)
                            : [...keys].map(String);

                        onChange([
                          ...selectedKeys.filter(
                            (key) => optionGroup.get(key) !== group.id,
                          ),
                          ...groupSelection,
                        ]);
                      }}
                    >
                      {group.options.map((option) => (
                        <Dropdown.Item
                          key={option.id}
                          id={option.id}
                          textValue={option.textValue}
                        >
                          <Label>{option.label}</Label>
                          <Dropdown.ItemIndicator />
                        </Dropdown.Item>
                      ))}
                    </Dropdown.Menu>
                  </Dropdown.Popover>
                </Dropdown.SubmenuTrigger>
              ))}
            </Dropdown.Menu>
          </Dropdown.Popover>
        </Dropdown>
      </div>
    );
  }
}
