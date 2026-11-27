import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetPasswordView } from "@/features/auth/components/reset-password-view";

export const metadata: Metadata = {
  title: "Atur kata sandi baru",
  robots: { index: false, follow: false },
};

/**
 * P-07 (FRONTEND 3.1): publik, CSR dengan token dari query. `Suspense`
 * diperlukan karena `ResetPasswordView` membaca `useSearchParams`; fallback
 * memakai bentuk kartu yang sama agar tidak ada lompatan tata letak.
 */
export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <section className="rounded-[var(--radius-xl)] border border-border bg-surface p-[var(--space-8)] shadow-sm">
          <h1 className="mb-[var(--space-6)] text-h2 font-bold tracking-tight text-text">
            Atur kata sandi baru
          </h1>
          <p role="status" className="text-body text-text-muted">
            Memeriksa tautan...
          </p>
        </section>
      }
    >
      <ResetPasswordView />
    </Suspense>
  );
}
