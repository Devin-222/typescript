import { useEffect, useRef, useState } from 'react'
import type { WatchItem } from './Watchlist'

type TitleDetailsProps = {
  item: WatchItem
  onClose: () => void
  onEdit: (item: WatchItem) => void
  onRemove: (item: WatchItem) => void
}

type MediaVideo = {
  id: string
  key: string
  name: string
  site: string
  type: string
  official: boolean
  published_at?: string
}

type MediaDetails = {
  overview?: string
  vote_average?: number
  runtime?: number | null
  episode_run_time?: number[]
  number_of_seasons?: number
  number_of_episodes?: number
  genres?: { id: number; name: string }[]
  poster_path?: string | null
  release_date?: string
  first_air_date?: string
  videos?: { results: MediaVideo[] }
}

type MovieReleaseDate = {
  certification: string
  type: number
}

type MovieReleaseCountry = {
  iso_3166_1: string
  release_dates: MovieReleaseDate[]
}

type MovieReleaseDatesResponse = {
  results: MovieReleaseCountry[]
}

type TVContentRating = {
  iso_3166_1: string
  rating: string
}

type TVContentRatingsResponse = {
  results: TVContentRating[]
}

const TMDB_API_KEY = import.meta.env.VITE_TMDB_API_KEY

async function loadUsCertification(
  mediaType: 'movie' | 'tv',
  tmdbId: number,
  signal: AbortSignal,
): Promise<string> {
  if (!TMDB_API_KEY) return ''

  const endpoint =
    mediaType === 'movie'
      ? `https://api.themoviedb.org/3/movie/${tmdbId}/release_dates`
      : `https://api.themoviedb.org/3/tv/${tmdbId}/content_ratings`

  const params = new URLSearchParams({
    api_key: TMDB_API_KEY,
  })

  try {
    const response = await fetch(`${endpoint}?${params}`, { signal })

    if (!response.ok) return ''

    if (mediaType === 'movie') {
      const data: MovieReleaseDatesResponse = await response.json()
      const usRelease = data.results.find(
        (result) => result.iso_3166_1 === 'US',
      )
      const releases = usRelease?.release_dates ?? []

      const preferredRelease =
        releases.find(
          (release) =>
            release.type === 3 && release.certification.trim(),
        ) ??
        releases.find((release) => release.certification.trim())

      return preferredRelease?.certification.trim() ?? ''
    }

    const data: TVContentRatingsResponse = await response.json()

    return (
      data.results
        .find((result) => result.iso_3166_1 === 'US')
        ?.rating.trim() ?? ''
    )
  } catch (ratingError) {
    if (signal.aborted) throw ratingError
    return ''
  }
}

export default function TitleDetails({
  item,
  onClose,
  onEdit,
  onRemove,
}: TitleDetailsProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)

  const [details, setDetails] = useState<MediaDetails | null>(null)
  const [selectedVideo, setSelectedVideo] = useState<MediaVideo | null>(null)
  const [certification, setCertification] = useState('')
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
      setSelectedVideo(null)
      setCertification('')

      try {
        if (!TMDB_API_KEY) {
          throw new Error('TMDB API key is missing.')
        }

        const mediaType = item.type === 'Movie' ? 'movie' : 'tv'

        const params = new URLSearchParams({
          api_key: TMDB_API_KEY,
          language: 'en-US',
          append_to_response: 'videos',
        })

        const [response, usCertification] = await Promise.all([
          fetch(
            `https://api.themoviedb.org/3/${mediaType}/${item.tmdbId}?${params}`,
            { signal: controller.signal },
          ),
          loadUsCertification(mediaType, item.tmdbId, controller.signal),
        ])

        if (!response.ok) {
          throw new Error('Could not load title details.')
        }

        const data: MediaDetails = await response.json()

        if (!controller.signal.aborted) {
          setDetails(data)
          setCertification(usCertification)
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

  const youtubeVideos = (details?.videos?.results ?? []).filter(
    (video) => video.site === 'YouTube' && Boolean(video.key),
  )

  const sortByPreference = (a: MediaVideo, b: MediaVideo) => {
    if (a.official !== b.official) {
      return Number(b.official) - Number(a.official)
    }

    return (b.published_at ?? '').localeCompare(
      a.published_at ?? '',
    )
  }

  const mainTeaser = youtubeVideos
    .filter((video) => video.type === 'Teaser')
    .sort(sortByPreference)[0]

  const trailers = youtubeVideos
    .filter((video) => video.type === 'Trailer')
    .sort(sortByPreference)

  const videos = [
    ...(mainTeaser ? [mainTeaser] : []),
    ...trailers,
  ]

  const posterPath = details?.poster_path || item.posterPath

  const releaseDate =
    details?.release_date || details?.first_air_date

  const year = releaseDate?.slice(0, 4) || item.year || 'Unknown'

  const runtime =
    item.type === 'Movie'
      ? details?.runtime
      : details?.episode_run_time?.[0]

  const hasVoteAverage =
    details?.vote_average != null && details.vote_average > 0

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

            <h2 id="title-details-heading">{item.title}</h2>

            <div className="details-meta">
              <span>{item.type}</span>
              <span>{year}</span>

              {runtime != null && runtime > 0 && (
                <span>
                  {runtime} min
                  {item.type === 'TV Show' ? ' / episode' : ''}
                </span>
              )}
            </div>

            {loading && (
              <p className="details-message">Loading details…</p>
            )}

            {error && (
              <p className="search-error" role="alert">
                {error}
              </p>
            )}

            {(certification || hasVoteAverage) && (
              <div className="details-rating">
                {hasVoteAverage && (
                  <span className="details-score">
                    ★ {details!.vote_average!.toFixed(1)} / 10
                  </span>
                )}

                {certification && (
                  <span className="details-certification">
                    {certification}
                  </span>
                )}
              </div>
            )}

            {details?.genres && details.genres.length > 0 && (
              <div className="details-genres">
                {details.genres.map((genre) => (
                  <span className="details-genre" key={genre.id}>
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
                  <span>{details.number_of_episodes} episodes</span>
                )}
              </div>
            )}

            {!loading && !error && (
              <>
                <section className="details-overview">
                  <h3>Overview</h3>
                  <p>
                    {details?.overview || 'No description available.'}
                  </p>
                </section>

                <section className="details-trailer">
                  <h3>Trailers and teasers</h3>

                  {videos.length > 0 ? (
                    <>
                      <div className="details-video-list">
                        {videos.map((video) => (
                          <button
                            className={`details-video-button ${
                              selectedVideo?.id === video.id
                                ? 'selected'
                                : ''
                            }`}
                            key={video.id}
                            type="button"
                            aria-pressed={selectedVideo?.id === video.id}
                            onClick={() => setSelectedVideo(video)}
                          >
                            <span className="details-video-type">
                              {video.type}
                            </span>

                            <span className="details-video-name">
                              {video.name}
                            </span>

                            {video.official && (
                              <span className="details-video-official">
                                Official
                              </span>
                            )}
                          </button>
                        ))}
                      </div>

                      {selectedVideo && (
                        <div className="details-trailer-player">
                          <iframe
                            src={`https://www.youtube-nocookie.com/embed/${selectedVideo.key}?autoplay=1&rel=0`}
                            title={selectedVideo.name}
                            allow="autoplay; encrypted-media; picture-in-picture"
                            allowFullScreen
                          />
                        </div>
                      )}
                    </>
                  ) : (
                    <p className="details-message">
                      No trailers or teasers are available for this title.
                    </p>
                  )}
                </section>
              </>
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
                      {item.seasonCompleted ? ' · Completed' : ''}
                    </strong>
                  </div>
                )}

              <div className="details-personal-row">
                <span>Watched with</span>
                <strong>{item.watchedWith || 'No note yet'}</strong>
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