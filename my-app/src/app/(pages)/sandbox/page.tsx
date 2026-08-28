"use client";

import { Component } from "react";
import { Alert } from "@/src/components/ui/alert";
import { Autocomplete } from "@/src/components/ui/autocomplete";
import { Button } from "@/src/components/ui/button";
import { Card } from "@/src/components/ui/card";
import { ThemedColumnChart } from "@/src/components/charts/themed-column-chart";
import { ThemedRankedBarChart } from "@/src/components/charts/themed-ranked-bar-chart";
import { Input } from "@/src/components/ui/input";
import { PageHeading } from "@/src/components/page-heading";
import { Select } from "@/src/components/ui/select";
import { Toast } from "@/src/components/ui/toast";
import { application } from "@/src/core/application";
import {
  Bell,
  CheckCircle2,
  CircleAlert,
  Info,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
} from "lucide-react";

const productOptions = [
  {
    id: "rice",
    label: "Jasmine Rice",
    description: "Food product",
  },
  {
    id: "tea",
    label: "Green Tea",
    description: "Autocomplete sample",
  },
  {
    id: "bamboo",
    label: "Bamboo Tray",
    description: "Home product",
  },
  {
    id: "watch",
    label: "Smart Watch",
    description: "Electronics product",
  },
];

const statusOptions = [
  {
    id: "pass",
    label: "Pass",
    description: "Ready to continue",
  },
  {
    id: "warning",
    label: "Warning",
    description: "Needs another review",
  },
  {
    id: "fail",
    label: "Fail",
    description: "Requires action",
  },
];

const timeline = [
  {
    year: 2020,
    data: [
      ["Thailand", 28],
      ["Vietnam", 24],
      ["Malaysia", 20],
      ["Indonesia", 18],
      ["Singapore", 12],
    ],
  },
  {
    year: 2021,
    data: [
      ["Thailand", 30],
      ["Vietnam", 26],
      ["Malaysia", 22],
      ["Indonesia", 21],
      ["Singapore", 14],
    ],
  },
  {
    year: 2022,
    data: [
      ["Thailand", 34],
      ["Vietnam", 29],
      ["Malaysia", 25],
      ["Indonesia", 23],
      ["Singapore", 16],
    ],
  },
  {
    year: 2023,
    data: [
      ["Thailand", 38],
      ["Vietnam", 33],
      ["Malaysia", 28],
      ["Indonesia", 26],
      ["Singapore", 18],
    ],
  },
];

type SandboxPageState = {
  raceIndex: number;
};

class SandboxPage extends Component<object, SandboxPageState> {
  private raceInterval?: number;

  state: SandboxPageState = {
    raceIndex: 0,
  };

  componentDidMount() {
    this.raceInterval = window.setInterval(() => {
      this.setState((state) => ({
        raceIndex: (state.raceIndex + 1) % timeline.length,
      }));
    }, 1500);
  }

  componentWillUnmount() {
    if (this.raceInterval) {
      window.clearInterval(this.raceInterval);
    }
  }

  render() {
    const page = application.pages.getRequired("sandbox");
    const current = timeline[this.state.raceIndex];

    return (
      <div className="mx-auto flex w-full flex-col gap-8 py-10">
        <Toast />
        <PageHeading page={page} />

        <section className="grid gap-6 lg:grid-cols-2">
          <Card
            bordered
            borderColor="accent"
            borderWidth="medium"
            contentAlign="center"
            contentClassName="flex-wrap"
            contentDirection="row"
            description="Try variants, border colors, radius, and icon props."
            title="Button"
            variant="secondary"
          >
            <Button bordered borderColor="accent" variant="primary">
              primary
            </Button>
            <Button bordered borderColor="separator" variant="secondary">
              secondary
            </Button>
            <Button bordered borderColor="danger" variant="danger">
              danger
            </Button>
            <Button bordered borderColor="foreground" variant="ghost">
              ghost
            </Button>
            <Button bordered borderColor="warning" variant="outline">
              outline
            </Button>
            <Button
              borderColor="success"
              borderRadius="full"
              startContent={<Sparkles size={18} />}
              variant="primary"
            >
              with icon
            </Button>
          </Card>

          <Card
            bordered
            borderColor="separator"
            contentAlign="stretch"
            description="Try content alignment, footer, and action props."
            footer="Footer text"
            actions={
              <Button
                size="sm"
                startContent={<Send size={16} />}
                variant="primary"
              >
                Save
              </Button>
            }
            title="Card"
            variant="secondary"
          >
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-accent bg-accent-soft p-4 text-accent">
                primary
              </div>
              <div className="rounded-lg border border-success bg-success-soft p-4 text-success">
                success
              </div>
              <div className="rounded-lg border border-warning bg-warning-soft p-4 text-warning">
                warning
              </div>
            </div>
          </Card>

          <Card
            bordered
            borderColor="accent"
            contentAlign="stretch"
            description="Try normal input, prefix/suffix, and textarea."
            title="Input"
            variant="secondary"
          >
            <Input
              bordered
              borderColor="accent"
              description="Description text under the input."
              label="Batch name"
              placeholder="BATCH-1001"
              prefix={<Search size={18} />}
            />
            <Input
              bordered
              borderColor="separator"
              label="Score"
              placeholder="95.8"
              suffix="%"
            />
            <Input
              bordered
              borderColor="success"
              isMultiline
              label="Note"
              placeholder="Type a test note..."
              rows={4}
            />
          </Card>

          <Card
            bordered
            borderColor="accent"
            contentAlign="stretch"
            description="Type in the box to filter options."
            title="Autocomplete"
            variant="secondary"
          >
            <Autocomplete
              bordered
              borderColor="accent"
              description="This is our wrapper, so typing works directly in the field."
              label="Product"
              options={productOptions}
              placeholder="Search product..."
              onSelectionChange={(key, option) => {
                if (!option || Array.isArray(option)) {
                  return;
                }

                Toast.info(`Selected ${option.label}`, {
                  description: `Option key: ${String(key)}`,
                });
              }}
            />
          </Card>

          <Card
            bordered
            borderColor="separator"
            contentAlign="stretch"
            description="Choose an option from the dropdown."
            title="Select"
            variant="secondary"
          >
            <Select
              bordered
              borderColor="accent"
              description="Selection also triggers a toast."
              label="Status"
              options={statusOptions}
              placeholder="Choose status"
              onSelectionChange={(key, option) =>
                Toast.alert({
                  description: option?.description,
                  status:
                    key === "pass"
                      ? "success"
                      : key === "fail"
                        ? "danger"
                        : "warning",
                  title: `Selected ${option?.label ?? key}`,
                })
              }
            />
          </Card>

          <Card
            bordered
            borderColor="separator"
            contentAlign="stretch"
            description="Inline alert is still available as a component."
            title="Alert"
            variant="secondary"
          >
            <Alert
              bordered
              borderColor="success"
              description="This is the normal Alert component preview."
              icon={<CheckCircle2 size={20} />}
              status="success"
              title="Inline alert"
            />
          </Card>

          <Card
            bordered
            borderColor="accent"
            contentAlign="start"
            contentClassName="flex-wrap"
            contentDirection="row"
            description="Alert events go through Toast.alert."
            title="Alert via Toast"
            variant="secondary"
          >
            <Button
              startContent={<Info size={18} />}
              variant="primary"
              onPress={() =>
                Toast.alert({
                  description: "System is ready.",
                  status: "accent",
                  title: "Accent alert",
                })
              }
            >
              Accent
            </Button>
            <Button
              startContent={<CheckCircle2 size={18} />}
              variant="primary"
              onPress={() =>
                Toast.alert({
                  description: "Data check completed.",
                  status: "success",
                  title: "Success alert",
                })
              }
            >
              Success
            </Button>
            <Button
              startContent={<TriangleAlert size={18} />}
              variant="outline"
              onPress={() =>
                Toast.alert({
                  description: "Some items need another review.",
                  status: "warning",
                  title: "Warning alert",
                })
              }
            >
              Warning
            </Button>
            <Button
              startContent={<CircleAlert size={18} />}
              variant="danger"
              onPress={() =>
                Toast.alert({
                  description: "Something went wrong.",
                  status: "danger",
                  title: "Danger alert",
                })
              }
            >
              Danger
            </Button>
          </Card>

          <Card
            bordered
            borderColor="accent"
            contentAlign="start"
            contentClassName="flex-wrap"
            contentDirection="row"
            description="Press a button to show each toast style."
            title="Toast"
            variant="secondary"
          >
            <Button
              startContent={<Bell size={18} />}
              variant="primary"
              onPress={() =>
                Toast.info("Info toast", {
                  description: "Called through the central Toast class.",
                })
              }
            >
              Info
            </Button>
            <Button
              startContent={<ShieldCheck size={18} />}
              variant="primary"
              onPress={() =>
                Toast.success("Success toast", {
                  description: "Called through Toast.success.",
                })
              }
            >
              Success
            </Button>
            <Button
              variant="outline"
              onPress={() =>
                Toast.warning("Warning toast", {
                  description: "Called through Toast.warning.",
                })
              }
            >
              Warning
            </Button>
            <Button
              variant="danger"
              onPress={() =>
                Toast.danger("Danger toast", {
                  description: "Called through Toast.danger.",
                })
              }
            >
              Danger
            </Button>
          </Card>
          <Card
            bordered
            borderColor="accent"
            className="lg:col-span-2"
            contentAlign="stretch"
            description="Highcharts preview with app theme colors and vertical columns."
            title="Highcharts"
            variant="secondary"
          >
            <ThemedColumnChart
              categories={["Apples", "Oranges", "Pears", "Bananas", "Grapes"]}
              legendEnabled={false}
              series={[{ name: "Sales", data: [5, 3, 4, 7, 2] }]}
              title="Sales by Product"
              valueSuffix=" units"
              xAxisTitle="Product"
              yAxisTitle="Units sold"
            />
          </Card>
          <Card
            bordered
            borderColor="separator"
            className="lg:col-span-2"
            contentAlign="stretch"
            description="Stacked column preview using the same chart theme treatment."
            title="Stacked Column"
            variant="secondary"
          >
            <ThemedColumnChart
              categories={["Q1", "Q2", "Q3", "Q4"]}
              height={500}
              series={[
                {
                  name: "Product A",
                  data: [3, 2, 1, 3],
                  color: "var(--accent)",
                },
                {
                  name: "Product B",
                  data: [2, 3, 5, 1],
                  color: "var(--success)",
                },
                {
                  name: "Product C",
                  data: [1, 1, 2, 2],
                  color: "var(--warning)",
                },
              ]}
              showStackLabels
              stacked
              title="Quarterly Sales Mix"
              valueSuffix=" units"
              xAxisTitle="Quarter"
              yAxisTitle="Units sold"
            />
          </Card>
          <Card
            bordered
            borderColor="accent"
            className="lg:col-span-2"
            contentAlign="stretch"
            description="Ranked bar preview with animated data changes."
            title={`Bar Race ${current.year}`}
            variant="secondary"
          >
            <ThemedRankedBarChart
              height={440}
              items={current.data.map(([name, value]) => ({
                name: String(name),
                value: Number(value),
              }))}
              valueSuffix=" units"
            />
          </Card>
        </section>
      </div>
    );
  }
}

export default SandboxPage;
