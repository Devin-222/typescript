import { useEffect, useState } from 'react'

type Season = {
  id: number
  name: string
  season_number: number
  episode_count: number
}

type SeasonPickerProps = {
  tmdbId: number
  apiKey: string
  seasonNumber: number | null
  seasonCompleted: boolean
  onSeasonChange: (season: number | null) => void
  onCompletedChange: (completed: boolean) => void
}

function SeasonPicker({
  tmdbId,
  apiKey,
  seasonNumber,
  seasonCompleted,
  onSeasonChange,
  onCompletedChange,
}: SeasonPickerProps) {
  const [seasons, setSeasons] = useState<Season[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()

    async function loadSeasons() {
      setLoading(true)
      setError('')
      setSeasons([])

      try {
        const url = new URL(
          `https://api.themoviedb.org/3/tv/${tmdbId}`,
        )

        url.searchParams.set('api_key', apiKey)
        url.searchParams.set('language', 'en-US')

        const response = await fetch(url, {
          signal: controller.signal,
        })

        if (!response.ok) {
          throw new Error('Could not load seasons.')
        }

        const data: { seasons?: Season[] } =
          await response.json()

        const availableSeasons = (data.seasons ?? [])
          .filter((season) => season.season_number > 0)
          .sort(
            (a, b) => a.season_number - b.season_number,
          )

        if (!controller.signal.aborted) {
          setSeasons(availableSeasons)
        }
      } catch {
        if (!controller.signal.aborted) {
          setError('Could not load seasons from TMDB.')
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false)
        }
      }
    }

    void loadSeasons()

    return () => controller.abort()
  }, [tmdbId, apiKey])

  function handleSeasonChange(value: string) {
    const nextSeason = value === '' ? null : Number(value)

    onSeasonChange(nextSeason)
    onCompletedChange(false)
  }

  const savedSeasonMissing =
    seasonNumber !== null &&
    !seasons.some(
      (season) => season.season_number === seasonNumber,
    )

  return (
    <div className="season-picker">
      <label className="status-select-label">
        Season

        <select
          value={seasonNumber ?? ''}
          onChange={(event) =>
            handleSeasonChange(event.target.value)
          }
          disabled={loading || Boolean(error)}
        >
          <option value="">
            {loading ? 'Loading seasons...' : 'Select a season'}
          </option>

          {savedSeasonMissing && (
            <option value={seasonNumber ?? ''}>
              Season {seasonNumber}
            </option>
          )}

          {seasons.map((season) => (
            <option
              key={season.id}
              value={season.season_number}
            >
              Season {season.season_number}
              {season.episode_count > 0
                ? ` · ${season.episode_count} episodes`
                : ''}
            </option>
          ))}
        </select>
      </label>

      {error && (
        <p className="search-error" role="alert">
          {error}
        </p>
      )}

      {!loading && !error && seasons.length === 0 && (
        <p className="search-message">
          No seasons are currently listed.
        </p>
      )}

      <label className="season-completed-label">
        <input
          type="checkbox"
          checked={
            seasonNumber !== null && seasonCompleted
          }
          disabled={seasonNumber === null}
          onChange={(event) =>
            onCompletedChange(event.target.checked)
          }
        />

        Season completed
      </label>
    </div>
  )
}

export default SeasonPicker