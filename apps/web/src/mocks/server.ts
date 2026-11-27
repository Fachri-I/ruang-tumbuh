import { setupServer } from "msw/node";
import { handlers } from "./handlers";

/** Server MSW untuk uji Vitest (Node). */
export const server = setupServer(...handlers);
