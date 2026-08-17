import { makeItemRoute } from "@/lib/crud";
import { debtSpec } from "@/lib/specs";

const route = makeItemRoute("debts", debtSpec);
export const PATCH = route.PATCH;
export const DELETE = route.DELETE;
