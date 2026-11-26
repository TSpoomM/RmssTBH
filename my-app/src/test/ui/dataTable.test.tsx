// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { DataTable } from "@/src/components/ui/dataTable";

type Row = { name: string; tons: number };

const rows: Row[] = [
  { name: "Beta", tons: 20 },
  { name: "Alpha", tons: 30 },
  { name: "Gamma", tons: 10 },
];

const names = () =>
  screen
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0].textContent);

describe("DataTable", () => {
  afterEach(cleanup);

  it("sorts by a column, largest first, then smallest, then as given", async () => {
    render(
      <DataTable<Row>
        columns={[
          {
            key: "name",
            label: "Name",
            sortValue: (row) => row.name,
            render: (row) => row.name,
          },
          {
            key: "tons",
            label: "Tons",
            sortValue: (row) => row.tons,
            render: (row) => row.tons,
          },
        ]}
        rowKey={(row) => row.name}
        rows={rows}
      />,
    );
    const tons = screen.getByRole("button", { name: /Tons/ });

    expect(names()).toEqual(["Beta", "Alpha", "Gamma"]);
    await userEvent.click(tons);
    expect(names()).toEqual(["Alpha", "Beta", "Gamma"]);
    await userEvent.click(tons);
    expect(names()).toEqual(["Gamma", "Beta", "Alpha"]);
    await userEvent.click(tons);
    expect(names()).toEqual(["Beta", "Alpha", "Gamma"]);
  });
});
