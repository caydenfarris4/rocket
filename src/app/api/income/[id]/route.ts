import { makeItemRoute } from "@/lib/crud";
import { incomeSpec } from "@/lib/specs";

const route = makeItemRoute("income_streams", incomeSpec);
export const PATCH = route.PATCH;
export const DELETE = route.DELETE;
