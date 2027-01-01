import { useCallback, useEffect, useState } from 'react'
import Account from '../components/Account'
import Search, { type AddTitleInput } from '../components/Search'
import SeasonPicker from '../components/SeasonPicker'
import ProfileMenu from '../components/ProfileMenu'
import Notifications from '../components/Notifications'
import Watchlist, {
  type WatchItem,
  type WatchStatus,
} from '../components/Watchlist'
import MovieCalendar from '../components/MovieCalendar'
import { supabase } from '../lib/supabase'
import Stats from '../components/Stats'
import ScrollToTop from '../components/ScrollToTop'

type HomeProps = {
  activePage: string
  email: string
  username: string
  avatarUrl: string
  onSignOut: () => void
  onOpenAccount: () => void
}

type DatabaseWatchlistItem = {
  id: number
  tmdb_id: number
  media_type: 'movie' | 'tv'
  title: string
  poster_path: string | null
  release_date: string | null
  overview: string | null
  status: WatchStatus
  watched_with: string | null
  season_number: number | null
  season_completed: boolean
  created_at: string
}

type BannerContent = {
  eyebrow: string
  title: string
  copy: string
}

const bannerContent: Record<string, BannerContent> = {
  Home: {
    eyebrow: 'SCENE IT',
    title: 'Pick up where you left off.',
    copy: 'Your movies and shows marked as Watching, all in one place.',
  },
  Watchlist: {
    eyebrow: 'YOUR NEXT WATCH',
    title: 'Keep your watchlist close.',
    copy: 'Find the movies and shows you have saved for later.',
  },
  Movies: {
    eyebrow: 'MOVIE COLLECTION',
    title: 'Your movie nights, organised.',
    copy: 'Browse the films you have watched and added to your collection.',
  },
  'TV Shows': {
    eyebrow: 'SERIES COLLECTION',
    title: 'Keep every series on track.',
    copy: 'See what you are watching, paused, or have finished.',
  },
  Calendar: {
    eyebrow: 'UPCOMING MOVIE RELEASES',
    title: 'See what is coming to the screen.',
    copy: 'Browse movies with release dates in the next 12 months.',
  },
  Search: {
    eyebrow: 'FIND YOUR NEXT WATCH',
    title: 'Something good is out there.',
    copy: 'Search movies and shows, then add them to your collection.',
  },
  Account: {
    eyebrow: 'YOUR PROFILE',
    title: 'Make Scene It yours.',
    copy: 'Manage your profile and sign-in details.',
  },
}

export default function Home({
  activePage,
  email,
  username,
  avatarUrl,
  onSignOut,
  onOpenAccount,
}: HomeProps) {
  const [items, setItems] = useState<WatchItem[]>([])
  const [activeFilter, setActiveFilter] = useState('All')
  const [error, setError] = useState('')

  const [editingItem, setEditingItem] = useState<WatchItem | null>(null)
  const [editStatus, setEditStatus] =
    useState<WatchStatus>('Not started')
  const [editWatchedWith, setEditWatchedWith] = useState('')
  const [editSeasonNumber, setEditSeasonNumber] =
    useState<number | null>(null)
  const [editSeasonCompleted, setEditSeasonCompleted] = useState(false)
  const [isSavingEdit, setIsSavingEdit] = useState(false)
  const [editError, setEditError] = useState('')

  const loadItems = useCallback(async () => {
    const { data, error: loadError } = await supabase
      .from('watchlist')
      .select('*')
      .order('created_at', { ascending: false })

    if (loadError) {
      setError(loadError.message)
      return
    }

    const databaseItems = (data ?? []) as DatabaseWatchlistItem[]

    setItems(
      databaseItems.map((item) => ({
        id: item.id,
        tmdbId: item.tmdb_id,
        title: item.title,
        type: item.media_type === 'movie' ? 'Movie' : 'TV Show',
        year: item.release_date
          ? Number(item.release_date.slice(0, 4))
          : 0,
        status: item.status,
        watchedWith: item.watched_with ?? '',
        rating: '',
        posterPath: item.poster_path,
        seasonNumber: item.season_number ?? null,
        seasonCompleted: item.season_completed ?? false,
        releaseDate: item.release_date,
        createdAt: item.created_at,
      })),
    )

    setError('')
  }, [])

  useEffect(() => {
    void loadItems()
  }, [loadItems])

  useEffect(() => {
    setActiveFilter('All')
  }, [activePage])

  async function addTitle(item: AddTitleInput) {
    const { data: userData, error: userError } =
      await supabase.auth.getUser()

    if (userError || !userData.user) {
      throw new Error('Please sign in again to add titles.')
    }

    const trackSeason =
      item.media_type === 'tv' && item.status !== 'Not started'

    const { error: insertError } = await supabase
      .from('watchlist')
      .insert({
        user_id: userData.user.id,
        tmdb_id: item.id,
        media_type: item.media_type,
        title: item.title,
        poster_path: item.poster_path,
        release_date: item.release_date || null,
        overview: item.overview,
        status: item.status,
        watched_with: item.watched_with,
        season_number: trackSeason ? item.season_number : null,
        season_completed:
          trackSeason && item.season_number !== null
            ? item.season_completed
            : false,
      })

    if (insertError) {
      throw new Error(
        insertError.code === '23505'
          ? 'This title is already in your watchlist.'
          : insertError.message,
      )
    }

    await loadItems()
  }

  function openEditDialog(item: WatchItem) {
    setEditingItem(item)
    setEditStatus(item.status)
    setEditWatchedWith(item.watchedWith)
    setEditSeasonNumber(item.seasonNumber ?? null)
    setEditSeasonCompleted(item.seasonCompleted ?? false)
    setEditError('')
    setError('')
  }

  function changeEditStatus(status: WatchStatus) {
    setEditStatus(status)

    if (status === 'Not started') {
      setEditSeasonNumber(null)
      setEditSeasonCompleted(false)
    }
  }

  async function saveEdit() {
    if (!editingItem || isSavingEdit) return

    setIsSavingEdit(true)
    setEditError('')

    const trackSeason =
      editingItem.type === 'TV Show' && editStatus !== 'Not started'

    try {
      const { error: updateError } = await supabase
        .from('watchlist')
        .update({
          status: editStatus,
          watched_with: editWatchedWith.trim(),
          season_number: trackSeason ? editSeasonNumber : null,
          season_completed:
            trackSeason && editSeasonNumber !== null
              ? editSeasonCompleted
              : false,
        })
        .eq('id', editingItem.id)

      if (updateError) {
        setEditError(updateError.message)
        return
      }

      setEditingItem(null)
      await loadItems()
    } catch {
      setEditError('Could not save changes. Please try again.')
    } finally {
      setIsSavingEdit(false)
    }
  }

  async function removeTitle(item: WatchItem) {
    const confirmed = window.confirm(
      `Remove "${item.title}" from your watchlist?`,
    )

    if (!confirmed) return

    const { error: deleteError } = await supabase
      .from('watchlist')
      .delete()
      .eq('id', item.id)

    if (deleteError) {
      setError(deleteError.message)
      return
    }

    await loadItems()
  }

  const pageTitle =
    activePage === 'Home'
      ? 'Your Home'
      : activePage === 'Watchlist'
        ? 'Your Watchlist'
        : activePage === 'Movies'
          ? 'Your Movies'
          : activePage === 'TV Shows'
            ? 'Your TV Shows'
            : activePage === 'Calendar'
              ? 'Movie Calendar'
              : activePage === 'Search'
                ? 'Search Movies & Shows'
                : activePage === 'Account'
                  ? 'Account'
                  : 'Scene It'

  const currentBanner = bannerContent[activePage] ?? bannerContent.Home
  const bannerClass = `welcome-banner welcome-banner-${activePage
    .toLowerCase()
    .replace(/\s+/g, '-')}`

  return (
    <main className="main-content">
      <header className="topbar">
        <div>
          <p className="eyebrow">YOUR PERSONAL SCREEN LIBRARY</p>
          <h1>{pageTitle}</h1>
        </div>

        <div className="topbar-actions">
          <Notifications items={items} email={email} />

          <ProfileMenu
            username={username}
            email={email}
            avatarUrl={avatarUrl}
            onAccount={onOpenAccount}
            onSignOut={onSignOut}
          />
        </div>
      </header>

      <section className={bannerClass}>
        <div>
          <p className="eyebrow">{currentBanner.eyebrow}</p>
          <h2>{currentBanner.title}</h2>
          <p className="banner-copy">{currentBanner.copy}</p>
        </div>
      </section>

      {error && (
        <p className="search-error" role="alert">
          {error}
        </p>
      )}

      {activePage === 'Home' && <Stats items={items} />}

      {activePage === 'Account' ? (
        <Account
          email={email}
          username={username}
          onSignOut={onSignOut}
        />
      ) : activePage === 'Search' ? (
        <Search
          onAddTitle={addTitle}
          existingItems={items}
          onEdit={openEditDialog}
          onRemove={removeTitle}
        />
      ) : activePage === 'Calendar' ? (
        <MovieCalendar
          onAddTitle={addTitle}
          existingItems={items}
        />
      ) : (
        <Watchlist
          key={activePage}
          items={items}
          activePage={activePage}
          activeFilter={activeFilter}
          onFilterChange={setActiveFilter}
          onEdit={openEditDialog}
          onRemove={removeTitle}
        />
      )}

      {editingItem && (
        <div
          className="dialog-backdrop"
          onMouseDown={(event) => {
            if (
              event.target === event.currentTarget &&
              !isSavingEdit
            ) {
              setEditingItem(null)
            }
          }}
        >
          <section
            className="add-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-dialog-title"
          >
            <p className="eyebrow">UPDATE YOUR COLLECTION</p>
            <h2 id="edit-dialog-title">{editingItem.title}</h2>

            <label className="status-select-label">
              Section
              <select
                value={editStatus}
                disabled={isSavingEdit}
                onChange={(event) =>
                  changeEditStatus(event.target.value as WatchStatus)
                }
              >
                <option>Not started</option>
                <option>Watching</option>
                <option>Paused</option>
                <option>Dropped</option>
                <option>Completed</option>
              </select>
            </label>

            {editingItem.type === 'TV Show' &&
              editStatus !== 'Not started' && (
                <SeasonPicker
                  tmdbId={editingItem.tmdbId}
                  apiKey={import.meta.env.VITE_TMDB_API_KEY}
                  seasonNumber={editSeasonNumber}
                  seasonCompleted={editSeasonCompleted}
                  onSeasonChange={setEditSeasonNumber}
                  onCompletedChange={setEditSeasonCompleted}
                />
              )}

            <label className="status-select-label edit-note-label">
              Who did you watch it with?
              <input
                className="dialog-text-input"
                type="text"
                value={editWatchedWith}
                onChange={(event) =>
                  setEditWatchedWith(event.target.value)
                }
                placeholder="Add names (optional)"
              />
            </label>

            {editError && (
              <p className="search-error" role="alert">
                {editError}
              </p>
            )}

            <div className="dialog-actions">
              <button
                className="dialog-cancel"
                type="button"
                disabled={isSavingEdit}
                onClick={() => setEditingItem(null)}
              >
                Cancel
              </button>

              <button
                className="add-title-button"
                type="button"
                disabled={isSavingEdit}
                onClick={() => void saveEdit()}
              >
                {isSavingEdit ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </section>
        </div>
      )}

      <ScrollToTop />
    </main>
  )
}