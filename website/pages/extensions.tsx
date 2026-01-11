import { ArrowUpIcon, ChevronDownIcon, BarsArrowDownIcon } from '@heroicons/react/20/solid'
import { QueryClient, dehydrate } from '@tanstack/react-query'
import { GetServerSideProps } from 'next'
import Head from 'next/head'
import { useRouter } from 'next/router'
import { useCallback, useEffect, useRef, useState } from 'react'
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
  prefetchAllPackagesInfinite,
  useAllPackagesInfiniteQuery,
} from '~/data/packages/all-packages-infinite-query'
import { SortOption } from '~/data/packages/all-packages-query'
import { DEFAULT_PAGE_SIZE } from '~/data/utils'
import { NextPageWithLayout } from '~/lib/types'
import { useDebounce, useIntersectionObserver } from '~/lib/utils'

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: 'popular', label: 'Most Popular' },
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
]

const ExtensionsPage: NextPageWithLayout = () => {
  const router = useRouter()

  // Read state from URL query params
  const sort = (router.query.sort as SortOption) || 'popular'
  const searchQuery = (router.query.search as string) || ''

  // Local state for search input (syncs to URL after debounce)
  const [searchInput, setSearchInput] = useState(searchQuery)
  const debouncedSearch = useDebounce(searchInput, 300)

  // Intersection observer ref for infinite scroll
  const loadMoreRef = useRef<HTMLDivElement>(null)
  const isIntersecting = useIntersectionObserver(loadMoreRef, {
    rootMargin: '200px',
  })

  // Show back to top button on mobile when scrolled down
  const [showBackToTop, setShowBackToTop] = useState(false)

  useEffect(() => {
    const handleScroll = () => {
      setShowBackToTop(window.scrollY > 400)
    }

    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const updateQueryParams = useCallback(
    (params: Partial<{ sort: SortOption; search: string }>) => {
      const newQuery = { ...router.query }

      Object.entries(params).forEach(([key, value]) => {
        if (value === undefined || value === '') {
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
      updateQueryParams({ search: debouncedSearch || undefined })
    }
  }, [debouncedSearch, searchQuery, updateQueryParams])

  // Sync local search input when URL changes (e.g., browser back/forward)
  useEffect(() => {
    setSearchInput(searchQuery)
  }, [searchQuery])

  const {
    data,
    isLoading,
    isError,
    hasNextPage,
    fetchNextPage,
    isFetchingNextPage,
  } = useAllPackagesInfiniteQuery({
    pageSize: DEFAULT_PAGE_SIZE,
    sort,
    search: debouncedSearch,
  })

  // Auto-fetch when scroll sentinel is visible and more pages exist
  useEffect(() => {
    if (isIntersecting && hasNextPage && !isFetchingNextPage) {
      fetchNextPage()
    }
  }, [isIntersecting, hasNextPage, isFetchingNextPage, fetchNextPage])

  // Flatten all pages into single array and deduplicate by id
  const packagesMap = new Map()
  data?.pages.forEach((page) => {
    page.data.forEach((pkg: any) => {
      if (!packagesMap.has(pkg.id)) {
        packagesMap.set(pkg.id, pkg)
      }
    })
  })
  const packages = Array.from(packagesMap.values())
  const totalCount = data?.pages?.[0]?.count ?? 0

  const handleSortChange = (newSort: SortOption) => {
    updateQueryParams({ sort: newSort })
  }

  const currentSortLabel =
    SORT_OPTIONS.find((opt) => opt.value === sort)?.label ?? 'Most Popular'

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
                  <BarsArrowDownIcon className="mr-2 h-4 w-4" />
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

              {/* Infinite scroll sentinel and status */}
              {packages.length > 0 && (
                <div className="flex flex-col items-center gap-4 pt-6">
                  <p className="text-sm text-muted-foreground">
                    Showing {packages.length} of {totalCount} extensions
                  </p>
                  <div
                    ref={loadMoreRef}
                    className="flex items-center justify-center h-8"
                  >
                    {isFetchingNextPage && <Spinner size="sm" />}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Back to top button */}
      {showBackToTop && (
        <button
          onClick={scrollToTop}
          className="fixed bottom-6 right-6 p-3 bg-primary text-primary-foreground rounded-full shadow-lg hover:bg-primary/90 transition-colors"
          aria-label="Back to top"
        >
          <ArrowUpIcon className="h-5 w-5" />
        </button>
      )}
    </>
  )
}

ExtensionsPage.getLayout = (page) => (
  <Layout containerWidth="full">{page}</Layout>
)

export const getServerSideProps: GetServerSideProps = async (context) => {
  const queryClient = new QueryClient()

  // Parse query params from URL
  const sort = (context.query.sort as SortOption) || 'popular'
  const search = (context.query.search as string) || ''

  try {
    await prefetchAllPackagesInfinite(queryClient, {
      pageSize: DEFAULT_PAGE_SIZE,
      sort,
      search,
    })
  } catch (_error) {
    // Continue without prefetched data - client will fetch
  }

  // Fix undefined pageParams for infinite queries
  const dehydratedState = dehydrate(queryClient)
  for (const query of dehydratedState.queries) {
    if (
      'state' in query &&
      query.state.data &&
      typeof query.state.data === 'object' &&
      'pageParams' in query.state.data &&
      Array.isArray(query.state.data.pageParams)
    ) {
      // Replace undefined with null in pageParams
      query.state.data.pageParams = query.state.data.pageParams.map((p: unknown) =>
        p === undefined ? null : p
      )
    }
  }

  return {
    props: {
      dehydratedState,
    },
  }
}

export default ExtensionsPage
