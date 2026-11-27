import { setupWorker } from "msw/browser";
import { handlers } from "./handlers";

/** Service worker MSW untuk pratinjau di browser saat backend belum siap. */
export const worker = setupWorker(...handlers);
