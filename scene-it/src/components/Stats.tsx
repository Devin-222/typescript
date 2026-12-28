import { useEffect, useState } from 'react'
import type { WatchItem } from './Watchlist'

type StatsProps = {
  items: WatchItem[]
}

type RuntimeResponse = {
  runtime?: number | null
  episode_run_time?: number[]
  number_of_episodes?: number
}

type RuntimeCacheEntry = {
  minutes: number
  savedAt: number
}

type RuntimeStats = {
  moviesWatched: number
  showsWatched: number
  movieMinutes: number
  tvMinutes: number
  isLoading: boolean
}

const TMDB_API_KEY = import.meta.env.VITE_TMDB_API_KEY
const RUNTIME_CACHE_DURATION = 7 * 24 * 60 * 60 * 1000
const RUNTIME_CACHE_PREFIX = 'scene-it-runtime'

function formatHours(minutes: number) {
  return `${(minutes / 60).toFixed(1)} hrs`
}

function getRuntimeCacheKey(item: WatchItem) {
  const mediaType = item.type === 'Movie' ? 'movie' : 'tv'
  return `${RUNTIME_CACHE_PREFIX}:${mediaType}:${item.tmdbId}`
}

function readCachedRuntime(item: WatchItem): number | null {
  try {
    const cached = localStorage.getItem(getRuntimeCacheKey(item))
    if (!cached) return null

    const entry = JSON.parse(cached) as RuntimeCacheEntry
    const isFresh =
      Date.now() - entry.savedAt < RUNTIME_CACHE_DURATION

    if (!isFresh || typeof entry.minutes !== 'number') {
      localStorage.removeItem(getRuntimeCacheKey(item))
      return null
    }

    return entry.minutes
  } catch {
    return null
  }
}

function saveCachedRuntime(item: WatchItem, minutes: number) {
  try {
    const entry: RuntimeCacheEntry = {
      minutes,
      savedAt: Date.now(),
    }

    localStorage.setItem(
      getRuntimeCacheKey(item),
      JSON.stringify(entry),
    )
  } catch {
    // Stats still work when browser storage is unavailable.
  }
}

export default function Stats({ items }: StatsProps) {
  const completedMovies = items.filter(
    (item) => item.type === 'Movie' && item.status === 'Completed',
  )
  const completedShows = items.filter(
    (item) => item.type === 'TV Show' && item.status === 'Completed',
  )

  const [stats, setStats] = useState<RuntimeStats>({
    moviesWatched: 0,
    showsWatched: 0,
    movieMinutes: 0,
    tvMinutes: 0,
    isLoading: true,
  })

  useEffect(() => {
    let isActive = true
    const controller = new AbortController()
    const completedItems = [...completedMovies, ...completedShows]

    const cachedRuntimes = completedItems.map(readCachedRuntime)
    const cachedMovieMinutes = cachedRuntimes
      .slice(0, completedMovies.length)
      .reduce<number>(
        (total: number, runtime: number | null) =>
          total + (runtime ?? 0),
        0,
      )

    const cachedTvMinutes = cachedRuntimes
      .slice(completedMovies.length)
      .reduce<number>(
        (total: number, runtime: number | null) =>
          total + (runtime ?? 0),
        0,
      )

    const hasUncachedItems = cachedRuntimes.some(
      (runtime) => runtime === null,
    )

    setStats({
      moviesWatched: completedMovies.length,
      showsWatched: completedShows.length,
      movieMinutes: cachedMovieMinutes,
      tvMinutes: cachedTvMinutes,
      isLoading: Boolean(TMDB_API_KEY && hasUncachedItems),
    })

    if (!TMDB_API_KEY || !hasUncachedItems) {
      return () => {
        isActive = false
        controller.abort()
      }
    }

    async function loadRuntimes() {
      const runtimes = [...cachedRuntimes]
      let nextIndex = 0

      async function worker() {
        while (nextIndex < completedItems.length) {
          const index = nextIndex
          nextIndex += 1

          if (runtimes[index] !== null) continue

          const item = completedItems[index]
          const mediaType = item.type === 'Movie' ? 'movie' : 'tv'

          try {
            const params = new URLSearchParams({
              api_key: TMDB_API_KEY,
            })

            const response = await fetch(
              `https://api.themoviedb.org/3/${mediaType}/${item.tmdbId}?${params}`,
              { signal: controller.signal },
            )

            if (!response.ok) continue

            const data: RuntimeResponse = await response.json()
            let runtimeMinutes = 0

            if (item.type === 'Movie') {
              runtimeMinutes = data.runtime ?? 0
            } else {
              const averageEpisodeMinutes =
                data.episode_run_time?.[0] ?? 0
              const episodeCount = data.number_of_episodes ?? 0

              runtimeMinutes =
                averageEpisodeMinutes * episodeCount
            }

            runtimes[index] = runtimeMinutes

            if (runtimeMinutes > 0) {
              saveCachedRuntime(item, runtimeMinutes)
            }
          } catch {
            // Keep the runtime unavailable if TMDB cannot be reached.
          }
        }
      }

      const workerCount = Math.min(6, completedItems.length)

      await Promise.all(
        Array.from({ length: workerCount }, () => worker()),
      )

      if (!isActive) return

      const movieMinutes = runtimes
        .slice(0, completedMovies.length)
        .reduce<number>(
          (total: number, runtime: number | null) =>
            total + (runtime ?? 0),
          0,
        )

      const tvMinutes = runtimes
        .slice(completedMovies.length)
        .reduce<number>(
          (total: number, runtime: number | null) =>
            total + (runtime ?? 0),
          0,
        )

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
      controller.abort()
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