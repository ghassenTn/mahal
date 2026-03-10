/**
 * Subscription/trial React Query hooks.
 */
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  apiGetSubscription,
  apiActivateSubscription,
  type SubscriptionInfo,
} from "@/lib/api";
import { useAuth } from "@/hooks/use-auth";

/** Fetch subscription info for the current shop. */
export function useSubscription() {
  const { isAuthenticated } = useAuth();
  return useQuery<SubscriptionInfo>({
    queryKey: ["subscription"],
    queryFn: apiGetSubscription,
    enabled: isAuthenticated,
    // Refetch every 5 minutes to keep trial countdown accurate
    refetchInterval: 5 * 60 * 1000,
  });
}

/** Activate subscription (admin-only, after payment). */
export function useActivateSubscription() {
  const qc = useQueryClient();
  return useMutation<SubscriptionInfo, Error>({
    mutationFn: apiActivateSubscription,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["subscription"] });
    },
  });
}

/**
 * Helper hook to check if the current shop can create new data.
 * Returns { canCreate, subscriptionStatus, trialDaysRemaining, isLoading }.
 */
export function useCanCreate() {
  const { user } = useAuth();
  return {
    canCreate: user?.can_create_data ?? true,
    subscriptionStatus: user?.subscription_status ?? "active",
    trialDaysRemaining: user?.trial_days_remaining ?? 0,
    isExpired: user?.subscription_status === "expired" || user?.subscription_status === "frozen",
  };
}
