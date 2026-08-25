import { Component } from "react";
import {
  Autocomplete as HeroAutocomplete,
} from "@heroui/react";
import type { AutocompleteProps as HeroAutocompleteProps } from "@heroui/react";

export type AutocompleteProps = HeroAutocompleteProps<object>;

export class Autocomplete extends Component<AutocompleteProps> {
  render() {
    const { variant = "secondary", ...props } = this.props;

    return <HeroAutocomplete variant={variant} {...props} />;
  }
}
