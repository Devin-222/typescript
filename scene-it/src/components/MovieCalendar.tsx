import { useEffect, useRef, useState } from 'react'
import type { AddTitleInput } from './Search'
import type { WatchItem } from './Watchlist'

type MovieRelease = {
  id: number
  title: string
  release_date: string
  poster_path: string | null
  overview: string
  genre_ids?: number[]
  popularity?: number
}

type DiscoverResponse = {
  page: number
  total_pages: number
  results: MovieRelease[]
}

type VideoResult = {
  id: string
  key: string
  name: string
  site: string
  type: string
  official: boolean
}

type MovieDetailsResponse = {
  videos?: {
    results?: VideoResult[]
  }
}

type MovieCreditsResponse = {
  cast?: Array<{
    id: number
    name: string
  }>
}

type MovieCalendarProps = {
  onAddTitle: (item: AddTitleInput) => Promise<void>
  existingItems: WatchItem[]
}

type MovieGroup = {
  date: string
  movies: MovieRelease[]
}

const TMDB_API_KEY = import.meta.env.VITE_TMDB_API_KEY
const INITIAL_PAGE_COUNT = 5
const POPULAR_MOVIES_PER_MONTH = 5

const regions = [
  { code: 'US', name: 'United States' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'CA', name: 'Canada' },
  { code: 'AU', name: 'Australia' },
  { code: 'NZ', name: 'New Zealand' },
  { code: 'IN', name: 'India' },
]

const genreNames: Record<number, string> = {
  28: 'Action',
  12: 'Adventure',
  16: 'Animation',
  35: 'Comedy',
  80: 'Crime',
  99: 'Documentary',
  18: 'Drama',
  10751: 'Family',
  14: 'Fantasy',
  36: 'History',
  27: 'Horror',
  10402: 'Music',
  9648: 'Mystery',
  10749: 'Romance',
  878: 'Sci-Fi',
  10770: 'TV Movie',
  53: 'Thriller',
  10752: 'War',
  37: 'Western',
}

function getBrowserRegion() {
  const locale =
    typeof navigator !== 'undefined' ? navigator.language : ''
  const regionCode = locale.split('-')[1]?.toUpperCase()

  return regions.some((region) => region.code === regionCode)
    ? regionCode!
    : 'US'
}

function formatLocalDate(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function formatFullDate(dateString: string) {
  const date = new Date(`${dateString}T00:00:00`)

  if (Number.isNaN(date.getTime())) return dateString

  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: '2-digit',
    year: 'numeric',
  }).format(date)
}

function getGenreNames(movie: MovieRelease) {
  return (movie.genre_ids ?? [])
    .map((id) => genreNames[id])
    .filter(Boolean)
}

function getUniqueMovies(movies: MovieRelease[]) {
  return [...new Map(movies.map((movie) => [movie.id, movie])).values()]
}

function groupByReleaseDate(movies: MovieRelease[]): MovieGroup[] {
  return [...movies]
    .sort((first, second) =>
      first.release_date.localeCompare(second.release_date),
    )
    .reduce<MovieGroup[]>((groups, movie) => {
      const lastGroup = groups[groups.length - 1]

      if (lastGroup?.date === movie.release_date) {
        lastGroup.movies.push(movie)
      } else {
        groups.push({
          date: movie.release_date,
          movies: [movie],
        })
      }

      return groups
    }, [])
}

function MainCast({ movieId }: { movieId: number }) {
  const castRef = useRef<HTMLParagraphElement | null>(null)
  const [isNearView, setIsNearView] = useState(false)
  const [cast, setCast] = useState<string[]>([])
  const [isLoading, setIsLoading] = useState(false)

  useEffect(() => {
    const element = castRef.current
    if (!element || isNearView) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsNearView(true)
          observer.disconnect()
        }
      },
      { rootMargin: '250px' },
    )

    observer.observe(element)
    return () => observer.disconnect()
  }, [isNearView])

  useEffect(() => {
    if (!isNearView || !TMDB_API_KEY) return

    const controller = new AbortController()

    async function loadCast() {
      setIsLoading(true)

      try {
        const params = new URLSearchParams({
          api_key: TMDB_API_KEY,
        })

        const response = await fetch(
          `https://api.themoviedb.org/3/movie/${movieId}/credits?${params}`,
          { signal: controller.signal },
        )

        if (!response.ok) return

        const data: MovieCreditsResponse = await response.json()

        if (!controller.signal.aborted) {
          setCast(
            (data.cast ?? [])
              .slice(0, 4)
              .map((person) => person.name),
          )
        }
      } catch {
        // The rest of the calendar remains usable if cast data is unavailable.
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    void loadCast()
    return () => controller.abort()
  }, [isNearView, movieId])

  return (
    <p className="calendar-movie-cast" ref={castRef}>
      {cast.length > 0
        ? cast.join(' · ')
        : isLoading
          ? 'Loading cast…'
          : isNearView
            ? ''
            : ' '}
    </p>
  )
}

export default function MovieCalendar({
  onAddTitle,
  existingItems,
}: MovieCalendarProps) {
  const [region, setRegion] = useState(getBrowserRegion)
  const [allReleases, setAllReleases] = useState<MovieRelease[]>([])
  const [loadedThroughPage, setLoadedThroughPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [showAllReleases, setShowAllReleases] = useState(false)
  const [isLoading, setIsLoading] = useState(true)
  const [isLoadingMore, setIsLoadingMore] = useState(false)
  const [error, setError] = useState('')

  const [activeVideo, setActiveVideo] = useState<{
    movieId: number
    key: string
    title: string
  } | null>(null)
  const [loadingTrailerId, setLoadingTrailerId] = useState<number | null>(
    null,
  )
  const [trailerMessages, setTrailerMessages] = useState<
    Record<number, string>
  >({})
  const [addingMovieId, setAddingMovieId] = useState<number | null>(null)
  const [addMessages, setAddMessages] = useState<
    Record<number, string>
  >({})

  const startDate = formatLocalDate(new Date())

  const endDateObject = new Date()
  endDateObject.setFullYear(endDateObject.getFullYear() + 1)
  const endDate = formatLocalDate(endDateObject)

  useEffect(() => {
    const controller = new AbortController()

    async function fetchPage(pageNumber: number) {
      const params = new URLSearchParams({
        api_key: TMDB_API_KEY,
        language: 'en-US',
        region,
        include_adult: 'false',
        sort_by: 'popularity.desc',
        'primary_release_date.gte': startDate,
        'primary_release_date.lte': endDate,
        with_release_type: '2|3|4',
        page: String(pageNumber),
      })

      const response = await fetch(
        `https://api.themoviedb.org/3/discover/movie?${params}`,
        { signal: controller.signal },
      )

      if (!response.ok) {
        throw new Error('Could not load upcoming movie releases.')
      }

      return (await response.json()) as DiscoverResponse
    }

    async function loadPopularReleases() {
      if (!TMDB_API_KEY) {
        setError('TMDB API key is missing from .env.local.')
        setIsLoading(false)
        return
      }

      setIsLoading(true)
      setError('')
      setAllReleases([])
      setLoadedThroughPage(1)
      setTotalPages(1)

      try {
        const firstPage = await fetchPage(1)

        if (controller.signal.aborted) return

        const lastInitialPage = Math.min(
          INITIAL_PAGE_COUNT,
          Math.max(1, firstPage.total_pages),
        )

        const otherPages = await Promise.all(
          Array.from(
            { length: lastInitialPage - 1 },
            (_, index) => fetchPage(index + 2),
          ),
        )

        if (controller.signal.aborted) return

        const movies = [
          ...firstPage.results,
          ...otherPages.flatMap((pageResult) => pageResult.results),
        ].filter(
          (movie) =>
            movie.release_date >= startDate &&
            movie.release_date <= endDate,
        )

        setAllReleases(getUniqueMovies(movies))
        setTotalPages(firstPage.total_pages)
        setLoadedThroughPage(lastInitialPage)
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : 'Something went wrong while loading releases.',
          )
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }

    void loadPopularReleases()

    return () => controller.abort()
  }, [endDate, region, startDate])

  function changeRegion(nextRegion: string) {
    setRegion(nextRegion)
    setShowAllReleases(false)
    setActiveVideo(null)
    setTrailerMessages({})
    setAddMessages({})
  }

  async function loadMoreReleases() {
    if (isLoadingMore || loadedThroughPage >= totalPages) return

    if (!TMDB_API_KEY) {
      setError('TMDB API key is missing from .env.local.')
      return
    }

    setIsLoadingMore(true)
    setError('')

    const controller = new AbortController()
    const firstPageToLoad = loadedThroughPage + 1
    const lastPageToLoad = Math.min(
      loadedThroughPage + INITIAL_PAGE_COUNT,
      totalPages,
    )

    try {
      const pageResults = await Promise.all(
        Array.from(
          { length: lastPageToLoad - firstPageToLoad + 1 },
          (_, index) => {
            const pageNumber = firstPageToLoad + index
            const params = new URLSearchParams({
              api_key: TMDB_API_KEY,
              language: 'en-US',
              region,
              include_adult: 'false',
              sort_by: 'popularity.desc',
              'primary_release_date.gte': startDate,
              'primary_release_date.lte': endDate,
              with_release_type: '2|3|4',
              page: String(pageNumber),
            })

            return fetch(
              `https://api.themoviedb.org/3/discover/movie?${params}`,
              { signal: controller.signal },
            ).then(async (response) => {
              if (!response.ok) {
                throw new Error('Could not load more movie releases.')
              }

              return (await response.json()) as DiscoverResponse
            })
          },
        ),
      )

      const movies = pageResults
        .flatMap((pageResult) => pageResult.results)
        .filter(
          (movie) =>
            movie.release_date >= startDate &&
            movie.release_date <= endDate,
        )

      setAllReleases((current) =>
        getUniqueMovies([...current, ...movies]),
      )
      setLoadedThroughPage(lastPageToLoad)
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : 'Could not load more movie releases.',
      )
    } finally {
      setIsLoadingMore(false)
    }
  }

  async function playTrailer(movie: MovieRelease) {
    if (activeVideo?.movieId === movie.id) {
      setActiveVideo(null)
      return
    }

    if (!TMDB_API_KEY) {
      setTrailerMessages((current) => ({
        ...current,
        [movie.id]: 'TMDB API key is missing.',
      }))
      return
    }

    setLoadingTrailerId(movie.id)
    setTrailerMessages((current) => ({
      ...current,
      [movie.id]: '',
    }))

    try {
      const params = new URLSearchParams({
        api_key: TMDB_API_KEY,
        append_to_response: 'videos',
      })

      const response = await fetch(
        `https://api.themoviedb.org/3/movie/${movie.id}?${params}`,
      )

      if (!response.ok) {
        throw new Error('Could not load this movie’s trailer.')
      }

      const data: MovieDetailsResponse = await response.json()
      const videos = (data.videos?.results ?? []).filter(
        (video) => video.site === 'YouTube' && Boolean(video.key),
      )

      const trailer =
        videos.find(
          (video) => video.type === 'Trailer' && video.official,
        ) ??
        videos.find((video) => video.type === 'Trailer') ??
        videos.find((video) => video.type === 'Teaser')

      if (!trailer) {
        setTrailerMessages((current) => ({
          ...current,
          [movie.id]: 'No trailer or teaser is available.',
        }))
        return
      }

      setActiveVideo({
        movieId: movie.id,
        key: trailer.key,
        title: trailer.name || `${movie.title} trailer`,
      })
    } catch (trailerError) {
      setTrailerMessages((current) => ({
        ...current,
        [movie.id]:
          trailerError instanceof Error
            ? trailerError.message
            : 'Could not load this movie’s trailer.',
      }))
    } finally {
      setLoadingTrailerId(null)
    }
  }

  async function addMovie(movie: MovieRelease) {
    const alreadyAdded = existingItems.some(
      (item) => item.tmdbId === movie.id && item.type === 'Movie',
    )

    if (alreadyAdded) return

    setAddingMovieId(movie.id)
    setAddMessages((current) => ({
      ...current,
      [movie.id]: '',
    }))

    try {
      await onAddTitle({
        id: movie.id,
        media_type: 'movie',
        title: movie.title,
        poster_path: movie.poster_path,
        release_date: movie.release_date,
        overview: movie.overview ?? '',
        status: 'Not started',
        watched_with: '',
        season_number: null,
        season_completed: false,
      })
    } catch (addError) {
      setAddMessages((current) => ({
        ...current,
        [movie.id]:
          addError instanceof Error
            ? addError.message
            : 'Could not add this movie.',
      }))
    } finally {
      setAddingMovieId(null)
    }
  }

  const popularReleases = (() => {
    const moviesByMonth = new Map<string, MovieRelease[]>()

    for (const movie of [...allReleases].sort(
      (first, second) =>
        (second.popularity ?? 0) - (first.popularity ?? 0),
    )) {
      const monthKey = movie.release_date.slice(0, 7)
      const monthMovies = moviesByMonth.get(monthKey) ?? []

      if (monthMovies.length < POPULAR_MOVIES_PER_MONTH) {
        monthMovies.push(movie)
        moviesByMonth.set(monthKey, monthMovies)
      }
    }

    return [...moviesByMonth.values()].flat()
  })()

  const moviesToDisplay = showAllReleases
    ? allReleases
    : popularReleases

  const groupedReleases = groupByReleaseDate(moviesToDisplay)

  return (
    <section className="movie-calendar" aria-label="Upcoming movie releases">
      <div className="calendar-heading">
        <div>
          <p className="eyebrow">UPCOMING RELEASES</p>
          <h2>Movies in the next 12 months</h2>
          <p className="calendar-date-range">
            {formatFullDate(startDate)} – {formatFullDate(endDate)}
          </p>
        </div>

        <label className="calendar-region-select">
          Release region
          <select
            value={region}
            onChange={(event) => changeRegion(event.target.value)}
          >
            {regions.map((option) => (
              <option key={option.code} value={option.code}>
                {option.name}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="calendar-list-controls">
        <p>
          {showAllReleases
            ? `Showing ${allReleases.length} loaded releases`
            : `Showing up to ${POPULAR_MOVIES_PER_MONTH} popular movies per month`}
        </p>

        <button
          className="calendar-view-toggle"
          type="button"
          onClick={() => setShowAllReleases((showAll) => !showAll)}
          disabled={isLoading}
        >
          {showAllReleases ? 'Show popular releases' : 'Show all releases'}
        </button>
      </div>

      {error && (
        <p className="search-error" role="alert">
          {error}
        </p>
      )}

      {isLoading && (
        <p className="search-message">Loading movie releases…</p>
      )}

      {!isLoading &&
        groupedReleases.map((group) => (
          <section className="calendar-day" key={group.date}>
            <h3>{formatFullDate(group.date)}</h3>

            <div className="calendar-movie-list">
              {group.movies.map((movie) => {
                const existingItem = existingItems.find(
                  (item) =>
                    item.tmdbId === movie.id && item.type === 'Movie',
                )
                const genres = getGenreNames(movie)
                const isPlaying = activeVideo?.movieId === movie.id

                return (
                  <article className="calendar-movie" key={movie.id}>
                    {movie.poster_path ? (
                      <img
                        className="calendar-movie-poster"
                        src={`https://image.tmdb.org/t/p/w185${movie.poster_path}`}
                        alt={`${movie.title} poster`}
                        loading="lazy"
                      />
                    ) : (
                      <div className="calendar-movie-poster calendar-poster-empty">
                        No poster
                      </div>
                    )}

                    <div className="calendar-movie-info">
                      <h4>
                        {movie.title} ({movie.release_date.slice(0, 4)})
                      </h4>

                      {genres.length > 0 && (
                        <p className="calendar-movie-genres">
                          {genres.join(' · ')}
                        </p>
                      )}

                      <MainCast movieId={movie.id} />

                      {movie.overview && (
                        <p className="calendar-movie-overview">
                          {movie.overview}
                        </p>
                      )}

                      {trailerMessages[movie.id] && (
                        <p className="calendar-action-message">
                          {trailerMessages[movie.id]}
                        </p>
                      )}

                      {addMessages[movie.id] && (
                        <p className="search-error" role="alert">
                          {addMessages[movie.id]}
                        </p>
                      )}

                      {isPlaying && activeVideo && (
                        <div className="calendar-trailer">
                          <iframe
                            src={`https://www.youtube-nocookie.com/embed/${activeVideo.key}?autoplay=1&rel=0`}
                            title={activeVideo.title}
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                            referrerPolicy="strict-origin-when-cross-origin"
                            allowFullScreen
                          />
                        </div>
                      )}
                    </div>

                    <div className="calendar-movie-actions">
                      <button
                        className="calendar-action-button"
                        type="button"
                        disabled={loadingTrailerId === movie.id}
                        aria-pressed={isPlaying}
                        onClick={() => void playTrailer(movie)}
                      >
                        {loadingTrailerId === movie.id
                          ? 'Loading trailer…'
                          : isPlaying
                            ? 'Close trailer'
                            : 'Trailer'}
                      </button>

                      {existingItem ? (
                        <span className="calendar-added-label">
                          Added
                        </span>
                      ) : (
                        <button
                          className="calendar-action-button calendar-add-button"
                          type="button"
                          disabled={addingMovieId === movie.id}
                          onClick={() => void addMovie(movie)}
                        >
                          {addingMovieId === movie.id
                            ? 'Adding…'
                            : 'Add to watchlist'}
                        </button>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        ))}

      {!isLoading && !error && moviesToDisplay.length === 0 && (
        <div className="empty-state">
          <h3>No upcoming releases found</h3>
          <p>
            TMDB has no dated movie releases for this region in the
            selected 12-month window.
          </p>
        </div>
      )}

      {showAllReleases &&
        !isLoading &&
        loadedThroughPage < totalPages && (
          <button
            className="calendar-load-more"
            type="button"
            disabled={isLoadingMore}
            onClick={() => void loadMoreReleases()}
          >
            {isLoadingMore ? 'Loading more…' : 'Load more releases'}
          </button>
        )}
    </section>
  )
}