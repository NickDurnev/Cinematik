import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import {
  addReview,
  deleteReview,
  getReviews,
  updateReview,
} from "@/services/review/service";

import { processDeleteQueryData, processUpdateQueryData } from "../query-utils";

export const useReviews = () =>
  useInfiniteQuery({
    queryKey: ["reviews"],
    queryFn: ({ pageParam = 1 }) => getReviews({ page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: lastPage => {
      if (lastPage.meta.page < lastPage.meta.total_pages) {
        return lastPage.meta.page + 1;
      }
      return null;
    },
  });

// The reviews list is a paged (infinite) query: after a create, success or
// failure, it is read again, so a 409 shows the review that the API stored.
export const useAddReview = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["add-review"],
    mutationFn: addReview,
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["reviews"] }),
  });
};

export const useUpdateReview = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["update-review"],
    mutationFn: updateReview,
    onSuccess: ({ data }) => {
      processUpdateQueryData(queryClient, ["reviews"], data);
    },
  });
};

export const useDeleteReview = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["delete-review"],
    mutationFn: deleteReview,
    onSuccess: ({ data }) => {
      processDeleteQueryData(queryClient, ["reviews"], data);
    },
  });
};
