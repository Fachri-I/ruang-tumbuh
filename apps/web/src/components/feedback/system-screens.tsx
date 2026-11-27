"use client";

import {
  Construction,
  SearchX,
  ShieldX,
  TriangleExclamationPoint,
} from "lucide-react";
import { SystemActionLink, SystemReloadButton } from "./system-actions";
import { SystemMessage } from "./system-message";

const ICON_CLASS = "size-6";

/** Microcopy UIUX Bagian 8 (404, 403) dan mockup halaman sistem. */
export function NotFoundScreen() {
  return (
    <SystemMessage
      icon={<SearchX className={ICON_CLASS} strokeWidth={1.5} />}
      title="Halaman tidak ditemukan"
      description="Alamat yang Anda buka tidak tersedia."
    >
      <SystemActionLink href="/">Kembali ke katalog</SystemActionLink>
    </SystemMessage>
  );
}

export function ForbiddenScreen() {
  return (
    <SystemMessage
      icon={<ShieldX className={ICON_CLASS} strokeWidth={1.5} />}
      title="Anda tidak memiliki akses"
      description="Anda tidak memiliki izin untuk melihat halaman ini."
    >
      <SystemActionLink href="/">Kembali</SystemActionLink>
    </SystemMessage>
  );
}

export interface ErrorScreenProps {
  /** `reset` dari `error.tsx`; tanpa prop, tombol memuat ulang halaman. */
  onReload?: () => void;
}

export function ErrorScreen({ onReload }: ErrorScreenProps) {
  return (
    <SystemMessage
      icon={
        <TriangleExclamationPoint className={ICON_CLASS} strokeWidth={1.5} />
      }
      title="Terjadi kesalahan"
      description="Kami sedang memperbaikinya. Coba lagi sebentar lagi."
    >
      <SystemReloadButton onReload={onReload} />
      <SystemActionLink href="/" variant="secondary">
        Kembali ke katalog
      </SystemActionLink>
    </SystemMessage>
  );
}

export function MaintenanceScreen() {
  return (
    <SystemMessage
      icon={<Construction className={ICON_CLASS} strokeWidth={1.5} />}
      title="Sedang dalam perawatan"
      description="Ruang Tumbuh akan kembali sebentar lagi."
    >
      <SystemReloadButton />
      <SystemActionLink href="/" variant="secondary">
        Kembali ke katalog
      </SystemActionLink>
    </SystemMessage>
  );
}
