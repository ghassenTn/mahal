import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  apiListUsers,
  apiCreateUser,
  apiUpdateUser,
  apiDeleteUser,
  type ShopMember,
  type CreateUserPayload,
  type UpdateUserPayload,
} from "@/lib/api";

const USERS_KEY = ["shop-users"];

/** Fetch all users in the current shop. */
export function useShopUsers(search = "") {
  return useQuery<ShopMember[]>({
    queryKey: [...USERS_KEY, search],
    queryFn: () => apiListUsers(search),
  });
}

/** Mutation: create a new user. */
export function useCreateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateUserPayload) => apiCreateUser(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: USERS_KEY }),
  });
}

/** Mutation: update a user's role/email/active. */
export function useUpdateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, data }: { userId: number; data: UpdateUserPayload }) =>
      apiUpdateUser(userId, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: USERS_KEY }),
  });
}

/** Mutation: delete a user. */
export function useDeleteUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: number) => apiDeleteUser(userId),
    onSuccess: () => qc.invalidateQueries({ queryKey: USERS_KEY }),
  });
}
