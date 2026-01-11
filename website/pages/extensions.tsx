import { ChevronDownIcon } from '@heroicons/react/20/solid'
import { QueryClient, dehydrate } from '@tanstack/react-query'
import { GetServerSideProps } from 'next'
import Head from 'next/head'
import { useRouter } from 'next/router'
import { useCallback, useEffect, useState } from 'react'
import Layout from '~/components/layouts/Layout'
import PackageCard from '~/components/packages/PackageCard'
import { Button } from '~/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '~/components/ui/dropdown-menu'
import { Input } from '~/components/ui/input'
import Spinner from '~/components/ui/spinner'
import {
  prefetchAllPackages,
  SortOption,
  useAllPackagesQuery,
} from '~/data/packages/all-packages-query'
import { DEFAULT_PAGE_SIZE } from '~/data/utils'
import { NextPageWithLayout } from '~/lib/types'
import { useDebounce } from '~/lib/utils'

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'popular', label: 'Most Popular' },
  { value: 'updated', label: 'Recently Updated' },
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
]

const ExtensionsPage: NextPageWithLayout = () => {
  const router = useRouter()

  // Read state from URL query params
  const page = parseInt(router.query.page as string) || 0
  const sort = (router.query.sort as SortOption) || 'popular'
  const searchQuery = (router.query.search as string) || ''

  // Local state for search input (syncs to URL after debounce)
  const [searchInput, setSearchInput] = useState(searchQuery)
  const debouncedSearch = useDebounce(searchInput, 300)

  const updateQueryParams = useCallback(
    (params: Partial<{ page: number; sort: SortOption; search: string }>) => {
      const newQuery = { ...router.query }

      Object.entries(params).forEach(([key, value]) => {
        if (
          value === undefined ||
          value === '' ||
          (key === 'page' && value === 0)
        ) {
          delete newQuery[key]
        } else {
          newQuery[key] = String(value)
        }
      })

      router.push({ pathname: '/extensions', query: newQuery }, undefined, {
        shallow: true,
      })
    },
    [router]
  )

  // Sync URL search param when input changes (after debounce)
  useEffect(() => {
    if (debouncedSearch !== searchQuery) {
      updateQueryParams({ search: debouncedSearch || undefined, page: 0 })
    }
  }, [debouncedSearch, searchQuery, updateQueryParams])

  // Sync local search input when URL changes (e.g., browser back/forward)
  useEffect(() => {
    setSearchInput(searchQuery)
  }, [searchQuery])

  const { data, isLoading, isError } = useAllPackagesQuery({
    page,
    pageSize: DEFAULT_PAGE_SIZE,
    sort,
    search: debouncedSearch,
  })

  const packages = data?.data ?? []
  const totalCount = data?.count ?? 0
  const totalPages = Math.ceil(totalCount / DEFAULT_PAGE_SIZE)

  const handleSortChange = (newSort: SortOption) => {
    updateQueryParams({ sort: newSort, page: 0 })
  }

  const handlePageChange = (newPage: number) => {
    updateQueryParams({ page: newPage })
  }

  const currentSortLabel =
    SORT_OPTIONS.find((opt) => opt.value === sort)?.label ?? 'Most Popular'

  // Calculate pagination display
  const from = page * DEFAULT_PAGE_SIZE + 1
  const to = Math.min((page + 1) * DEFAULT_PAGE_SIZE, totalCount)

  return (
    <>
      <Head>
        <title>Browse Extensions | dbdev</title>
      </Head>

      <div className="container flex flex-col justify-center pb-20">
        <div className="mt-6 md:mt-20 space-y-4">
          <h2 className="text-2xl font-bold tracking-tight">All Extensions</h2>
          <p className="text-muted-foreground">
            Browse all PostgreSQL extensions on database.dev
          </p>

          {/* Filter controls */}
          <div className="flex flex-col sm:flex-row gap-4 pt-2">
            <div className="flex-1 max-w-md">
              <Input
                type="search"
                placeholder="Search extensions..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
              />
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="w-full sm:w-auto">
                  {currentSortLabel}
                  <ChevronDownIcon className="ml-2 h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {SORT_OPTIONS.map((option) => (
                  <DropdownMenuItem
                    key={option.value}
                    onClick={() => handleSortChange(option.value)}
                    className={sort === option.value ? 'bg-accent' : ''}
                  >
                    {option.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* Loading state */}
          {isLoading && (
            <div className="flex items-center justify-center py-12">
              <Spinner />
            </div>
          )}

          {/* Error state */}
          {isError && (
            <div className="flex items-center justify-center py-12">
              <p className="text-gray-600 dark:text-gray-400">
                Something went wrong. Please try again.
              </p>
            </div>
          )}

          {/* Empty state */}
          {!isLoading && !isError && packages.length === 0 && (
            <div className="flex flex-col items-center justify-center gap-4 py-12 text-center">
              <p className="text-gray-600 dark:text-gray-400">
                No extensions found
              </p>
              {searchInput && (
                <p className="text-sm text-gray-500">
                  Try adjusting your search to find what you&apos;re looking
                  for.
                </p>
              )}
            </div>
          )}

          {/* Package grid */}
          {!isLoading && !isError && packages.length > 0 && (
            <>
              <div className="grid sm:grid-cols-8 md:grid-cols-12 gap-4">
                {packages.map((pkg: any) => (
                  <PackageCard key={pkg.id} pkg={pkg} />
                ))}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6">
                  <p className="text-sm text-muted-foreground">
                    Showing {from}-{to} of {totalCount} extensions
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handlePageChange(page - 1)}
                      disabled={page === 0}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handlePageChange(page + 1)}
                      disabled={page >= totalPages - 1}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  )
}

ExtensionsPage.getLayout = (page) => (
  <Layout containerWidth="full">{page}</Layout>
)

export const getServerSideProps: GetServerSideProps = async (context) => {
  const queryClient = new QueryClient()

  // Parse query params from URL
  const page = parseInt(context.query.page as string) || 0
  const sort = (context.query.sort as SortOption) || 'popular'
  const search = (context.query.search as string) || ''

  try {
    await prefetchAllPackages(queryClient, {
      page,
      pageSize: DEFAULT_PAGE_SIZE,
      sort,
      search,
    })
  } catch (_error) {
    // Continue without prefetched data - client will fetch
  }

  return {
    props: {
      dehydratedState: dehydrate(queryClient),
    },
  }
}

export default ExtensionsPage
