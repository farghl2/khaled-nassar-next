import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/query-keys";
import { systemHealthService } from "../services/system-health.service";

export function useSystemHealth() {
  return useQuery({
    queryKey: queryKeys.health.status(),
    queryFn: systemHealthService.getStatus,
    refetchInterval: 60_000,
  });
}
