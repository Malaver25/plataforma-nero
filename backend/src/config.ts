import { z } from "zod";

export const duraciones = z.object({
  SESSION_TTL_SECONDS: z.coerce.number().int().positive().default(28800),
  RECOVERY_TTL_SECONDS: z.coerce.number().int().positive().default(1800),
  INVITATION_TTL_SECONDS: z.coerce.number().int().positive().default(172800),
});
