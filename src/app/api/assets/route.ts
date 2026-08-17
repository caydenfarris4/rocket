import { makeCollectionRoute } from "@/lib/crud";
import { assetSpec } from "@/lib/specs";

const route = makeCollectionRoute("assets", assetSpec, "value DESC");
export const GET = route.GET;
export const POST = route.POST;
