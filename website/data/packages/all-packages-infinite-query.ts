import { PostgrestError } from '@supabase/supabase-js'
import {
  useInfiniteQuery,
  UseInfiniteQueryOptions,
} from '@tanstack/react-query'
import { getAllPackages, getAllPackagesQueryKey } from './all-packages-query'
import { AllPackagesData, AllPackagesVariables } from './all-packages-query'

export type AllPackagesInfiniteVariables = Omit<
  AllPackagesVariables,
  'page'
> & {
  pageSize?: number
}

export type AllPackagesPageParam = number

export async function getAllPackagesInfinite(
  {
    pageParam = 0,
    pageSize = 20,
    sort = 'popular',
    search,
  }: AllPackagesInfiniteVariables & { pageParam?: AllPackagesPageParam },
  signal?: AbortSignal
): Promise<AllPackagesData> {
  return getAllPackages({ page: pageParam, pageSize, sort, search }, signal)
}

export type AllPackagesInfiniteData = Awaited<
  ReturnType<typeof getAllPackagesInfinite>
>
export type AllPackagesInfiniteError = PostgrestError

export function getAllPackagesInfiniteQueryKey(
  variables: AllPackagesInfiniteVariables
) {
  return ['all-packages-infinite', variables] as const
}

export const useAllPackagesInfiniteQuery = <
  TData = AllPackagesInfiniteData
>(
  variables: AllPackagesInfiniteVariables,
  {
    enabled = true,
    ...options
  }: UseInfiniteQueryOptions<
    AllPackagesInfiniteData,
    AllPackagesInfiniteError,
    TData
  > = {}
) =>
  useInfiniteQuery<
    AllPackagesInfiniteData,
    AllPackagesInfiniteError,
    TData
  >(
    getAllPackagesInfiniteQueryKey(variables),
    ({ pageParam }) =>
      getAllPackagesInfinite({ ...variables, pageParam: pageParam ?? 0 }),
    {
      enabled,
      getNextPageParam: (lastPage, allPages) => {
        const totalCount = lastPage.count
        const currentCount = allPages.length * (variables.pageSize ?? 20)
        if (currentCount < totalCount) {
          return allPages.length
        }
        return undefined
      },
      ...options,
    }
  )

export const prefetchAllPackagesInfinite = (
  client: import('@tanstack/react-query').QueryClient,
  variables: AllPackagesInfiniteVariables
) => {
  return client.fetchInfiniteQuery(
    getAllPackagesInfiniteQueryKey(variables),
    ({ pageParam = 0, signal }) =>
      getAllPackagesInfinite({ ...variables, pageParam }, signal)
  )
}
