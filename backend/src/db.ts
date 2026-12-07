import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "./generated/prisma/client.js";

// Sin conexión al importar, sin servidor ni endpoints. La futura API suministrará su configuración.
export function crearCliente(connectionString: string) {
  return new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
}
