import { useEffect, useState } from 'react'
import type { WatchStatus } from './Watchlist'
import SeasonPicker from './SeasonPicker'

type MediaResult = {
  id: number
  media_type: 'movie' | 'tv'
  title?: string
  name?: string
  release_date?: string
  first_air_date?: string
  poster_path: string | null
  overview: string
}

type SearchResponse = {
  results: MediaResult[]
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
  existingItemKeys: string[]
}

const statuses: WatchStatus[] = [
  'Not started',
  'Watching',
  'Paused',
  'Dropped',
  'Completed',
]

const TMDB_API_KEY = import.meta.env.VITE_TMDB_API_KEY

export default function Search({
  onAddTitle,
  existingItemKeys,
}: SearchProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<MediaResult[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [addError, setAddError] = useState('')

  const [selectedItem, setSelectedItem] =
    useState<MediaResult | null>(null)

  const [selectedStatus, setSelectedStatus] =
    useState<WatchStatus>('Not started')

  const [watchedWith, setWatchedWith] = useState('')

  const [seasonNumber, setSeasonNumber] =
    useState<number | null>(null)

  const [seasonCompleted, setSeasonCompleted] =
    useState(false)

  const [isAdding, setIsAdding] = useState(false)

  useEffect(() => {
    const trimmedQuery = query.trim()

    if (!trimmedQuery) {
      setResults([])
      setError('')
      setIsLoading(false)
      return
    }

    const controller = new AbortController()

    setIsLoading(true)
    setError('')

    const timeoutId = window.setTimeout(async () => {
      try {
        if (!TMDB_API_KEY) {
          throw new Error(
            'TMDB API key is missing from .env.local.',
          )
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
      <div className="movie-search-heading">
        <p className="eyebrow">FIND SOMETHING TO WATCH</p>
        <h2>Search movies and shows</h2>
      </div>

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
            const title =
              item.title ?? item.name ?? 'Untitled'

            const releaseDate =
              item.release_date || item.first_air_date

            const itemKey = `${item.media_type}-${item.id}`
            const isAdded =
              existingItemKeys.includes(itemKey)

            return (
              <article
                className="search-result"
                key={itemKey}
              >
                {item.poster_path ? (
                  <img
                    className="search-poster"
                    src={`https://image.tmdb.org/t/p/w185${item.poster_path}`}
                    alt={`${title} poster`}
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

                  <p className="search-overview">
                    {item.overview ||
                      'No description available.'}
                  </p>
                </div>

                <button
                  className="add-title-button"
                  type="button"
                  disabled={isAdded}
                  onClick={() => openAddDialog(item)}
                >
                  {isAdded ? 'Added' : 'Add'}
                </button>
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
            <p className="eyebrow">
              ADD TO YOUR COLLECTION
            </p>

            <h2 id="add-dialog-title">
              {selectedItem.title ??
                selectedItem.name ??
                'Untitled'}
            </h2>

            <label className="status-select-label">
              Add to section

              <select
                value={selectedStatus}
                disabled={isAdding}
                onChange={(event) =>
                  changeStatus(
                    event.target.value as WatchStatus,
                  )
                }
              >
                {statuses.map((status) => (
                  <option key={status} value={status}>
                    {status}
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
                {isAdding
                  ? 'Adding…'
                  : 'Add to collection'}
              </button>
            </div>
          </section>
        </div>
      )}
    </section>
  )
}