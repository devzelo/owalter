import { createApiClient } from "@owalter/api-client";
import { API_URL } from "./api-url";

export { API_URL };

export const api = API_URL ? createApiClient(API_URL) : null;
