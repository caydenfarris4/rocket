import { makeCollectionRoute } from "@/lib/crud";
import { incomeSpec } from "@/lib/specs";

const route = makeCollectionRoute("income_streams", incomeSpec, "amount DESC");
export const GET = route.GET;
export const POST = route.POST;
