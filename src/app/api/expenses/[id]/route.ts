import { makeItemRoute } from "@/lib/crud";
import { expenseSpec } from "@/lib/specs";

const route = makeItemRoute("expenses", expenseSpec);
export const PATCH = route.PATCH;
export const DELETE = route.DELETE;
