import { NotFoundScreen } from "@/components/feedback/system-screens";
import { SystemHeader } from "@/components/layout/system-header";

/** 404 untuk rute yang tidak cocok; status HTTP tetap diatur Next. */
export default function NotFound() {
  return (
    <>
      <SystemHeader />
      <main className="flex-1 flex flex-col relative w-full pt-14 pb-safe bg-canvas min-h-screen">
        <NotFoundScreen />
      </main>
    </>
  );
}