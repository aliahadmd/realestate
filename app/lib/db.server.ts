import { drizzle } from "drizzle-orm/d1";
import * as schema from "../../database/schema";
import type { AppBindings } from "./context.server";

export function getDb(env: AppBindings) {
	if (!env.DB) return null;
	return drizzle(env.DB, { schema });
}
