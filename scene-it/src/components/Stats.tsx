import { useEffect, useState } from 'react'
import type { WatchItem } from './Watchlist'

type HomeStatsProps = {
  items: WatchItem[]
}

type RuntimeResponse = {
  runtime?: number | null
  episode_run_time?: number[]
  number_of_episodes?: number
}

type Stats = {
  moviesWatched: number
  showsWatched: number
  movieMinutes: number
  tvMinutes: number
  isLoading: boolean
}

const TMDB_API_KEY = import.meta.env.VITE_TMDB_API_KEY

function formatHours(minutes: number) {
  return `${(minutes / 60).toFixed(1)} hrs`
}

export default function HomeStats({ items }: HomeStatsProps) {
  const completedMovies = items.filter(
    (item) => item.type === 'Movie' && item.status === 'Completed',
  )
  const completedShows = items.filter(
    (item) => item.type === 'TV Show' && item.status === 'Completed',
  )

  const [stats, setStats] = useState<Stats>({
    moviesWatched: 0,
    showsWatched: 0,
    movieMinutes: 0,
    tvMinutes: 0,
    isLoading: true,
  })

  useEffect(() => {
    let isActive = true

    setStats({
      moviesWatched: completedMovies.length,
      showsWatched: completedShows.length,
      movieMinutes: 0,
      tvMinutes: 0,
      isLoading: Boolean(TMDB_API_KEY),
    })

    if (!TMDB_API_KEY) {
      return () => {
        isActive = false
      }
    }

    const completedItems = [...completedMovies, ...completedShows]

    if (completedItems.length === 0) {
      setStats({
        moviesWatched: 0,
        showsWatched: 0,
        movieMinutes: 0,
        tvMinutes: 0,
        isLoading: false,
      })

      return () => {
        isActive = false
      }
    }

    async function loadRuntimes() {
      const runtimes = new Array<number>(completedItems.length).fill(0)
      let nextIndex = 0

      async function worker() {
        while (nextIndex < completedItems.length) {
          const index = nextIndex
          nextIndex += 1

          const item = completedItems[index]
          const mediaType = item.type === 'Movie' ? 'movie' : 'tv'

          try {
            const params = new URLSearchParams({
              api_key: TMDB_API_KEY,
            })
            const response = await fetch(
              `https://api.themoviedb.org/3/${mediaType}/${item.tmdbId}?${params}`,
            )

            if (!response.ok) continue

            const data: RuntimeResponse = await response.json()

            if (item.type === 'Movie') {
              runtimes[index] = data.runtime ?? 0
            } else {
              const averageEpisodeMinutes =
                data.episode_run_time?.[0] ?? 0
              const episodeCount = data.number_of_episodes ?? 0

              runtimes[index] =
                averageEpisodeMinutes * episodeCount
            }
          } catch {
            // Keep this title's runtime at zero if TMDB is unavailable.
          }
        }
      }

      const workerCount = Math.min(4, completedItems.length)
      await Promise.all(
        Array.from({ length: workerCount }, () => worker()),
      )

      if (!isActive) return

      const movieMinutes = runtimes
        .slice(0, completedMovies.length)
        .reduce((total, runtime) => total + runtime, 0)

      const tvMinutes = runtimes
        .slice(completedMovies.length)
        .reduce((total, runtime) => total + runtime, 0)

      setStats({
        moviesWatched: completedMovies.length,
        showsWatched: completedShows.length,
        movieMinutes,
        tvMinutes,
        isLoading: false,
      })
    }

    void loadRuntimes()

    return () => {
      isActive = false
    }
  }, [items])

  const totalMinutes = stats.movieMinutes + stats.tvMinutes

  return (
    <section className="stats" aria-label="Your viewing stats">
      <article className="stats-card">
        <span className="stats-label">Movies watched</span>
        <strong>{stats.moviesWatched}</strong>
      </article>

      <article className="stats-card">
        <span className="stats-label">TV shows watched</span>
        <strong>{stats.showsWatched}</strong>
      </article>

      <article className="stats-card">
        <span className="stats-label">Movie watch time</span>
        <strong>
          {stats.isLoading ? '…' : formatHours(stats.movieMinutes)}
        </strong>
      </article>

      <article className="stats-card">
        <span className="stats-label">TV watch time</span>
        <strong>
          {stats.isLoading ? '…' : formatHours(stats.tvMinutes)}
        </strong>
      </article>

      <article className="stats-card stats-total">
        <span className="stats-label">Total watch time</span>
        <strong>
          {stats.isLoading ? '…' : formatHours(totalMinutes)}
        </strong>
      </article>
    </section>
  )
}