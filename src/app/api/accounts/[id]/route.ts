import { makeItemRoute } from "@/lib/crud";
import { accountSpec } from "@/lib/specs";

const route = makeItemRoute("accounts", accountSpec);
export const PATCH = route.PATCH;
export const DELETE = route.DELETE;
