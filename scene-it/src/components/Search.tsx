import { useEffect, useState } from 'react'
import type { WatchStatus } from './Watchlist'
import type { WatchItem } from './Watchlist'
import SeasonPicker from './SeasonPicker'

type SearchVideo = {
  id: string
  key: string
  name: string
  site: string
  type: string
  official: boolean
  published_at?: string
}

type MediaResult = {
  id: number
  media_type: 'movie' | 'tv'
  title?: string
  name?: string
  release_date?: string
  first_air_date?: string
  poster_path: string | null
  overview: string
  vote_average?: number
}

type SearchResponse = {
  results: MediaResult[]
}

type SearchDetails = {
  genres?: Array<{ id: number; name: string }>
  number_of_seasons?: number
  number_of_episodes?: number
  videos?: { results?: SearchVideo[] }
  release_dates?: {
    results?: Array<{
      iso_3166_1: string
      release_dates?: Array<{ certification?: string }>
    }>
  }
  content_ratings?: {
    results?: Array<{
      iso_3166_1: string
      rating?: string
    }>
  }
}

type ActiveVideo = {
  itemKey: string
  video: SearchVideo
}

export type AddTitleInput = {
  id: number
  media_type: 'movie' | 'tv'
  title: string
  poster_path: string | null
  release_date: string | null
  overview: string
  status: WatchStatus
  watched_with: string
  season_number: number | null
  season_completed: boolean
}

type SearchProps = {
  onAddTitle: (item: AddTitleInput) => Promise<void>
  existingItems: WatchItem[]
  onEdit: (item: WatchItem) => void
  onRemove: (item: WatchItem) => void | Promise<void>
}

const tvStatuses: WatchStatus[] = [
  'Not started',
  'Watching',
  'Paused',
  'Dropped',
  'Completed',
]

const movieStatuses: WatchStatus[] = ['Not started', 'Completed']
const TMDB_API_KEY = import.meta.env.VITE_TMDB_API_KEY

function getAgeRating(
  mediaType: 'movie' | 'tv',
  details?: SearchDetails,
) {
  if (!details) return 'Not available'

  if (mediaType === 'movie') {
    const usRelease = details.release_dates?.results?.find(
      (result) => result.iso_3166_1 === 'US',
    )

    const certification = usRelease?.release_dates?.find(
      (release) => release.certification?.trim(),
    )?.certification

    return certification || 'Not rated'
  }

  const usRating = details.content_ratings?.results?.find(
    (result) => result.iso_3166_1 === 'US',
  )?.rating

  return usRating || 'Not rated'
}

function getSearchVideos(details?: SearchDetails) {
  const videos = (details?.videos?.results ?? []).filter(
    (video) =>
      video.site === 'YouTube' &&
      Boolean(video.key) &&
      (video.type === 'Trailer' || video.type === 'Teaser'),
  )

  const teaser = videos.find((video) => video.type === 'Teaser')
  const trailers = videos.filter((video) => video.type === 'Trailer')

  return teaser ? [teaser, ...trailers] : trailers
}

export default function Search({
  onAddTitle,
  existingItems,
  onEdit,
  onRemove,
}: SearchProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<MediaResult[]>([])
  const [detailsByKey, setDetailsByKey] =
    useState<Record<string, SearchDetails>>({})
  const [detailsLoadingKeys, setDetailsLoadingKeys] =
    useState<Set<string>>(new Set())
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [addError, setAddError] = useState('')
  const [activeVideo, setActiveVideo] =
    useState<ActiveVideo | null>(null)

  const [selectedItem, setSelectedItem] =
    useState<MediaResult | null>(null)
  const [selectedStatus, setSelectedStatus] =
    useState<WatchStatus>('Not started')
  const [watchedWith, setWatchedWith] = useState('')
  const [seasonNumber, setSeasonNumber] =
    useState<number | null>(null)
  const [seasonCompleted, setSeasonCompleted] = useState(false)
  const [isAdding, setIsAdding] = useState(false)

  useEffect(() => {
    const trimmedQuery = query.trim()

    if (!trimmedQuery) {
      setResults([])
      setError('')
      setIsLoading(false)
      setActiveVideo(null)
      return
    }

    const controller = new AbortController()

    setIsLoading(true)
    setError('')

    const timeoutId = window.setTimeout(async () => {
      try {
        if (!TMDB_API_KEY) {
          throw new Error('TMDB API key is missing from .env.local.')
        }

        const params = new URLSearchParams({
          api_key: TMDB_API_KEY,
          query: trimmedQuery,
          include_adult: 'false',
        })

        const response = await fetch(
          `https://api.themoviedb.org/3/search/multi?${params}`,
          { signal: controller.signal },
        )

        if (!response.ok) {
          throw new Error('Search failed.')
        }

        const data: SearchResponse = await response.json()

        if (controller.signal.aborted) return

        setResults(
          data.results.filter(
            (result) =>
              result.media_type === 'movie' ||
              result.media_type === 'tv',
          ),
        )
      } catch (searchError) {
        if (!controller.signal.aborted) {
          setError(
            searchError instanceof Error
              ? searchError.message
              : 'Something went wrong.',
          )
          setResults([])
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false)
        }
      }
    }, 350)

    return () => {
      window.clearTimeout(timeoutId)
      controller.abort()
    }
  }, [query])

  useEffect(() => {
    if (results.length === 0 || !TMDB_API_KEY) {
      setDetailsLoadingKeys(new Set())
      setDetailsByKey({})
      return
    }

    const controller = new AbortController()
    const keys = results.map(
      (item) => `${item.media_type}-${item.id}`,
    )

    setDetailsByKey({})
    setDetailsLoadingKeys(new Set(keys))

    async function loadDetails() {
      let nextIndex = 0

      async function worker() {
        while (nextIndex < results.length) {
          const index = nextIndex
          nextIndex += 1

          const item = results[index]
          const itemKey = `${item.media_type}-${item.id}`
          const appendedDetails =
            item.media_type === 'movie'
              ? 'videos,release_dates'
              : 'videos,content_ratings'

          try {
            const params = new URLSearchParams({
              api_key: TMDB_API_KEY,
              append_to_response: appendedDetails,
            })

            const response = await fetch(
              `https://api.themoviedb.org/3/${item.media_type}/${item.id}?${params}`,
              { signal: controller.signal },
            )

            if (!response.ok) continue

            const details: SearchDetails = await response.json()

            if (controller.signal.aborted) return

            setDetailsByKey((current) => ({
              ...current,
              [itemKey]: details,
            }))
          } catch {
            // Keep the result available if its extra details cannot load.
          } finally {
            if (!controller.signal.aborted) {
              setDetailsLoadingKeys((current) => {
                const next = new Set(current)
                next.delete(itemKey)
                return next
              })
            }
          }
        }
      }

      const workerCount = Math.min(4, results.length)

      await Promise.all(
        Array.from({ length: workerCount }, () => worker()),
      )
    }

    void loadDetails()

    return () => {
      controller.abort()
    }
  }, [results])

  function openAddDialog(item: MediaResult) {
    setSelectedStatus('Not started')
    setWatchedWith('')
    setSeasonNumber(null)
    setSeasonCompleted(false)
    setAddError('')
    setSelectedItem(item)
  }

  function changeStatus(status: WatchStatus) {
    setSelectedStatus(status)

    if (status === 'Not started') {
      setSeasonNumber(null)
      setSeasonCompleted(false)
    }
  }

  function toggleVideo(itemKey: string, video: SearchVideo) {
    setActiveVideo((current) => {
      if (
        current?.itemKey === itemKey &&
        current.video.id === video.id
      ) {
        return null
      }

      return { itemKey, video }
    })
  }

  async function confirmAdd() {
    if (!selectedItem || isAdding) return

    const title =
      selectedItem.title ?? selectedItem.name ?? 'Untitled'

    const releaseDate =
      selectedItem.release_date ||
      selectedItem.first_air_date ||
      null

    const trackSeason =
      selectedItem.media_type === 'tv' &&
      selectedStatus !== 'Not started'

    setIsAdding(true)
    setAddError('')

    try {
      await onAddTitle({
        id: selectedItem.id,
        media_type: selectedItem.media_type,
        title,
        poster_path: selectedItem.poster_path,
        release_date: releaseDate,
        overview: selectedItem.overview ?? '',
        status: selectedStatus,
        watched_with: watchedWith.trim(),
        season_number: trackSeason ? seasonNumber : null,
        season_completed:
          trackSeason && seasonNumber !== null
            ? seasonCompleted
            : false,
      })

      setSelectedItem(null)
      setWatchedWith('')
      setSeasonNumber(null)
      setSeasonCompleted(false)
    } catch (addError) {
      setAddError(
        addError instanceof Error
          ? addError.message
          : `Could not add ${title}. Please try again.`,
      )
    } finally {
      setIsAdding(false)
    }
  }

  return (
    <section className="movie-search">
      <label className="search-box">
        <span aria-hidden="true">⌕</span>

        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search movies or TV shows..."
          aria-label="Search movies and TV shows"
        />
      </label>

      {isLoading && (
        <p className="search-message">Searching…</p>
      )}

      {error && (
        <p className="search-error" role="alert">
          {error}
        </p>
      )}

      {!isLoading &&
        !error &&
        query.trim() &&
        results.length === 0 && (
          <p className="search-message">
            No results found. Try another title.
          </p>
        )}

      {results.length > 0 && (
        <div className="search-results">
          {results.map((item) => {
            const title = item.title ?? item.name ?? 'Untitled'
            const releaseDate =
              item.release_date || item.first_air_date
            const itemKey = `${item.media_type}-${item.id}`

            const existingItem = existingItems.find(
              (savedItem) =>
                savedItem.tmdbId === item.id &&
                savedItem.type ===
                  (item.media_type === 'movie' ? 'Movie' : 'TV Show'),
            )

            const details = detailsByKey[itemKey]
            const isDetailsLoading =
              detailsLoadingKeys.has(itemKey)
            const videos = getSearchVideos(details)
            const rating =
              typeof item.vote_average === 'number'
                ? `${item.vote_average.toFixed(1)} / 10`
                : 'Not rated'
            const genres =
              details?.genres?.map((genre) => genre.name) ?? []

            return (
              <article className="search-result" key={itemKey}>
                {item.poster_path ? (
                  <img
                    className="search-poster"
                    src={`https://image.tmdb.org/t/p/w342${item.poster_path}`}
                    alt={`${title} poster`}
                    loading="lazy"
                  />
                ) : (
                  <div className="search-poster search-poster-empty">
                    No poster
                  </div>
                )}

                <div className="search-result-info">
                  <span className="search-media-type">
                    {item.media_type === 'movie'
                      ? 'Movie'
                      : 'TV Show'}
                  </span>

                  <h3>{title}</h3>

                  <p className="search-year">
                    {releaseDate
                      ? releaseDate.slice(0, 4)
                      : 'Release year unknown'}
                  </p>

                  {item.media_type === 'tv' && (
                    <p className="search-episode-meta">
                      {details?.number_of_seasons ?? '—'} seasons
                      <span aria-hidden="true">·</span>
                      {details?.number_of_episodes ?? '—'} episodes
                    </p>
                  )}
                </div>

                <div className="search-result-actions">
                  {existingItem ? (
                    <>
                      <span className="search-added-label">
                        Added
                      </span>

                      <button
                        className="dialog-cancel"
                        type="button"
                        onClick={() => onEdit(existingItem)}
                      >
                        Edit
                      </button>

                      <button
                        className="dialog-cancel"
                        type="button"
                        onClick={() => void onRemove(existingItem)}
                      >
                        Remove
                      </button>
                    </>
                  ) : (
                    <button
                      className="add-title-button"
                      type="button"
                      onClick={() => openAddDialog(item)}
                    >
                      Add
                    </button>
                  )}
                </div>

                <div className="search-result-details">
                  <div className="search-facts">
                    <span className="search-score-pill">
                      ★ {rating}
                    </span>
                    <span className="search-certification-pill">
                      {getAgeRating(item.media_type, details)}
                    </span>
                  </div>

                  <div className="search-genres">
                    {genres.length > 0 ? (
                      genres.map((genre) => (
                        <span
                          className="search-genre-pill"
                          key={genre}
                        >
                          {genre}
                        </span>
                      ))
                    ) : (
                      <span className="search-detail-muted">
                        {isDetailsLoading
                          ? 'Loading genres…'
                          : 'Genres unavailable'}
                      </span>
                    )}
                  </div>

                  <div className="search-overview-block">
                    <h4>Overview</h4>
                    <p className="search-overview">
                      {item.overview ||
                        'No description available.'}
                    </p>
                  </div>

                  <div className="search-videos">
                    <h4>Trailers and teasers</h4>

                    {isDetailsLoading ? (
                      <p className="search-video-empty">
                        Loading videos…
                      </p>
                    ) : videos.length > 0 ? (
                      <>
                        <div className="search-video-list">
                          {videos.map((video) => {
                            const isPlaying =
                              activeVideo?.itemKey === itemKey &&
                              activeVideo.video.id === video.id

                            return (
                              <button
                                className={`search-video-link ${
                                  isPlaying ? 'is-playing' : ''
                                }`}
                                key={video.id}
                                type="button"
                                aria-pressed={isPlaying}
                                onClick={() =>
                                  toggleVideo(itemKey, video)
                                }
                              >
                                <span className="search-video-type">
                                  {video.type}
                                </span>
                                <span className="search-video-name">
                                  {video.name}
                                </span>
                                {video.official && (
                                  <span className="search-video-official">
                                    Official
                                  </span>
                                )}
                              </button>
                            )
                          })}
                        </div>

                        {activeVideo?.itemKey === itemKey && (
                          <div className="search-video-player">
                            <iframe
                              src={`https://www.youtube-nocookie.com/embed/${activeVideo.video.key}?autoplay=1&rel=0`}
                              title={activeVideo.video.name}
                              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                              referrerPolicy="strict-origin-when-cross-origin"
                              allowFullScreen
                            />

                            <button
                              className="search-video-close"
                              type="button"
                              onClick={() => setActiveVideo(null)}
                            >
                              Close video
                            </button>
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="search-video-empty">
                        No trailers or teasers available.
                      </p>
                    )}
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      )}

      {selectedItem && (
        <div
          className="dialog-backdrop"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !isAdding
            ) {
              setSelectedItem(null)
            }
          }}
        >
          <section
            className="add-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-dialog-title"
          >
            <p className="eyebrow">ADD TO YOUR COLLECTION</p>

            <h2 id="add-dialog-title">
              {selectedItem.title ??
                selectedItem.name ??
                'Untitled'}
            </h2>

            <label className="status-select-label">
              {selectedItem.media_type === 'movie'
                ? 'Add movie as'
                : 'Add to section'}

              <select
                value={selectedStatus}
                disabled={isAdding}
                onChange={(event) =>
                  changeStatus(event.target.value as WatchStatus)
                }
              >
                {(selectedItem.media_type === 'movie'
                  ? movieStatuses
                  : tvStatuses
                ).map((status) => (
                  <option key={status} value={status}>
                    {selectedItem.media_type === 'movie' &&
                    status === 'Not started'
                      ? 'Add to watchlist'
                      : selectedItem.media_type === 'movie' &&
                          status === 'Completed'
                        ? 'Mark as completed'
                        : status}
                  </option>
                ))}
              </select>
            </label>

            {selectedItem.media_type === 'tv' &&
              selectedStatus !== 'Not started' && (
                <SeasonPicker
                  tmdbId={selectedItem.id}
                  apiKey={TMDB_API_KEY}
                  seasonNumber={seasonNumber}
                  seasonCompleted={seasonCompleted}
                  onSeasonChange={setSeasonNumber}
                  onCompletedChange={setSeasonCompleted}
                />
              )}

            <label className="status-select-label edit-note-label">
              Who did you watch it with?

              <input
                className="dialog-text-input"
                type="text"
                value={watchedWith}
                onChange={(event) =>
                  setWatchedWith(event.target.value)
                }
                placeholder="Add names (optional)"
              />
            </label>

            {addError && (
              <p className="search-error" role="alert">
                {addError}
              </p>
            )}

            <div className="dialog-actions">
              <button
                className="dialog-cancel"
                type="button"
                disabled={isAdding}
                onClick={() => setSelectedItem(null)}
              >
                Cancel
              </button>

              <button
                className="add-title-button"
                type="button"
                disabled={isAdding}
                onClick={() => void confirmAdd()}
              >
                {isAdding ? 'Adding…' : 'Add to collection'}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  )
}