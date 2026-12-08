import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.js";

// Sin conexión al importar. El runtime solo utiliza el rol de aplicación.
export function crearCliente(connectionString: string) {
  if (new URL(connectionString).username !== 'aytana_app') throw new Error('El runtime requiere aytana_app.');
  return new PrismaClient({ adapter: new PrismaPg({ connectionString, options: '-c timezone=UTC', connectionTimeoutMillis: 5000, statement_timeout: 10000 }) });
}
