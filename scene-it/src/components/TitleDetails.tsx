import { useEffect, useRef, useState } from 'react'
import type { WatchItem } from './Watchlist'

type TitleDetailsProps = {
  item: WatchItem
  onClose: () => void
  onEdit: (item: WatchItem) => void
  onRemove: (item: WatchItem) => void
}

type MediaDetails = {
  overview?: string
  vote_average?: number
  runtime?: number | null
  episode_run_time?: number[]
  number_of_seasons?: number
  number_of_episodes?: number
  genres?: {
    id: number
    name: string
  }[]
  poster_path?: string | null
  release_date?: string
  first_air_date?: string
}

const TMDB_API_KEY = import.meta.env.VITE_TMDB_API_KEY

export default function TitleDetails({
  item,
  onClose,
  onEdit,
  onRemove,
}: TitleDetailsProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  const [details, setDetails] =
    useState<MediaDetails | null>(null)

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const dialog = dialogRef.current

    if (dialog && !dialog.open) {
      dialog.showModal()
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()

    async function loadDetails() {
      setLoading(true)
      setError('')
      setDetails(null)

      try {
        if (!TMDB_API_KEY) {
          throw new Error('TMDB API key is missing.')
        }

        const mediaType =
          item.type === 'Movie' ? 'movie' : 'tv'

        const params = new URLSearchParams({
          api_key: TMDB_API_KEY,
          language: 'en-US',
        })

        const response = await fetch(
          `https://api.themoviedb.org/3/${mediaType}/${item.tmdbId}?${params}`,
          { signal: controller.signal },
        )

        if (!response.ok) {
          throw new Error('Could not load title details.')
        }

        const data: MediaDetails = await response.json()

        if (!controller.signal.aborted) {
          setDetails(data)
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error
              ? err.message
              : 'Could not load title details.',
          )
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadDetails()

    return () => controller.abort()
  }, [item.tmdbId, item.type])

  const posterPath =
    details?.poster_path || item.posterPath

  const releaseDate =
    details?.release_date || details?.first_air_date

  const year =
    releaseDate?.slice(0, 4) || item.year || 'Unknown'

  const runtime =
    item.type === 'Movie'
      ? details?.runtime
      : details?.episode_run_time?.[0]

  return (
    <dialog
      ref={dialogRef}
      className="title-details-dialog"
      aria-labelledby="title-details-heading"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose()
        }
      }}
    >
      <div className="title-details-content">
        <button
          className="details-close-button"
          type="button"
          aria-label="Close title details"
          onClick={onClose}
        >
          ×
        </button>

        <div className="details-layout">
          <div className="details-poster-wrap">
            {posterPath ? (
              <img
                className="details-poster"
                src={`https://image.tmdb.org/t/p/w500${posterPath}`}
                alt={`${item.title} poster`}
              />
            ) : (
              <div className="details-poster-placeholder">
                {item.title.charAt(0).toUpperCase()}
              </div>
            )}
          </div>

          <div className="details-info">
            <p className="eyebrow">
              {item.type === 'Movie'
                ? 'MOVIE DETAILS'
                : 'TV SHOW DETAILS'}
            </p>

            <h2 id="title-details-heading">
              {item.title}
            </h2>

            <div className="details-meta">
              <span>{item.type}</span>

              <span>{year}</span>

              {runtime != null && runtime > 0 && (
                <span>
                  {runtime} min
                  {item.type === 'TV Show'
                    ? ' / episode'
                    : ''}
                </span>
              )}
            </div>

            {loading && (
              <p className="details-message">
                Loading details…
              </p>
            )}

            {error && (
              <p className="search-error" role="alert">
                {error}
              </p>
            )}

            {details?.vote_average != null &&
              details.vote_average > 0 && (
                <div className="details-rating">
                  ★ {details.vote_average.toFixed(1)} / 10
                </div>
              )}

            {details?.genres &&
              details.genres.length > 0 && (
                <div className="details-genres">
                  {details.genres.map((genre) => (
                    <span
                      className="details-genre"
                      key={genre.id}
                    >
                      {genre.name}
                    </span>
                  ))}
                </div>
              )}

            {item.type === 'TV Show' && details && (
              <div className="details-series-info">
                {!!details.number_of_seasons && (
                  <span>
                    {details.number_of_seasons}{' '}
                    {details.number_of_seasons === 1
                      ? 'season'
                      : 'seasons'}
                  </span>
                )}

                {!!details.number_of_episodes && (
                  <span>
                    {details.number_of_episodes} episodes
                  </span>
                )}
              </div>
            )}

            {!loading && !error && (
              <section className="details-overview">
                <h3>Overview</h3>

                <p>
                  {details?.overview ||
                    'No description available.'}
                </p>
              </section>
            )}

            <section className="details-collection">
              <h3>Your collection</h3>

              <div className="details-personal-row">
                <span>Status</span>

                <span
                  className={`status status-${item.status
                    .toLowerCase()
                    .replace(' ', '-')}`}
                >
                  {item.status}
                </span>
              </div>

              {item.type === 'TV Show' &&
                item.seasonNumber != null && (
                  <div className="details-personal-row">
                    <span>Season</span>

                    <strong>
                      Season {item.seasonNumber}
                      {item.seasonCompleted
                        ? ' · Completed'
                        : ''}
                    </strong>
                  </div>
                )}

              <div className="details-personal-row">
                <span>Watched with</span>

                <strong>
                  {item.watchedWith || 'No note yet'}
                </strong>
              </div>
            </section>

            <div className="details-actions">
              <button
                className="add-title-button"
                type="button"
                onClick={() => onEdit(item)}
              >
                Edit details
              </button>

              <button
                className="remove-title-button"
                type="button"
                onClick={() => onRemove(item)}
              >
                Remove
              </button>

              <button
                className="dialog-cancel"
                type="button"
                onClick={onClose}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  )
}