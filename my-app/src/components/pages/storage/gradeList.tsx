"use client";

import type { CustomerGradeModel } from "@/src/core/models/storage";
import type { LanguageMode } from "@/src/lib/navigation";

import { Component } from "react";
import clsx from "clsx";
import { Factory, Pencil, Plus, Trash2 } from "lucide-react";

import { LimitPills } from "@/src/components/pages/storage/limitPills";
import { Button } from "@/src/components/ui/button";
import { storageQualityLabels } from "@/src/core/domain/storage/quality";
import { getDictionary } from "@/src/i18n/dictionary";

type GradeListProps = {
  language: LanguageMode;
  grades: CustomerGradeModel[];
  // The grade being edited, if any.
  editingId: number | undefined;
  pending: boolean;
  factoryLabel: (code: string) => string;
  onAdd: () => void;
  onEdit: (grade: CustomerGradeModel) => void;
  onDelete: (grade: CustomerGradeModel) => void;
};

/** Every grade with its factories, limits and priorities, to edit or delete. */
export class GradeList extends Component<GradeListProps> {
  render() {
    const { editingId, grades, pending } = this.props;
    const t = getDictionary(this.props.language).pages.storage;

    return (
      <aside className="flex flex-col gap-3 bg-surface-secondary/40 p-5 lg:overflow-y-auto lg:border-r lg:border-separator/70">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold">
            {t.manager.list}{" "}
            <span className="font-normal text-muted">({grades.length})</span>
          </h3>
          <Button
            bordered
            borderColor="separator"
            borderRadius="lg"
            className="text-accent"
            isDisabled={pending || !editingId}
            size="sm"
            startContent={<Plus size={15} />}
            type="button"
            variant="outline"
            onPress={this.props.onAdd}
          >
            {t.manager.add}
          </Button>
        </div>
        {grades.length ? (
          <ul className="flex flex-col gap-2">
            {grades.map((grade) => {
              const isEditing = grade.id === editingId;

              return (
                <li
                  key={grade.id}
                  aria-current={isEditing ? "true" : undefined}
                  className={clsx(
                    "flex flex-col gap-2 rounded-xl border bg-surface p-3",
                    isEditing
                      ? "border-accent ring-1 ring-accent/40"
                      : "border-separator/70",
                  )}
                >
                  <span className="flex items-start gap-2">
                    {/* Wrapped, not truncated: long grade names and several
                        factories are common. */}
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-bold break-words">
                        {grade.customer} · {grade.grade}
                      </span>
                      <span className="mt-0.5 flex items-start gap-1 text-xs text-muted">
                        <Factory className="mt-0.5 shrink-0" size={12} />
                        <span className="min-w-0 break-words">
                          {grade.factoryCodes
                            .map(this.props.factoryLabel)
                            .join(", ")}
                        </span>
                      </span>
                    </span>
                    <Button.Native
                      aria-label={`${t.manager.editItem} ${grade.grade}`}
                      className="rounded-lg p-1.5 text-muted hover:bg-accent-soft hover:text-accent disabled:opacity-40"
                      disabled={pending}
                      onClick={() => this.props.onEdit(grade)}
                    >
                      <Pencil size={15} />
                    </Button.Native>
                    <Button.Native
                      aria-label={`${t.manager.deleteItem} ${grade.grade}`}
                      className="rounded-lg p-1.5 text-muted hover:bg-danger-soft hover:text-danger disabled:opacity-40"
                      disabled={pending}
                      onClick={() => this.props.onDelete(grade)}
                    >
                      <Trash2 size={15} />
                    </Button.Native>
                  </span>
                  <LimitPills
                    limits={grade.limits}
                    none={t.filter.noLimits}
                    tolerances={grade.tolerances}
                  />
                  {grade.priorities.length ? (
                    <span className="text-xs text-muted">
                      {t.priority.label}:{" "}
                      <span className="font-semibold text-foreground">
                        {grade.priorities
                          .map((key) => storageQualityLabels[key])
                          .join(" → ")}
                      </span>
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed border-separator px-4 py-6 text-center text-sm text-muted">
            {t.manager.empty}
          </p>
        )}
      </aside>
    );
  }
}
