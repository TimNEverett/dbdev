import { PostgrestError } from '@supabase/supabase-js'
import { useQuery, UseQueryOptions } from '@tanstack/react-query'
import supabase from '~/lib/supabase'
import { Package } from './package-query'
import { DEFAULT_PAGE_SIZE, getPagination } from '../utils'
import { parseSearchQuery } from './packages-search-query'

export type SortOption = 'popular' | 'newest' | 'oldest' | 'updated'

export type AllPackagesVariables = {
  page?: number
  pageSize?: number
  sort?: SortOption
  search?: string
}

const SELECTED_COLUMNS = [
  'id',
  'package_name',
  'package_alias',
  'handle',
  'partial_name',
  'latest_version',
  'control_description',
  'created_at',
] as const

export type AllPackagesResponse = Pick<
  Package,
  (typeof SELECTED_COLUMNS)[number]
>[]

export type AllPackagesResult = {
  data: AllPackagesResponse
  count: number
}

export async function getAllPackages(
  {
    page = 0,
    pageSize = DEFAULT_PAGE_SIZE,
    sort = 'popular',
    search,
  }: AllPackagesVariables,
  signal?: AbortSignal
): Promise<AllPackagesResult> {
  const { from, to } = getPagination(page, pageSize)

  // If search is provided, use the search_packages RPC with fuzzy matching
  if (search && search.trim()) {
    const { handle, partialName } = parseSearchQuery(search)

    let query = supabase.rpc('search_packages', {
      handle,
      partial_name: partialName,
    })

    if (signal) {
      query = query.abortSignal(signal)
    }

    const { data, error } = await query.returns<AllPackagesResponse>()

    if (error) {
      throw error
    }

    const allData = data ?? []

    // Apply client-side sorting for search results
    const sortedData = sortPackages(allData, sort)

    // Apply client-side pagination
    const paginatedData = sortedData.slice(from, to + 1)

    return {
      data: paginatedData,
      count: allData.length,
    }
  }

  // No search - use different queries based on sort option
  if (sort === 'popular') {
    // Use popular_packages RPC - fetch all and paginate client-side
    // since RPC doesn't support count option and dataset is small
    let query = supabase
      .rpc('popular_packages')
      .select(SELECTED_COLUMNS.join(','))

    if (signal) {
      query = query.abortSignal(signal)
    }

    const { data, error } = await query.returns<AllPackagesResponse>()

    if (error) {
      throw error
    }

    const allData = data ?? []

    return {
      data: allData.slice(from, to + 1),
      count: allData.length,
    }
  }

  if (sort === 'updated') {
    // For "recently updated", we need to get the latest version created_at per package
    // First get all packages with their latest version update time
    let query = supabase
      .from('packages')
      .select(`${SELECTED_COLUMNS.join(',')}, package_versions(created_at)`, {
        count: 'exact',
      })
      .order('created_at', {
        referencedTable: 'package_versions',
        ascending: false,
      })

    if (signal) {
      query = query.abortSignal(signal)
    }

    const { data, error, count } = await query

    if (error) {
      throw error
    }

    // Sort by the latest version's created_at
    const sortedData = (data ?? [])
      .map((pkg: any) => {
        const latestVersionDate =
          pkg.package_versions?.[0]?.created_at ?? pkg.created_at
        return { ...pkg, _lastUpdated: latestVersionDate }
      })
      .sort(
        (a: any, b: any) =>
          new Date(b._lastUpdated).getTime() -
          new Date(a._lastUpdated).getTime()
      )
      .map(({ _lastUpdated, package_versions, ...pkg }: any) => pkg)

    // Apply pagination
    const paginatedData = sortedData.slice(from, to + 1)

    return {
      data: paginatedData as AllPackagesResponse,
      count: count ?? 0,
    }
  }

  // newest or oldest - simple query on packages table
  let query = supabase
    .from('packages')
    .select(SELECTED_COLUMNS.join(','), { count: 'exact' })
    .order('created_at', { ascending: sort === 'oldest' })
    .range(from, to)

  if (signal) {
    query = query.abortSignal(signal)
  }

  const { data, error, count } = await query.returns<AllPackagesResponse>()

  if (error) {
    throw error
  }

  return {
    data: data ?? [],
    count: count ?? 0,
  }
}

function sortPackages(
  packages: AllPackagesResponse,
  sort: SortOption
): AllPackagesResponse {
  switch (sort) {
    case 'newest':
      return [...packages].sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      )
    case 'oldest':
      return [...packages].sort(
        (a, b) =>
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
      )
    case 'popular':
    case 'updated':
    default:
      // For popular and updated, preserve the order from the query
      return packages
  }
}

export type AllPackagesData = Awaited<ReturnType<typeof getAllPackages>>
export type AllPackagesError = PostgrestError

export function getAllPackagesQueryKey(variables: AllPackagesVariables) {
  return ['all-packages', variables] as const
}

export const useAllPackagesQuery = <TData = AllPackagesData>(
  variables: AllPackagesVariables,
  {
    enabled = true,
    ...options
  }: UseQueryOptions<AllPackagesData, AllPackagesError, TData> = {}
) =>
  useQuery<AllPackagesData, AllPackagesError, TData>(
    getAllPackagesQueryKey(variables),
    ({ signal }) => getAllPackages(variables, signal),
    {
      enabled,
      keepPreviousData: true,
      ...options,
    }
  )

export const prefetchAllPackages = (
  client: import('@tanstack/react-query').QueryClient,
  variables: AllPackagesVariables
) => {
  return client.prefetchQuery(getAllPackagesQueryKey(variables), ({ signal }) =>
    getAllPackages(variables, signal)
  )
}
