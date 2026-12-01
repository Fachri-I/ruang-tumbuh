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
  ChevronDown,
  ChevronUp,
  GripVertical,
  Pencil,
  ShieldAlert,
  Trash,
} from "lucide-react";
import { useId, useState } from "react";
import type {
  DynamicFormField,
  DynamicFormFieldType,
} from "@ruang-tumbuh/shared";
import { Alert } from "@/components/feedback/alert";
import { cn } from "@/lib/utils";

export const MAX_FORM_QUESTIONS = 10;

export const FIELD_TYPE_LABELS: Record<DynamicFormFieldType, string> = {
  text: "Teks",
  textarea: "Teks panjang",
  number: "Angka",
  dropdown: "Pilihan",
  checkbox: "Centang",
  password: "Kata sandi",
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
  let maxIndex = 0;

  for (const field of fields) {
    const match = /^pertanyaan_(\d+)$/.exec(field.field);
    if (match?.[1]) {
      const parsed = Number.parseInt(match[1], 10);
      if (parsed > maxIndex) maxIndex = parsed;
    }
  }

  let index = Math.max(fields.length + 1, maxIndex + 1);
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
  onEdit: (index: number) => void;
  onRemove: (index: number) => void;
}

/** Satu baris pertanyaan: pegangan seret, tombol Naik/Turun, ubah, hapus. */
interface SortableRowProps {
  field: DynamicFormField;
  index: number;
  onEdit: (index: number) => void;
  onRemove: (index: number) => void;
  onMoveUp: (index: number) => void;
  onMoveDown: (index: number) => void;
  total: number;
}

function SortableRow({
  field,
  index,
  onEdit,
  onRemove,
  onMoveUp,
  onMoveDown,
  total,
}: SortableRowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: field.field });

  const isFirst = index === 0;
  const isLast = index === total - 1;

  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn(
        "group flex flex-col sm:flex-row sm:items-center justify-between gap-[var(--space-4)] p-[var(--space-4)] rounded-xl bg-surface-bright shadow-sm hover:shadow-md transition-shadow",
        isDragging && "shadow-md",
      )}
    >
      <div className="flex items-center gap-[var(--space-3)] min-w-0">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label={`Pindahkan urutan: ${field.label}`}
          className="cursor-grab active:cursor-grabbing text-text-subtle hover:text-on-surface p-1 rounded hover:bg-surface-container-low transition-colors"
        >
          <GripVertical aria-hidden="true" className="size-5 block" />
        </button>
        <div className="flex flex-col min-w-0">
          <div className="flex items-center gap-[var(--space-2)] flex-wrap">
            <span className="font-h4 text-h4 text-on-surface truncate">
              {field.label}
            </span>
            <span className="px-[var(--space-2)] py-0.5 rounded-full bg-surface-container text-cat-lainnya-ink font-micro text-micro">
              {FIELD_TYPE_LABELS[field.type]}
            </span>
          </div>
          <span className="font-small text-small text-text-subtle truncate">
            Field formulir deskriptif respon terbuka
          </span>
        </div>
      </div>
      <div className="flex items-center justify-between sm:justify-end gap-[var(--space-4)] pl-[var(--space-4)] sm:pl-0">
        <div className="flex items-center gap-[var(--space-2)]">
          <span className={field.required ? "font-label text-label text-on-surface" : "font-label text-label text-text-subtle"}>
            {field.required ? "Wajib" : "Opsional"}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={field.required}
            className={cn(
              "w-11 h-6 rounded-full relative transition-colors focus:outline-none p-0.5 flex items-center",
              field.required
                ? "bg-primary-container justify-end"
                : "bg-surface-container-highest justify-start",
            )}
          >
            <span className="w-5 h-5 bg-on-primary rounded-full shadow-sm block" />
          </button>
        </div>
        <div className="flex items-center gap-[var(--space-1)]">
          {/* Up/Down reorder buttons */}
          <button
            type="button"
            aria-label={`Naikkan pertanyaan ${field.label}`}
            className="p-2 text-text-muted hover:text-on-surface hover:bg-surface-container-low rounded-lg transition-colors"
            onClick={() => onMoveUp(index)}
            disabled={isFirst}
            aria-disabled={isFirst}
          >
            <ChevronUp aria-hidden="true" className="size-5" />
          </button>
          <button
            type="button"
            aria-label={`Turunkan pertanyaan ${field.label}`}
            className="p-2 text-text-muted hover:text-on-surface hover:bg-surface-container-low rounded-lg transition-colors"
            onClick={() => onMoveDown(index)}
            disabled={isLast}
            aria-disabled={isLast}
          >
            <ChevronDown aria-hidden="true" className="size-5" />
          </button>
          <button
            type="button"
            aria-label={`Ubah pertanyaan ${field.label}`}
            className="p-2 text-text-muted hover:text-on-surface hover:bg-surface-container-low rounded-lg transition-colors"
            onClick={() => onEdit(index)}
          >
            <Pencil aria-hidden="true" className="size-5" />
          </button>
          <button
            type="button"
            aria-label={`Hapus pertanyaan ${field.label}`}
            className="p-2 text-danger hover:text-danger-hover hover:bg-danger-bg rounded-lg transition-colors"
            onClick={() => onRemove(index)}
          >
            <Trash aria-hidden="true" className="size-5" />
          </button>
        </div>
      </div>
    </li>
  );
}

/**
 * Builder form dinamis P-13 (F-10). Urut ulang lewat `@dnd-kit` dan tombol
 * Naik/Turun (keyboard tetap dapat dipakai tanpa seret). Maksimal 10
 * pertanyaan, `field` unik dibuat otomatis. Saat `locked` (D-11) seluruh
 * kontrol edit disembunyikan dan hanya daftar yang tampil.
 * Design-stitch exact match: docs/design-stitch/penyelenggara/P-13_buat-acara/desktop-langkah-3/index.html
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

  function remove(index: number) {
    onChange(value.filter((_, current) => current !== index));
  }

  function moveUp(index: number) {
    if (index <= 0) return;
    const newValue = [...value];
    const moved = newValue.splice(index, 1)[0];
    if (moved) {
      newValue.splice(index - 1, 0, moved);
      onChange(newValue);
    }
  }

  function moveDown(index: number) {
    if (index >= value.length - 1) return;
    const newValue = [...value];
    const moved = newValue.splice(index, 1)[0];
    if (moved) {
      newValue.splice(index + 1, 0, moved);
      onChange(newValue);
    }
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

    const resolvedKey =
      editor.index === -1 &&
      value.some((current) => current.field === editor.fieldKey)
        ? nextFieldKey(value)
        : editor.fieldKey;

    const field: DynamicFormField = {
      field: resolvedKey,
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

      {/* Counter display - always show except when locked */}
      {!locked && (
        <p className="font-small text-small text-text-muted text-right" aria-live="polite">
          {value.length} dari {MAX_FORM_QUESTIONS} pertanyaan
        </p>
      )}

      {value.length === 0 ? (
        <p className="font-small text-small text-text-muted">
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
                <p className="truncate font-small font-semibold text-text">
                  {field.label}
                </p>
                <p className="font-micro text-micro text-text-subtle">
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
              className="flex flex-col gap-[var(--space-3)]"
            >
              {value.map((field, index) => (
                <SortableRow
                  key={field.field}
                  field={field}
                  index={index}
                  onEdit={openEdit}
                  onRemove={remove}
                  onMoveUp={moveUp}
                  onMoveDown={moveDown}
                  total={value.length}
                />
              ))}
            </ul>
          </SortableContext>
        </DndContext>
      )}

      {/* Editor panel - render whenever editor is open, regardless of value.length */}
      {editor ? (
        <div className="mt-[var(--space-4)] p-[var(--space-4)] rounded-xl bg-surface-container-low flex flex-col gap-[var(--space-4)]" id="add-question-panel">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-[var(--space-2)]">
              <span className="w-2 h-2 rounded-full bg-primary-container" />
              <span className="font-h4 text-h4 text-on-surface">
                {editor.index === -1 ? "Pertanyaan Baru" : "Ubah Pertanyaan"}
              </span>
            </div>
            <span className="font-micro text-micro text-text-subtle uppercase tracking-wider">Konfigurasi Kolom</span>
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-[var(--space-4)] items-end">
            <div className="lg:col-span-5 flex flex-col gap-1.5">
              <label className="font-label text-label text-on-surface" htmlFor={`${idPrefix}-label`}>Label</label>
              <input
                id={`${idPrefix}-label`}
                value={editor.label}
                maxLength={120}
                onChange={(event) =>
                  setEditor({ ...editor, label: event.target.value })
                }
                aria-invalid={editor.error ? true : undefined}
                className="h-11 px-[var(--space-4)] rounded-lg bg-white border border-[#CBD5E1] text-body font-body text-on-surface placeholder:text-text-subtle shadow-xs focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 transition-all"
                placeholder="Contoh: Portofolio atau Link CV"
              />
              {editor.error && editor.error.includes("Label") && (
                <p className="font-small text-small text-danger" role="alert">
                  {editor.error}
                </p>
              )}
            </div>
            <div className="lg:col-span-4 flex flex-col gap-1.5">
              <label className="font-label text-label text-on-surface" htmlFor={`${idPrefix}-type`}>Tipe</label>
              <div className="relative">
                <select
                  id={`${idPrefix}-type`}
                  value={editor.type}
                  onChange={(event) =>
                    setEditor({
                      ...editor,
                      type: event.target.value as DynamicFormFieldType,
                    })
                  }
                  className="w-full h-11 px-[var(--space-4)] pr-10 appearance-none rounded-lg bg-white border border-[#CBD5E1] text-body font-body text-on-surface shadow-xs focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 transition-all cursor-pointer"
                >
                  {Object.entries(FIELD_TYPE_LABELS).map(([type, label]) => (
                    <option key={type} value={type}>
                      {label}
                    </option>
                  ))}
                </select>
                <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-text-subtle text-[20px]">
                  expand_more
                </span>
              </div>
              {editor.error && (editor.error.includes("Pilihan") || editor.error.includes("Opsi")) && (
                <p className="font-small text-small text-danger" role="alert">
                  {editor.error}
                </p>
              )}
            </div>
            <div className="lg:col-span-3 flex flex-col gap-1.5 justify-center">
              <span className="font-label text-label text-on-surface">Keharusan</span>
              <label
                htmlFor={`${idPrefix}-required`}
                className="h-11 px-3.5 rounded-lg bg-white border border-[#CBD5E1] shadow-xs flex items-center justify-between gap-2 cursor-pointer select-none hover:border-[#94A3B8] transition-colors"
              >
                <span className="font-small text-small text-text font-medium whitespace-nowrap">
                  Wajib diisi
                </span>
                <input
                  checked={editor.required}
                  className="sr-only"
                  id={`${idPrefix}-required`}
                  type="checkbox"
                  onChange={(event) =>
                    setEditor({ ...editor, required: event.target.checked })
                  }
                />
                <span
                  aria-hidden="true"
                  className={cn(
                    "w-10 h-6 rounded-full relative transition-colors p-0.5 shrink-0 inline-flex items-center",
                    editor.required ? "bg-[#2563EB]" : "bg-[#CBD5E1]",
                  )}
                >
                  <span
                    className={cn(
                      "w-5 h-5 bg-white rounded-full shadow-sm transition-transform duration-200",
                      editor.required ? "translate-x-4" : "translate-x-0",
                    )}
                  />
                </span>
              </label>
            </div>
            {editor.type === "dropdown" && (
              <div className="lg:col-span-12 flex flex-col gap-1.5">
                <label
                  className="font-label text-label text-on-surface"
                  htmlFor={`${idPrefix}-options`}
                >
                  Opsi (satu per baris)
                </label>
                <textarea
                  id={`${idPrefix}-options`}
                  value={editor.optionsText}
                  onChange={(event) =>
                    setEditor({ ...editor, optionsText: event.target.value })
                  }
                  rows={4}
                  className="h-28 px-[var(--space-4)] py-[var(--space-3)] rounded-lg bg-white border border-[#CBD5E1] text-body font-body text-on-surface placeholder:text-text-subtle shadow-xs focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 resize-none transition-all"
                  placeholder="Contoh: S, M, L, XL"
                />
              </div>
            )}
          </div>
          <div className="flex items-center justify-end gap-[var(--space-2)] pt-[var(--space-2)]">
            <button
              type="button"
              className="h-11 px-[var(--space-4)] rounded-lg text-text-muted hover:text-on-surface font-label text-label font-semibold hover:bg-surface-container transition-colors"
              onClick={() => setEditor(null)}
              id="cancel-add-btn"
              aria-label="Batal"
            >
              Batal
            </button>
            <button
              type="button"
              className="h-11 px-[var(--space-6)] rounded-lg bg-primary-container hover:bg-primary-hover text-on-primary font-label text-label font-semibold shadow-sm transition-colors flex items-center gap-[var(--space-2)]"
              onClick={saveEditor}
              aria-label="Simpan pertanyaan"
            >
              <span className="material-symbols-outlined text-[18px]" aria-hidden="true">check</span>
              <span>Simpan pertanyaan</span>
            </button>
          </div>
        </div>
      ) : null}

      {locked ? null : (
        <div className="flex items-center">
          <button
            type="button"
            className="inline-flex items-center gap-[var(--space-2)] h-11 px-[var(--space-4)] rounded-lg bg-surface text-on-surface font-label text-label font-semibold shadow-sm hover:bg-surface-container-low transition-colors"
            id="toggle-add-btn"
            onClick={openNew}
            disabled={value.length >= MAX_FORM_QUESTIONS || Boolean(editor)}
            aria-label="Tambah pertanyaan"
          >
            <span className="material-symbols-outlined text-[20px] text-primary-ink" aria-hidden="true">add</span>
            <span>Tambah pertanyaan</span>
          </button>
        </div>
      )}
    </div>
  );
}