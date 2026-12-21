import { useEffect, useRef, useState } from 'react'
import type { WatchItem } from './Watchlist'

type NotificationsProps = {
  items: WatchItem[]
  email: string
}

type ReleaseNotification = {
  id: string
  title: string
  message: string
  date: string
  read: boolean
  type: 'movie' | 'season'
}

type Season = {
  season_number: number
  air_date: string | null
}

type SeasonCache = {
  checkedAt: number
  seasons: Season[]
}

type NotificationStore = {
  notifications: ReleaseNotification[]
  dismissedIds: string[]
  baselines: Record<string, number>
  seasonCache: Record<string, SeasonCache>
}

const TMDB_API_KEY = import.meta.env.VITE_TMDB_API_KEY

const CHECK_INTERVAL = 60 * 60 * 1000
const CACHE_DURATION = 6 * 60 * 60 * 1000

// Browser storage

function emptyStore(): NotificationStore {
  return {
    notifications: [],
    dismissedIds: [],
    baselines: {},
    seasonCache: {},
  }
}

function readStore(key: string): NotificationStore {
  try {
    const raw = localStorage.getItem(key)

    if (!raw) return emptyStore()

    const data = JSON.parse(raw) as Partial<NotificationStore>

    return {
      notifications: Array.isArray(data.notifications)
        ? data.notifications
        : [],

      dismissedIds: Array.isArray(data.dismissedIds)
        ? data.dismissedIds
        : [],

      baselines: data.baselines ?? {},
      seasonCache: data.seasonCache ?? {},
    }
  } catch {
    return emptyStore()
  }
}

function writeStore(
  key: string,
  store: NotificationStore,
) {
  try {
    localStorage.setItem(key, JSON.stringify(store))
  } catch {
    // Storage may be unavailable in some browsers.
  }
}

// Date helpers

function todayDate(): string {
  const now = new Date()

  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')

  return `${year}-${month}-${day}`
}

function formatDate(date: string): string {
  const parsed = new Date(`${date}T12:00:00`)

  if (Number.isNaN(parsed.getTime())) {
    return date
  }

  return parsed.toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

// Fetch TV seasons from TMDB

async function fetchSeasons(
  tmdbId: number,
  signal: AbortSignal,
): Promise<Season[]> {
  if (!TMDB_API_KEY) {
    throw new Error('TMDB API key is missing.')
  }

  const params = new URLSearchParams({
    api_key: TMDB_API_KEY,
    language: 'en-US',
  })

  const response = await fetch(
    `https://api.themoviedb.org/3/tv/${tmdbId}?${params}`,
    { signal },
  )

  if (!response.ok) {
    throw new Error('Could not check seasons.')
  }

  const data: { seasons?: Season[] } =
    await response.json()

  return data.seasons ?? []
}

// Find newly released movies and seasons

async function findReleases(
  items: WatchItem[],
  saved: NotificationStore,
  signal: AbortSignal,
): Promise<NotificationStore> {
  const result: NotificationStore = {
    notifications: [...saved.notifications],
    dismissedIds: [...saved.dismissedIds],
    baselines: { ...saved.baselines },
    seasonCache: { ...saved.seasonCache },
  }

  const today = todayDate()

  // Include dismissed IDs to prevent cleared alerts
  // from being generated again.

  const knownIds = new Set([
    ...result.notifications.map(
      (notification) => notification.id,
    ),
    ...result.dismissedIds,
  ])

  function addNotification(
    notification: ReleaseNotification,
  ) {
    if (knownIds.has(notification.id)) {
      return
    }

    knownIds.add(notification.id)
    result.notifications.push(notification)
  }

  // Movie release notifications

  for (const item of items) {
    if (
      item.type !== 'Movie' ||
      item.status !== 'Not started' ||
      !item.releaseDate ||
      !item.createdAt
    ) {
      continue
    }

    const releaseDate = item.releaseDate.slice(0, 10)
    const addedDate = item.createdAt.slice(0, 10)

    const wasUpcoming = releaseDate > addedDate
    const hasReleased = releaseDate <= today

    if (wasUpcoming && hasReleased) {
      addNotification({
        id: `movie-${item.tmdbId}-${releaseDate}`,
        title: 'Movie released',
        message: `${item.title} is now released.`,
        date: releaseDate,
        read: false,
        type: 'movie',
      })
    }
  }

  // Completed TV shows

  const completedShows = items.filter(
    (item) =>
      item.type === 'TV Show' &&
      item.status === 'Completed',
  )

  async function checkShow(item: WatchItem) {
    if (signal.aborted) {
      return
    }

    const showKey = String(item.tmdbId)

    let cache = result.seasonCache[showKey]

    const cacheExpired =
      !cache ||
      Date.now() - cache.checkedAt > CACHE_DURATION

    if (cacheExpired) {
      try {
        const seasons = await fetchSeasons(
          item.tmdbId,
          signal,
        )

        if (signal.aborted) {
          return
        }

        cache = {
          checkedAt: Date.now(),
          seasons,
        }

        result.seasonCache[showKey] = cache
      } catch {
        // Retry this show during the next check.
        return
      }
    }

    if (!cache) {
      return
    }

    // Ignore specials and seasons that have not aired.

    const airedSeasons = cache.seasons.filter(
      (season) =>
        season.season_number > 0 &&
        season.air_date !== null &&
        season.air_date <= today,
    )

    if (airedSeasons.length === 0) {
      return
    }

    const latestAired = Math.max(
      ...airedSeasons.map(
        (season) => season.season_number,
      ),
    )

    // Establish the starting season.

    if (result.baselines[showKey] == null) {
      result.baselines[showKey] =
        item.seasonNumber ?? latestAired
    }

    const baseline = Math.max(
      result.baselines[showKey],
      item.seasonNumber ?? 0,
    )

    // Notify the user about newer seasons.

    for (const season of airedSeasons) {
      if (
        season.season_number > baseline &&
        season.air_date
      ) {
        addNotification({
          id: `tv-${item.tmdbId}-season-${season.season_number}`,
          title: 'New season available',
          message:
            `${item.title} Season ${season.season_number} ` +
            'has started airing.',
          date: season.air_date,
          read: false,
          type: 'season',
        })
      }
    }
  }

  // Limit simultaneous TMDB requests.

  const batchSize = 4

  for (
    let index = 0;
    index < completedShows.length;
    index += batchSize
  ) {
    if (signal.aborted) {
      break
    }

    const batch = completedShows.slice(
      index,
      index + batchSize,
    )

    await Promise.all(batch.map(checkShow))
  }

  result.notifications.sort(
    (a, b) => b.date.localeCompare(a.date),
  )

  return result
}

// Notification component

export default function Notifications({
  items,
  email,
}: NotificationsProps) {
  const [isOpen, setIsOpen] = useState(false)

  const [notifications, setNotifications] =
    useState<ReleaseNotification[]>([])

  const containerRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  const storageKey =
    `scene-it-notifications:${email}`

  // Check releases on opening the app.

  useEffect(() => {
    if (!email) {
      setNotifications([])
      return
    }

    let controller: AbortController | null = null
    let checking = false

    setNotifications(
      readStore(storageKey).notifications,
    )

    async function checkReleases() {
      if (checking) {
        return
      }

      checking = true

      const currentController = new AbortController()
      controller = currentController

      try {
        const saved = readStore(storageKey)

        const updated = await findReleases(
          items,
          saved,
          currentController.signal,
        )

        if (currentController.signal.aborted) {
          return
        }

        // Preserve notifications cleared or marked read
        // while the release check was running.

        const latest = readStore(storageKey)

        const readIds = new Set(
          latest.notifications
            .filter(
              (notification) => notification.read,
            )
            .map(
              (notification) => notification.id,
            ),
        )

        updated.dismissedIds = [
          ...new Set([
            ...updated.dismissedIds,
            ...latest.dismissedIds,
          ]),
        ]

        const dismissedIds = new Set(
          updated.dismissedIds,
        )

        updated.notifications = updated.notifications
          .filter(
            (notification) =>
              !dismissedIds.has(notification.id),
          )
          .map((notification) => ({
            ...notification,
            read:
              notification.read ||
              readIds.has(notification.id),
          }))

        writeStore(storageKey, updated)

        setNotifications(updated.notifications)
      } catch {
        // Keep existing notifications if a check fails.
      } finally {
        checking = false
      }
    }

    void checkReleases()

    // Check periodically while Scene It is open.

    const interval = window.setInterval(
      () => void checkReleases(),
      CHECK_INTERVAL,
    )

    function handleVisibility() {
      if (document.visibilityState === 'visible') {
        void checkReleases()
      }
    }

    document.addEventListener(
      'visibilitychange',
      handleVisibility,
    )

    return () => {
      controller?.abort()

      window.clearInterval(interval)

      document.removeEventListener(
        'visibilitychange',
        handleVisibility,
      )
    }
  }, [items, email, storageKey])

  // Close dropdown when clicking outside or pressing Escape.

  useEffect(() => {
    if (!isOpen) {
      return
    }

    function handlePointerDown(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(event.target)
      ) {
        setIsOpen(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false)
        buttonRef.current?.focus()
      }
    }

    document.addEventListener(
      'pointerdown',
      handlePointerDown,
    )

    document.addEventListener(
      'keydown',
      handleKeyDown,
    )

    return () => {
      document.removeEventListener(
        'pointerdown',
        handlePointerDown,
      )

      document.removeEventListener(
        'keydown',
        handleKeyDown,
      )
    }
  }, [isOpen])

  // Unread count

  const unreadCount = notifications.filter(
    (notification) => !notification.read,
  ).length

  // Mark every notification as read

  function markAllRead() {
    const saved = readStore(storageKey)

    const updated: NotificationStore = {
      ...saved,

      notifications: notifications.map(
        (notification) => ({
          ...notification,
          read: true,
        }),
      ),
    }

    writeStore(storageKey, updated)

    setNotifications(updated.notifications)
  }

  // Mark an individual notification as read

  function markRead(id: string) {
    const saved = readStore(storageKey)

    const updated: NotificationStore = {
      ...saved,

      notifications: notifications.map(
        (notification) =>
          notification.id === id
            ? { ...notification, read: true }
            : notification,
      ),
    }

    writeStore(storageKey, updated)

    setNotifications(updated.notifications)
  }

  // Clear notifications permanently from the dropdown.

  function clearAllNotifications() {
    const saved = readStore(storageKey)

    const updated: NotificationStore = {
      ...saved,

      dismissedIds: [
        ...new Set([
          ...saved.dismissedIds,

          ...saved.notifications.map(
            (notification) => notification.id,
          ),

          ...notifications.map(
            (notification) => notification.id,
          ),
        ]),
      ],

      notifications: [],
    }

    writeStore(storageKey, updated)

    setNotifications([])
  }

  return (
    <div
      className="notifications-menu"
      ref={containerRef}
    >
      {/* Notification bell */}

      <button
        ref={buttonRef}
        className={`notification-bell ${
          isOpen ? 'notification-bell-open' : ''
        }`}
        type="button"
        aria-label={`Notifications, ${unreadCount} unread`}
        aria-expanded={isOpen}
        aria-controls={
          isOpen ? 'notifications-panel' : undefined
        }
        onClick={() => setIsOpen((open) => !open)}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />

          <path d="M10 21h4" />
        </svg>

        {unreadCount > 0 && (
          <span
            className="notification-badge"
            aria-hidden="true"
          >
            {unreadCount > 99
              ? '99+'
              : unreadCount}
          </span>
        )}
      </button>

      {/* Notification dropdown */}

      {isOpen && (
        <section
          id="notifications-panel"
          className="notifications-panel"
          aria-label="Notifications"
        >
          {/* Heading and actions */}

          <div className="notifications-heading">
            <h2>Notifications</h2>

            {notifications.length > 0 && (
              <div className="notifications-heading-actions">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    className="notifications-read-all"
                    onClick={markAllRead}
                  >
                    Mark all read
                  </button>
                )}

                <button
                  type="button"
                  className="notifications-clear"
                  onClick={clearAllNotifications}
                >
                  Clear all
                </button>
              </div>
            )}
          </div>

          {/* Empty state */}

          {notifications.length === 0 ? (
            <div className="notifications-empty">
              <span aria-hidden="true">
                ✦
              </span>

              <strong>
                You're all caught up
              </strong>

              <p>
                Movie releases and new seasons
                will appear here.
              </p>
            </div>
          ) : (
            /* Notification list */

            <div className="notifications-list">
              {notifications.map((notification) => (
                <button
                  key={notification.id}
                  type="button"
                  className={`notification-item ${
                    !notification.read
                      ? 'notification-unread'
                      : ''
                  }`}
                  onClick={() =>
                    markRead(notification.id)
                  }
                >
                  <span
                    className="notification-icon"
                    aria-hidden="true"
                  >
                    {notification.type === 'movie'
                      ? '▶'
                      : '▣'}
                  </span>

                  <span className="notification-copy">
                    <strong>
                      {notification.title}
                    </strong>

                    <span>
                      {notification.message}
                    </span>

                    <small>
                      {formatDate(notification.date)}
                    </small>
                  </span>

                  {!notification.read && (
                    <span
                      className="notification-unread-dot"
                      aria-hidden="true"
                    />
                  )}
                </button>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  )
}