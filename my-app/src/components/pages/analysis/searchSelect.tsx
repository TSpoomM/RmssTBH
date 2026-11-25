"use client";

import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";

import {
  Autocomplete,
  type AutocompleteOption,
  type AutocompleteProps,
} from "@/src/components/ui/autocomplete";
import { getDictionary } from "@/src/i18n/dictionary";

type SearchSelectProps = Omit<
  AutocompleteProps,
  "onChange" | "onSelectionChange" | "ref" | "selectionMode" | "value"
> & {
  language: LanguageMode;
  options: AutocompleteOption[];
  /**
   * The chosen option's id. Left out, the picker keeps its own choice; ""
   * shows the placeholder however often something is picked.
   */
  selectedKey?: string;
  onSelectionChange?: (key: string) => void;
};

/**
 * A single choice from a list that can be typed into to find an option,
 * as the analysis page's pickers are.
 */
export class SearchSelect extends Component<SearchSelectProps> {
  private handleSelectionChange = (key: unknown) => {
    if (key === null || key === undefined || Array.isArray(key)) return;
    this.props.onSelectionChange?.(String(key));
  };

  render() {
    // The picker's own change handler replaces the one passed in below.
    const { language, selectedKey, ...props } = this.props;
    const b = getDictionary(language).analysis.builder;

    return (
      <Autocomplete
        emptyContent={b.noMatch}
        searchPlaceholder={b.search}
        {...props}
        selectionMode="single"
        value={selectedKey}
        onSelectionChange={this.handleSelectionChange}
      />
    );
  }
}
