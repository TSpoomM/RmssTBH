import { StackedBarChart } from "@/src/components/charts/stackedBarChart";
import { Panel, PanelHeader } from "@/src/components/layout/panel";
import type { ProvinceMaterialVolumeModel } from "@/src/core/models/dashboard/provinceMaterialVolume.model";
import { buildStackedBarData } from "@/src/lib/chartData";

type ProvinceSourceVolumeChartProps = {
  materialVolumeByProvince: ProvinceMaterialVolumeModel[];
  maxProvinces?: number;
};

export function ProvinceSourceVolumeChart({
  materialVolumeByProvince,
  maxProvinces = 15,
}: ProvinceSourceVolumeChartProps) {
  const totals = new Map<string, number>();

  materialVolumeByProvince.forEach((item) => {
    totals.set(
      item.provinceName,
      (totals.get(item.provinceName) ?? 0) + item.totalVolumeTon,
    );
  });

  const topProvinces = Array.from(totals.entries())
    .sort(([, first], [, second]) => second - first)
    .slice(0, maxProvinces)
    .map(([provinceName]) => provinceName);
  const chartData = buildStackedBarData(
    materialVolumeByProvince,
    topProvinces,
    (item) => item.provinceName,
    (item) => item.materialDescription,
    (item) => item.totalVolumeTon,
  );

  return (
    <Panel>
      <PanelHeader
        description={`${maxProvinces} จังหวัดที่มีปริมาณรับซื้อสูงสุด แยกสีตามประเภทยาง (ตัน)`}
        title="แหล่งที่มาวัตถุดิบตามจังหวัด"
      />
      <StackedBarChart {...chartData} labelWidth={170} valueSuffix=" ตัน" />
    </Panel>
  );
}
