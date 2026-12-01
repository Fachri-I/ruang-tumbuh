"use client";

import { useEffect } from "react";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { StudentBottomNav } from "@/features/shared/components/StudentBottomNav";
import { RegistrationCard } from "@/features/registrations/components/registration-card";
import { RegistrationDialog } from "@/features/registrations/components/registration-dialog";
import { RetryError } from "@/components/feedback/retry-error";
import { EventBreadcrumb, EventDetailContent } from "@/features/catalog/components/event-detail";
import type { EventDetail } from "@/lib/types/contracts";
import type { Account } from "@ruang-tumbuh/shared";
import { qk } from "@/lib/api/query-keys";

interface StudentEventDetailClientProps {
  initialEvent: EventDetail | null;
  initialSession: Account | null;
}

export function StudentEventDetailClient({ initialEvent, initialSession }: StudentEventDetailClientProps) {
  const queryClient = useQueryClient();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [dialogEvent, setDialogEvent] = useState<EventDetail | null>(null);

  // Provide initial session data to query cache to avoid "Belum login" flash
  useEffect(() => {
    if (initialSession) {
      queryClient.setQueryData(qk.session(), initialSession);
    }
  }, [initialSession, queryClient]);

  const handleOpenDialog = (event: EventDetail) => {
    setDialogEvent(event);
    setDialogOpen(true);
  };

  const handleDialogSuccess = () => {
    // Refresh could be handled by RegistrationCard's internal query invalidation
    setDialogEvent(null);
    setDialogOpen(false);
  };

  if (!initialEvent) {
    return (
      <main id="main" className="w-full bg-canvas flex-grow">
        <div className="flex flex-col w-full">
          <div className="max-w-[1200px] w-full mx-auto px-4 md:px-8 py-6 md:py-8">
            <RetryError
              message="Acara tidak ditemukan"
              className="mt-[var(--space-8)]"
            />
          </div>
        </div>
        <StudentBottomNav />
      </main>
    );
  }

  return (
    <>
      <main id="main" className="w-full bg-canvas flex-grow">
        <div className="flex flex-col w-full">
          <div className="max-w-[1200px] w-full mx-auto px-4 md:px-8 py-6 md:py-8">
            <div className="mb-6">
              <EventBreadcrumb />
            </div>

            <div className="flex flex-col lg:flex-row items-start gap-8">
              <div className="flex-1 w-full flex flex-col gap-8 min-w-0">
                <EventDetailContent event={initialEvent} />
              </div>

              <aside className="w-full lg:w-[360px] shrink-0 sticky top-24 space-y-6">
                <RegistrationCard
                  eventId={initialEvent.id}
                  eventData={initialEvent}
                  onOpenDialog={handleOpenDialog}
                  initialSession={initialSession}
                />
              </aside>
            </div>
          </div>
        </div>
        <StudentBottomNav />
      </main>

      {dialogOpen && dialogEvent && (
        <RegistrationDialog
          event={dialogEvent}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          onSuccess={handleDialogSuccess}
        />
      )}
    </>
  );
}