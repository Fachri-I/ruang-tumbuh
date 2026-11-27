"use client";

import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowDown,
  ArrowUp,
  GripVertical,
  Pencil,
  Plus,
  ShieldAlert,
  Trash,
} from "lucide-react";
import { useId, useState } from "react";
import type {
  DynamicFormField,
  DynamicFormFieldType,
} from "@ruang-tumbuh/shared";
import { Alert } from "@/components/feedback/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const MAX_FORM_QUESTIONS = 10;

export const FIELD_TYPE_LABELS: Record<DynamicFormFieldType, string> = {
  text: "Teks",
  textarea: "Teks panjang",
  number: "Angka",
  dropdown: "Pilihan",
  checkbox: "Centang",
};

export interface DynamicFormBuilderProps {
  value: DynamicFormField[];
  onChange: (fields: DynamicFormField[]) => void;
  /** D-11: hanya baca bila acara `PUBLISHED` dan sudah punya pendaftar. */
  locked: boolean;
}

interface EditorState {
  /** Indeks field yang diedit; `-1` untuk pertanyaan baru. */
  index: number;
  fieldKey: string;
  label: string;
  type: DynamicFormFieldType;
  required: boolean;
  optionsText: string;
  error: string | null;
}

function nextFieldKey(fields: DynamicFormField[]): string {
  const used = new Set(fields.map((field) => field.field));
  let index = fields.length + 1;

  while (used.has(`pertanyaan_${index}`)) index += 1;

  return `pertanyaan_${index}`;
}

function parseOptions(text: string): string[] {
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

interface SortableRowProps {
  field: DynamicFormField;
  index: number;
  total: number;
  onMove: (index: number, direction: -1 | 1) => void;
  onEdit: (index: number) => void;
  onRemove: (index: number) => void;
}

/** Satu baris pertanyaan: pegangan seret, tombol Naik/Turun, ubah, hapus. */
function SortableRow({
  field,
  index,
  total,
  onMove,
  onEdit,
  onRemove,
}: SortableRowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: field.field });

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "flex items-center gap-[var(--space-2)] rounded-[var(--radius-lg)] border border-border bg-surface p-[var(--space-3)]",
        isDragging && "shadow-md",
      )}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label={`Seret pertanyaan ${field.label}`}
        className="flex size-9 shrink-0 cursor-grab items-center justify-center rounded-[var(--radius-md)] text-text-subtle hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <GripVertical aria-hidden="true" className="size-4" />
      </button>

      <div className="min-w-0 flex-1">
        <p className="truncate text-small font-semibold text-text">
          {field.label}
        </p>
        <p className="text-micro text-text-subtle">
          {FIELD_TYPE_LABELS[field.type]}
          {field.required ? " · Wajib" : " · Opsional"}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={`Naikkan pertanyaan ${field.label}`}
          disabled={index === 0}
          onClick={() => onMove(index, -1)}
        >
          <ArrowUp aria-hidden="true" className="size-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={`Turunkan pertanyaan ${field.label}`}
          disabled={index === total - 1}
          onClick={() => onMove(index, 1)}
        >
          <ArrowDown aria-hidden="true" className="size-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={`Ubah pertanyaan ${field.label}`}
          onClick={() => onEdit(index)}
        >
          <Pencil aria-hidden="true" className="size-4" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={`Hapus pertanyaan ${field.label}`}
          onClick={() => onRemove(index)}
        >
          <Trash aria-hidden="true" className="size-4" />
        </Button>
      </div>
    </li>
  );
}

/**
 * Builder form dinamis P-13 (F-10). Urut ulang lewat `@dnd-kit` dan tombol
 * Naik/Turun (keyboard tetap dapat dipakai tanpa seret). Maksimal 10
 * pertanyaan, `field` unik dibuat otomatis. Saat `locked` (D-11) seluruh
 * kontrol edit disembunyikan dan hanya daftar yang tampil.
 */
export function DynamicFormBuilder({
  value,
  onChange,
  locked,
}: DynamicFormBuilderProps) {
  const idPrefix = useId().replace(/:/g, "");
  const [editor, setEditor] = useState<EditorState | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;

    if (!over || active.id === over.id) return;

    const from = value.findIndex((field) => field.field === active.id);
    const to = value.findIndex((field) => field.field === over.id);

    if (from < 0 || to < 0) return;

    onChange(arrayMove(value, from, to));
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= value.length) return;

    const next = [...value];
    [next[index], next[target]] = [next[target]!, next[index]!];
    onChange(next);
  }

  function remove(index: number) {
    onChange(value.filter((_, current) => current !== index));
  }

  function openNew() {
    if (locked || value.length >= MAX_FORM_QUESTIONS) return;

    setEditor({
      index: -1,
      fieldKey: nextFieldKey(value),
      label: "",
      type: "text",
      required: false,
      optionsText: "",
      error: null,
    });
  }

  function openEdit(index: number) {
    const field = value[index];
    if (!field || locked) return;

    setEditor({
      index,
      fieldKey: field.field,
      label: field.label,
      type: field.type,
      required: field.required,
      optionsText: field.options?.join("\n") ?? "",
      error: null,
    });
  }

  function saveEditor() {
    if (!editor) return;

    const label = editor.label.trim();

    if (label.length === 0) {
      setEditor({ ...editor, error: "Label pertanyaan wajib diisi." });
      return;
    }

    const options = parseOptions(editor.optionsText);

    if (editor.type === "dropdown") {
      if (options.length < 2) {
        setEditor({
          ...editor,
          error: "Pilihan wajib memiliki minimal 2 opsi.",
        });
        return;
      }

      if (new Set(options).size !== options.length) {
        setEditor({ ...editor, error: "Opsi pilihan harus unik." });
        return;
      }
    }

    const field: DynamicFormField = {
      field: editor.fieldKey,
      label,
      type: editor.type,
      required: editor.required,
      options: editor.type === "dropdown" ? options : null,
    };

    if (editor.index === -1) {
      onChange([...value, field]);
    } else {
      onChange(
        value.map((current, index) =>
          index === editor.index ? field : current,
        ),
      );
    }

    setEditor(null);
  }

  return (
    <div className="flex flex-col gap-[var(--space-4)]">
      <Alert tone="info" title="Hindari meminta data sensitif">
        Jangan meminta data kesehatan, agama, biometrik, atau keuangan kecuali
        benar-benar diperlukan. Jawaban peserta otomatis dikosongkan 365 hari
        setelah acara.
      </Alert>

      {locked ? (
        <Alert tone="warning" title="Formulir terkunci">
          Form dikunci karena sudah ada pendaftar. Pertanyaan tidak dapat
          diubah.
        </Alert>
      ) : null}

      {value.length === 0 ? (
        <p className="text-small text-text-muted">
          Belum ada pertanyaan tambahan. Pendaftar hanya mengisi data akun.
        </p>
      ) : locked ? (
        <ul aria-label="Pertanyaan pendaftaran" className="flex flex-col gap-2">
          {value.map((field) => (
            <li
              key={field.field}
              className="flex items-center gap-[var(--space-3)] rounded-[var(--radius-lg)] border border-border bg-surface p-[var(--space-3)]"
            >
              <ShieldAlert
                aria-hidden="true"
                className="size-4 shrink-0 text-text-subtle"
              />
              <div className="min-w-0">
                <p className="truncate text-small font-semibold text-text">
                  {field.label}
                </p>
                <p className="text-micro text-text-subtle">
                  {FIELD_TYPE_LABELS[field.type]}
                  {field.required ? " · Wajib" : " · Opsional"}
                </p>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={value.map((field) => field.field)}
            strategy={verticalListSortingStrategy}
          >
            <ul
              aria-label="Pertanyaan pendaftaran"
              className="flex flex-col gap-2"
            >
              {value.map((field, index) => (
                <SortableRow
                  key={field.field}
                  field={field}
                  index={index}
                  total={value.length}
                  onMove={move}
                  onEdit={openEdit}
                  onRemove={remove}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}

      {editor ? (
        <div className="flex flex-col gap-[var(--space-3)] rounded-[var(--radius-xl)] border border-border bg-canvas p-[var(--space-4)]">
          <p className="text-body font-semibold text-text">
            {editor.index === -1 ? "Pertanyaan baru" : "Ubah pertanyaan"}
          </p>

          <div className="flex flex-col gap-[var(--space-1)]">
            <label
              htmlFor={`${idPrefix}-label`}
              className="text-label font-semibold text-text"
            >
              Label
            </label>
            <input
              id={`${idPrefix}-label`}
              value={editor.label}
              maxLength={120}
              onChange={(event) =>
                setEditor({ ...editor, label: event.target.value })
              }
              aria-invalid={editor.error ? true : undefined}
              className="h-11 w-full rounded-[var(--radius-lg)] border border-border-strong bg-surface px-[var(--space-3)] text-body text-text focus:border-primary focus:ring-2 focus:ring-primary focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-[var(--space-1)]">
            <label
              htmlFor={`${idPrefix}-type`}
              className="text-label font-semibold text-text"
            >
              Tipe
            </label>
            <select
              id={`${idPrefix}-type`}
              value={editor.type}
              onChange={(event) =>
                setEditor({
                  ...editor,
                  type: event.target.value as DynamicFormFieldType,
                })
              }
              className="h-11 w-full rounded-[var(--radius-lg)] border border-border-strong bg-surface px-[var(--space-3)] text-body text-text focus:border-primary focus:ring-2 focus:ring-primary focus:outline-none"
            >
              {Object.entries(FIELD_TYPE_LABELS).map(([type, label]) => (
                <option key={type} value={type}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          {editor.type === "dropdown" ? (
            <div className="flex flex-col gap-[var(--space-1)]">
              <label
                htmlFor={`${idPrefix}-options`}
                className="text-label font-semibold text-text"
              >
                Opsi (satu per baris)
              </label>
              <textarea
                id={`${idPrefix}-options`}
                value={editor.optionsText}
                rows={4}
                onChange={(event) =>
                  setEditor({ ...editor, optionsText: event.target.value })
                }
                className="w-full rounded-[var(--radius-lg)] border border-border-strong bg-surface p-[var(--space-3)] text-body text-text focus:border-primary focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>
          ) : null}

          <label className="flex items-center gap-[var(--space-2)] text-small text-text">
            <input
              type="checkbox"
              checked={editor.required}
              onChange={(event) =>
                setEditor({ ...editor, required: event.target.checked })
              }
              className="size-4 rounded border-border-strong text-primary"
            />
            Wajib diisi
          </label>

          {editor.error ? (
            <p role="alert" className="text-small text-danger-ink">
              {editor.error}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-[var(--space-2)]">
            <Button type="button" onClick={saveEditor}>
              Simpan pertanyaan
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => setEditor(null)}
            >
              Batal
            </Button>
          </div>
        </div>
      ) : null}

      {locked ? null : (
        <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
          <p className="text-small text-text-muted" role="status">
            {value.length} dari {MAX_FORM_QUESTIONS} pertanyaan.
          </p>
          <Button
            type="button"
            variant="secondary"
            onClick={openNew}
            disabled={value.length >= MAX_FORM_QUESTIONS || Boolean(editor)}
          >
            <Plus aria-hidden="true" className="size-4" />
            Tambah pertanyaan
          </Button>
        </div>
      )}
    </div>
  );
}
