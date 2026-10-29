import type { MaterialDrcSummaryModel } from "@/src/core/models/dashboard/qualityRisk.model";

export type EntityMaterialDrc = {
  materialDescription: string;
  averageDrc: number;
  totalVolumeTon: number;
};

export type EntitySummary = {
  name: string;
  totalVolumeTon: number;
  averageDrc: number;
  materials: EntityMaterialDrc[];
};

// Fold material rows into one volume-weighted DRC result per entity.
export class DrcSummary {
  static summarizeByEntity(data: MaterialDrcSummaryModel[]): EntitySummary[] {
    const byName = new Map<string, EntitySummary>();

    data.forEach((row) => {
      let summary = byName.get(row.name);

      if (!summary) {
        summary = {
          name: row.name,
          totalVolumeTon: 0,
          averageDrc: 0,
          materials: [],
        };
        byName.set(row.name, summary);
      }

      summary.totalVolumeTon += row.totalVolumeTon;
      summary.materials.push({
        materialDescription: row.materialDescription,
        averageDrc: row.averageDrc,
        totalVolumeTon: row.totalVolumeTon,
      });
    });

    return Array.from(byName.values(), (summary) => {
      const weightedSum = summary.materials.reduce(
        (sum, item) => sum + item.averageDrc * item.totalVolumeTon,
        0,
      );

      summary.averageDrc =
        summary.totalVolumeTon > 0 ? weightedSum / summary.totalVolumeTon : 0;

      return summary;
    }).sort((first, second) => second.averageDrc - first.averageDrc);
  }

  static summarizePeriod(data: MaterialDrcSummaryModel[]) {
    const factories = this.summarizeByEntity(data);
    const totalVolumeTon = factories.reduce(
      (sum, factory) => sum + factory.totalVolumeTon,
      0,
    );
    const weightedSum = factories.reduce(
      (sum, factory) => sum + factory.averageDrc * factory.totalVolumeTon,
      0,
    );

    return {
      averageDrc: totalVolumeTon > 0 ? weightedSum / totalVolumeTon : null,
      totalVolumeTon,
      highest: factories[0],
      lowest: factories.at(-1),
    };
  }
}
