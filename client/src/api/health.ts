import { apiRequest } from "./http";

export interface HealthStatus {
  status: "ok";
  database: "ok";
}

export function getReadiness(signal?: AbortSignal): Promise<HealthStatus> {
  return apiRequest<HealthStatus>("/health/ready", { base: "/api", signal });
}
