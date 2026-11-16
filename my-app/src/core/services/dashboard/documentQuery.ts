import { MaterialQueryService } from "./materialQuery";
import { documentSummaryTableName } from "./sql";

// Lab test figures average each material document's lines first, so they
// read the per-document summary, which holds each test's sum and count.
export class DocumentQueryService extends MaterialQueryService {
  protected async getBaseSource() {
    return `\`${documentSummaryTableName}\``;
  }
}
