import { AdminLoginForm } from "./admin-login-form";

/**
 * P-18: formulir A-35 pada layout auth host admin. Tidak ada tautan daftar,
 * lupa kata sandi, atau reset kata sandi (F-20).
 */
export function AdminLoginView() {
  return (
    <section className="flex flex-col">
      <h1 className="mb-[var(--space-8)] text-h1 font-bold tracking-tight text-text">
        Masuk admin
      </h1>

      <AdminLoginForm />
    </section>
  );
}
