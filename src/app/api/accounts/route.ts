import { makeCollectionRoute } from "@/lib/crud";
import { accountSpec } from "@/lib/specs";

const route = makeCollectionRoute("accounts", accountSpec, "balance DESC");
export const GET = route.GET;
export const POST = route.POST;
