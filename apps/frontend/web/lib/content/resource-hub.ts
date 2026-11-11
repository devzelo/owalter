import { resourceHubResponseSchema, resourceHubSchema, type ResourceHub } from "@owalter/contracts";
import SNAPSHOT from "@/content/resource-hub.json";
import { fromApi, readPublic } from "./api";

/*
 * What the Resource Hub's curated pages link to, as the practice keeps it in
 * the admin portal (plan §7.1), read on the server: ./api says where it comes
 * from. By web address: the pages leave out anything not shown right now.
 */

const HUB_SNAPSHOT: ResourceHub = resourceHubSchema.parse(SNAPSHOT.hub);

export const getResourceHub = (): Promise<ResourceHub> =>
  fromApi(async () => resourceHubResponseSchema.parse(await readPublic("/resource-hub", ["resource-hub"])).hub, () => HUB_SNAPSHOT);

/** One area's links; none if the hub doesn't name it. */
export const areaLinks = (hub: ResourceHub, id: string) => hub.areas.find((a) => a.id === id) ?? { id, posts: [], episodes: [] };
