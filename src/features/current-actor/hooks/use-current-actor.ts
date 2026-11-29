"use client";

import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/shared/api/query-keys";
import type { CurrentActorDto } from "@/shared/contracts/auth.contract";
import { currentActorService } from "../services/current-actor.service";

export function useCurrentActor(initialData?: CurrentActorDto) {
  return useQuery({
    queryKey: queryKeys.auth.me(),
    queryFn: currentActorService.getMe,
    initialData,
    staleTime: 60_000,
    retry: false,
  });
}

export function useSignOut() {
  const queryClient = useQueryClient();
  const router = useRouter();
  return useMutation({
    mutationFn: currentActorService.signOut,
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: queryKeys.auth.all });
      router.push("/dashboard/sign-in");
    },
  });
}
