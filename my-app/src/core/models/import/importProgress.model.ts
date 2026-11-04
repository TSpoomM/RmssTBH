export type ImportProgress = {
  stage: "reading" | "validating" | "saving";
  percent: number;
  processedRows?: number;
  totalRows?: number;
};

export type ImportProgressEvent =
  | ImportProgress
  | {
      stage: "complete" | "error";
      percent: number;
      error?: string;
    };
