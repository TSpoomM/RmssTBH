import type {
  StorageQualityKey,
  StorageQualityLimit,
} from "./storageLocation.model";
import type { LanguageMode } from "@/src/lib/navigation";

/** A grade a customer buys: the factories approved to make it and the quality it needs. */
export type CustomerGradeModel = {
  id: number;
  customer: string;
  grade: string;
  /** Factory codes from `Name 1`, such as H2. */
  factoryCodes: string[];
  limits: StorageQualityLimit[];
  /** The qualities that matter most, most important first, for recommending locations. */
  priorities: StorageQualityKey[];
};

/** A grade to save; without `id` it is added. */
export type CustomerGradeInput = Omit<CustomerGradeModel, "id"> & {
  id?: number;
};

export type CustomerGradeActionResult =
  | { ok: true }
  | { ok: false; error: string };

export type CustomerGradeActions = {
  saveCustomerGrade: (
    input: CustomerGradeInput,
    language: LanguageMode,
  ) => Promise<CustomerGradeActionResult>;
  deleteCustomerGrade: (
    id: number,
    language: LanguageMode,
  ) => Promise<CustomerGradeActionResult>;
};
