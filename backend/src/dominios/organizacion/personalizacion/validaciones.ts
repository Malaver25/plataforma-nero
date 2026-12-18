import { z } from 'zod';

export const edicionInterfaz = z.strictObject({
  membresiaId: z.uuid(), version: z.int32().nonnegative(),
  paneles: z.boolean(), indicadores: z.boolean(),
});
export type EdicionInterfaz = z.infer<typeof edicionInterfaz>;
