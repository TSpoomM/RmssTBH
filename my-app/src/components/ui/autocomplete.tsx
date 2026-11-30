"use client";

import type { AutocompleteProps as HeroAutocompleteProps } from "@heroui/react";

import { Component, type ReactNode } from "react";
import {
  Autocomplete as HeroAutocomplete,
  EmptyState,
  Header,
  Label,
  ListBox,
  SearchField,
  Tag,
  TagGroup,
} from "@heroui/react";
import clsx from "clsx";

import { SegmentedControl } from "@/src/components/ui/segmented";
import { BorderStyles, type BorderProps } from "@/src/lib/borderStyles";

export type AutocompleteOption = {
  id: string;
  description?: ReactNode;
  /** A small icon in a tinted tile before the label. */
  icon?: ReactNode;
  /** A short tag after the label, such as "open". */
  badge?: ReactNode;
  /** The group it is listed under, when the list has `groups`. */
  group?: string;
  isDisabled?: boolean;
  label: ReactNode;
  textValue?: string;
};

// The tab showing every group; no group's id.
const allGroupsKey = "__all";

/** A titled part of the list, with a tab to show it alone. */
export type AutocompleteGroup = { id: string; label: string };

type AutocompleteSelectionMode = "single" | "multiple";
type AutocompleteKey = string | number;

export type AutocompleteProps = Omit<
  HeroAutocompleteProps<AutocompleteOption, AutocompleteSelectionMode>,
  "children" | "items" | "onChange" | "onSelectionChange" | "value"
> &
  BorderProps & {
    children?: ReactNode;
    description?: ReactNode;
    emptyContent?: ReactNode;
    errorMessage?: ReactNode;
    formatMultipleSelection?: (count: number) => string;
    /**
     * The list in titled parts (each option's `group`), with tabs above it:
     * every part, or one alone.
     */
    groups?: AutocompleteGroup[];
    /** The tab that shows every group. */
    allGroupsLabel?: string;
    itemClassName?: string;
    label?: ReactNode;
    listBoxClassName?: string;
    onChange?: (keys: AutocompleteKey | AutocompleteKey[] | null) => void;
    onSelectionChange?: (
      keys: AutocompleteKey | AutocompleteKey[] | null,
      options: AutocompleteOption | AutocompleteOption[] | null,
    ) => void;
    options?: AutocompleteOption[];
    popoverClassName?: string;
    searchPlaceholder?: string;
    triggerClassName?: string;
    value?: AutocompleteKey | AutocompleteKey[] | null;
  };

type AutocompleteState = {
  selectedKeys: AutocompleteKey[];
};

type AutocompleteFilterContentProps = {
  allGroupsLabel: string;
  emptyContent: ReactNode;
  groups?: AutocompleteGroup[];
  itemClassName?: string;
  listBoxClassName?: string;
  options: AutocompleteOption[];
  searchLabel: string;
  searchPlaceholder: string;
};

class AutocompleteFilterContent extends Component<
  AutocompleteFilterContentProps,
  { group: string | null }
> {
  state = { group: null as string | null };

  private collator = new Intl.Collator(undefined, {
    usage: "search",
    sensitivity: "base",
  });

  private contains = (text: string, query: string) => {
    if (!query) return true;
    for (let index = 0; index <= text.length - query.length; index++) {
      if (
        this.collator.compare(
          text.slice(index, index + query.length),
          query,
        ) === 0
      )
        return true;
    }

    return false;
  };

  private renderItem(option: AutocompleteOption) {
    return (
      <ListBox.Item
        key={option.id}
        className={clsx(
          "group/item items-center justify-between gap-3 rounded-lg transition-colors data-[focused=true]:bg-accent-soft/60 data-[hovered=true]:bg-accent-soft/60",
          this.props.itemClassName,
        )}
        id={option.id}
        isDisabled={option.isDisabled}
        textValue={option.textValue ?? String(option.label)}
      >
        <span className="flex min-w-0 items-center gap-3">
          {option.icon ? (
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-accent-soft text-accent transition-colors group-data-[focused=true]/item:bg-accent group-data-[focused=true]/item:text-accent-foreground group-data-[hovered=true]/item:bg-accent group-data-[hovered=true]/item:text-accent-foreground">
              {option.icon}
            </span>
          ) : null}
          <span className="flex min-w-0 flex-col gap-0.5">
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate font-medium">{option.label}</span>
              {option.badge ? (
                <span className="shrink-0 rounded-full bg-accent px-2 py-px text-[0.6875rem] font-bold text-accent-foreground">
                  {option.badge}
                </span>
              ) : null}
            </span>
            {option.description ? (
              <span className="truncate text-xs text-muted">
                {option.description}
              </span>
            ) : null}
          </span>
        </span>
        <ListBox.ItemIndicator />
      </ListBox.Item>
    );
  }

  // One tab for every group, then one per group that has options.
  private renderTabs(groups: AutocompleteGroup[]) {
    const { allGroupsLabel, options } = this.props;
    const tabs = [
      { id: allGroupsKey, label: allGroupsLabel, count: options.length },
      ...groups.map((group) => ({
        id: group.id,
        label: group.label,
        count: options.filter((option) => option.group === group.id).length,
      })),
    ];

    // Pressing a tab keeps focus in the search box (no mousedown default),
    // so typing still filters.
    return (
      // eslint-disable-next-line jsx-a11y/no-static-element-interactions
      <div onMouseDown={(event) => event.preventDefault()}>
        <SegmentedControl
          aria-label={allGroupsLabel}
          className="w-full"
          options={tabs}
          size="sm"
          tone="quiet"
          value={this.state.group ?? allGroupsKey}
          onChange={(group) =>
            this.setState({ group: group === allGroupsKey ? null : group })
          }
        />
      </div>
    );
  }

  private renderList() {
    const { groups, options } = this.props;

    if (!groups?.length) {
      return options.map((option) => this.renderItem(option));
    }

    return groups
      .filter(
        (group) => this.state.group === null || this.state.group === group.id,
      )
      .flatMap((group) => {
        const items = options.filter((option) => option.group === group.id);

        return items.length
          ? [
              <ListBox.Section key={group.id} id={group.id}>
                <Header className="sticky top-0 z-10 -mx-1 flex items-center gap-2 bg-overlay/95 px-3 pb-1 pt-2.5 text-[0.6875rem] font-bold uppercase tracking-wide text-muted backdrop-blur">
                  {group.label}
                  <span className="h-px flex-1 bg-separator/70" />
                  <span className="tabular-nums">{items.length}</span>
                </Header>
                {items.map((option) => this.renderItem(option))}
              </ListBox.Section>,
            ]
          : [];
      });
  }

  render() {
    const {
      emptyContent,
      groups,
      listBoxClassName,
      searchLabel,
      searchPlaceholder,
    } = this.props;

    return (
      <HeroAutocomplete.Filter filter={this.contains}>
        {/* The search box and the tabs stay on top while the list scrolls. */}
        <div className="-mx-1 -mt-1 flex flex-col gap-2 border-b border-separator/70 bg-surface-secondary/60 p-2">
          {/* The search box opens with the list; focusing it lets typing filter at once. */}
          <SearchField
            // eslint-disable-next-line jsx-a11y/no-autofocus
            autoFocus
            aria-label={searchLabel}
            name="search"
            variant="secondary"
          >
            <SearchField.Group className="h-9 rounded-lg border border-field-border bg-field-background shadow-none transition-[border-color,box-shadow] data-[focus-within=true]:border-accent data-[focus-within=true]:ring-2 data-[focus-within=true]:ring-accent/15">
              <SearchField.SearchIcon className="text-muted" />
              <SearchField.Input
                className="text-sm"
                placeholder={searchPlaceholder}
              />
              <SearchField.ClearButton aria-label="Clear search" />
            </SearchField.Group>
          </SearchField>
          {groups?.length ? this.renderTabs(groups) : null}
        </div>
        <ListBox
          className={clsx("pt-1", listBoxClassName)}
          renderEmptyState={() => <EmptyState>{emptyContent}</EmptyState>}
        >
          {this.renderList()}
        </ListBox>
      </HeroAutocomplete.Filter>
    );
  }
}

export class Autocomplete extends Component<
  AutocompleteProps,
  AutocompleteState
> {
  state: AutocompleteState = {
    selectedKeys: this.normalizeKeys(this.props.value),
  };

  private normalizeKeys(
    keys: AutocompleteKey | AutocompleteKey[] | null | undefined,
  ): AutocompleteKey[] {
    if (!keys) {
      return [];
    }

    return Array.isArray(keys)
      ? keys.map((key) => String(key))
      : [String(keys)];
  }

  private getSelectedValue() {
    const { selectionMode = "single", value } = this.props;
    const selectedKeys =
      value === undefined ? this.state.selectedKeys : this.normalizeKeys(value);

    return selectionMode === "multiple"
      ? selectedKeys
      : (selectedKeys[0] ?? null);
  }

  private getSelectedOptions(keys: AutocompleteKey[]) {
    const { options = [] } = this.props;
    const selectedKeys = new Set(keys.map(String));

    return options.filter((option) => selectedKeys.has(option.id));
  }

  private handleChange = (keys: unknown) => {
    const selectedKeys = this.normalizeKeys(
      Array.isArray(keys)
        ? keys.map((key) => String(key))
        : keys
          ? String(keys)
          : null,
    );
    const selectedValue =
      this.props.selectionMode === "multiple"
        ? selectedKeys
        : (selectedKeys[0] ?? null);

    if (this.props.value === undefined) {
      this.setState({ selectedKeys });
    }

    this.props.onChange?.(selectedValue);

    if (this.props.selectionMode === "multiple") {
      this.props.onSelectionChange?.(
        selectedKeys,
        this.getSelectedOptions(selectedKeys),
      );

      return;
    }

    const selectedKey = selectedKeys[0] ?? null;
    const selectedOption = selectedKey
      ? (this.props.options?.find(
          (option) => option.id === String(selectedKey),
        ) ?? null)
      : null;

    this.props.onSelectionChange?.(selectedKey, selectedOption);
  };

  private handleRemoveTags = (keys: Set<unknown>) => {
    const selectedKeys = this.normalizeKeys(
      this.props.value === undefined
        ? this.state.selectedKeys
        : this.props.value,
    ).filter((key) => !keys.has(key));

    this.handleChange(selectedKeys);
  };

  private renderValue = (
    { defaultChildren, isPlaceholder, state }: any,
    formatMultipleSelection?: (count: number) => string,
  ) => {
    if (this.props.selectionMode !== "multiple") {
      return defaultChildren;
    }

    if (isPlaceholder || state.selectedItems.length === 0) {
      return defaultChildren;
    }

    if (formatMultipleSelection) {
      if (state.selectedItems.length > 1) {
        return formatMultipleSelection(state.selectedItems.length);
      }

      const option = this.props.options?.find(
        (entry) => entry.id === String(state.selectedItems[0]?.key),
      );

      return option ? option.label : defaultChildren;
    }

    return (
      <TagGroup size="sm" onRemove={this.handleRemoveTags}>
        <TagGroup.List>
          {state.selectedItems.map((item: any) => {
            const option = this.props.options?.find(
              (entry) => entry.id === String(item.key),
            );

            if (!option) {
              return null;
            }

            return (
              <Tag key={option.id} id={option.id}>
                {option.label}
              </Tag>
            );
          })}
        </TagGroup.List>
      </TagGroup>
    );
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
      emptyContent = "No results found",
      errorMessage,
      formatMultipleSelection,
      groups,
      allGroupsLabel = "All",
      itemClassName,
      label,
      listBoxClassName,
      onChange,
      onSelectionChange,
      options = [],
      placeholder = "Select an item",
      popoverClassName,
      searchPlaceholder = "Search...",
      triggerClassName,
      value,
      variant = "secondary",
      ...props
    } = this.props;
    const items = options as Iterable<
      AutocompleteOption,
      AutocompleteSelectionMode
    >;
    const accessibleLabel =
      typeof label === "string"
        ? label
        : typeof placeholder === "string"
          ? placeholder
          : "Autocomplete";

    return (
      <HeroAutocomplete<AutocompleteOption, AutocompleteSelectionMode>
        aria-label={accessibleLabel}
        className={clsx("flex flex-col gap-2", className)}
        items={items}
        placeholder={placeholder}
        value={this.getSelectedValue()}
        variant={variant}
        onChange={this.handleChange}
        {...props}
      >
        {children ?? (
          <>
            {label ? (
              <Label className="text-base font-medium">{label}</Label>
            ) : null}
            <HeroAutocomplete.Trigger
              className={clsx(
                "h-10 min-h-10 min-w-0 overflow-hidden",
                BorderStyles.classNames({
                  bordered,
                  borderColor,
                  borderRadius,
                  borderWidth,
                }),
                triggerClassName,
              )}
            >
              <HeroAutocomplete.Value className="min-w-0 flex-1 truncate whitespace-nowrap text-left">
                {(valueProps) =>
                  this.renderValue(valueProps, formatMultipleSelection)
                }
              </HeroAutocomplete.Value>
              <HeroAutocomplete.Indicator />
            </HeroAutocomplete.Trigger>
            {description ? (
              <p className="text-base text-muted">{description}</p>
            ) : null}
            {errorMessage ? (
              <p className="text-base text-danger">{errorMessage}</p>
            ) : null}
            <HeroAutocomplete.Popover
              className={popoverClassName}
              maxHeight={groups?.length ? 440 : 320}
              placement="bottom start"
              shouldFlip={false}
            >
              <AutocompleteFilterContent
                allGroupsLabel={allGroupsLabel}
                emptyContent={emptyContent}
                groups={groups}
                itemClassName={itemClassName}
                listBoxClassName={listBoxClassName}
                options={options}
                searchLabel={`${accessibleLabel} search`}
                searchPlaceholder={searchPlaceholder}
              />
            </HeroAutocomplete.Popover>
          </>
        )}
      </HeroAutocomplete>
    );
  }
}
