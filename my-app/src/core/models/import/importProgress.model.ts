export type ImportProgress = {
  stage: "reading" | "validating" | "saving";
  percent: number;
  processedRows?: number;
  totalRows?: number;
};

export type ImportProgressEvent =
  | ImportProgress
  | {
      stage: "complete";
      percent: number;
      /** Lines left out because an earlier import already holds them. */
      skippedRows?: number;
    }
  | {
      stage: "error";
      percent: number;
      error?: string;
    };
