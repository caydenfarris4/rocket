import { makeItemRoute } from "@/lib/crud";
import { assetSpec } from "@/lib/specs";

const route = makeItemRoute("assets", assetSpec);
export const PATCH = route.PATCH;
export const DELETE = route.DELETE;
