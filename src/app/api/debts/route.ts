import { makeCollectionRoute } from "@/lib/crud";
import { debtSpec } from "@/lib/specs";

const route = makeCollectionRoute("debts", debtSpec, "apr DESC");
export const GET = route.GET;
export const POST = route.POST;
