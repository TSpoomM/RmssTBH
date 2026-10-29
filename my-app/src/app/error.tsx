"use client";

import { Component } from "react";
import { Button } from "@/src/components/ui/button";

type ErrorProps = {
  error: Error;
  reset: () => void;
};

export default class Error extends Component<ErrorProps> {
  componentDidMount() {
    // Log the error to an error reporting service
    /* eslint-disable no-console */
    console.error(this.props.error);
  }

  componentDidUpdate(previousProps: ErrorProps) {
    if (previousProps.error !== this.props.error) {
      console.error(this.props.error);
    }
  }

  render() {
    return (
      <div>
        <h2>Something went wrong!</h2>
        <Button
          variant="primary"
          onClick={
            // Attempt to recover by trying to re-render the segment
            () => this.props.reset()
          }
        >
          Try again
        </Button>
      </div>
    );
  }
}
