import { useState } from 'react'
import TitleDetails from './TitleDetails'

export type WatchStatus =
  | 'Not started'
  | 'Watching'
  | 'Paused'
  | 'Dropped'
  | 'Completed'

export type WatchItem = {
  id: number
  tmdbId: number
  title: string
  type: 'Movie' | 'TV Show'
  year: number
  status: WatchStatus
  watchedWith: string
  rating: string
  posterPath: string | null
  seasonNumber: number | null
  seasonCompleted: boolean
  releaseDate: string | null
  createdAt: string
}

type WatchlistProps = {
  items: WatchItem[]
  activePage: string
  activeFilter: string
  onFilterChange: (filter: string) => void
  onEdit: (item: WatchItem) => void
  onRemove: (item: WatchItem) => void
}

const movieFilters = ['All']

const tvShowFilters = [
  'All',
  'Watching',
  'Paused',
  'Dropped',
  'Completed',
]

const watchlistTypeFilters = [
  'All',
  'Movies',
  'TV Shows',
]

export default function Watchlist({
  items,
  activePage,
  activeFilter,
  onFilterChange,
  onEdit,
  onRemove,
}: WatchlistProps) {
  const [searchQuery, setSearchQuery] = useState('')

  const [selectedTitle, setSelectedTitle] =
    useState<WatchItem | null>(null)

  const isWatchlist = activePage === 'Watchlist'

  const sectionItems = items.filter((item) => {
    if (isWatchlist) {
      return item.status === 'Not started'
    }

    if (activePage === 'Movies') {
      return (
        item.type === 'Movie' &&
        item.status === 'Completed'
      )
    }

    if (activePage === 'TV Shows') {
      return (
        item.type === 'TV Show' &&
        item.status !== 'Not started'
      )
    }

    return false
  })

  const filteredByTab = sectionItems.filter((item) => {
    if (activeFilter === 'All') {
      return true
    }

    if (isWatchlist) {
      if (activeFilter === 'Movies') {
        return item.type === 'Movie'
      }

      if (activeFilter === 'TV Shows') {
        return item.type === 'TV Show'
      }

      return true
    }

    if (activePage === 'Movies') {
      return true
    }

    return item.status === activeFilter
  })

  const normalizedQuery =
    searchQuery.trim().toLowerCase()

  const visibleItems = normalizedQuery
    ? filteredByTab.filter((item) =>
        item.title.toLowerCase().includes(normalizedQuery),
      )
    : filteredByTab

  const filters = isWatchlist
    ? watchlistTypeFilters
    : activePage === 'Movies'
      ? movieFilters
      : tvShowFilters

  const sectionTitle =
    activePage === 'Movies'
      ? 'Your movies'
      : activePage === 'TV Shows'
        ? 'Your TV shows'
        : 'Your watchlist'

  return (
    <section className="watchlist-section">
      <div className="section-heading">
        <div>
          <p className="eyebrow">
            YOUR COLLECTION
          </p>

          <h2>{sectionTitle}</h2>
        </div>

        <span className="item-count">
          {visibleItems.length}{' '}
          {visibleItems.length === 1
            ? 'title'
            : 'titles'}
        </span>
      </div>

      <label className="library-search">
        <span aria-hidden="true">⌕</span>

        <input
          type="search"
          value={searchQuery}
          onChange={(event) =>
            setSearchQuery(event.target.value)
          }
          placeholder={`Search ${
            isWatchlist
              ? 'your watchlist'
              : activePage.toLowerCase()
          }...`}
          aria-label={`Search ${sectionTitle}`}
        />
      </label>

      <div
        className="filter-row"
        aria-label={
          isWatchlist
            ? 'Filter by type'
            : 'Filter by status'
        }
      >
        {filters.map((filter) => (
          <button
            className={`filter-button ${
              activeFilter === filter
                ? 'selected'
                : ''
            }`}
            key={filter}
            type="button"
            aria-pressed={activeFilter === filter}
            onClick={() => onFilterChange(filter)}
          >
            {filter}
          </button>
        ))}
      </div>

      {visibleItems.length > 0 && (
        <div className="title-grid">
          {visibleItems.map((item) => (
            <article
              className="title-card clickable-title-card"
              key={item.id}
            >
              {item.posterPath ? (
                <img
                  className="poster-image"
                  src={`https://image.tmdb.org/t/p/w342${item.posterPath}`}
                  alt={`${item.title} poster`}
                  loading="lazy"
                />
              ) : (
                <div
                  className={`poster poster-${item.id % 4}`}
                >
                  <span>
                    {item.type === 'Movie'
                      ? 'FILM'
                      : 'SERIES'}
                  </span>

                  <strong>
                    {item.title.charAt(0).toUpperCase()}
                  </strong>
                </div>
              )}

              <div className="title-info">
                <div className="title-meta">
                  <span>{item.type}</span>

                  <span>
                    {item.year || 'Year unknown'}
                  </span>
                </div>

                <h3>
                  <button
                    className="title-details-trigger"
                    type="button"
                    aria-label={`View details for ${item.title}`}
                    onClick={() => setSelectedTitle(item)}
                  >
                    {item.title}
                  </button>
                </h3>

                <span
                  className={`status status-${item.status
                    .toLowerCase()
                    .replace(' ', '-')}`}
                >
                  {item.status}
                </span>

                {item.type === 'TV Show' &&
                  item.seasonNumber != null && (
                    <p className="season-info">
                      Season {item.seasonNumber}

                      {item.seasonCompleted
                        ? ' · Completed'
                        : ''}
                    </p>
                  )}

                <p
                  className="watched-with"
                  title={item.watchedWith}
                >
                  {item.watchedWith
                    ? `Watched with ${item.watchedWith}`
                    : 'No viewing note yet'}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}

      {visibleItems.length === 0 && (
        <div className="empty-state">
          <span aria-hidden="true">✦</span>

          <h3>
            {normalizedQuery
              ? 'No matching titles'
              : 'Nothing here yet'}
          </h3>

          <p>
            {normalizedQuery
              ? 'Try a different title.'
              : isWatchlist
                ? 'Search for a movie or show and add it as Not started.'
                : activePage === 'Movies'
                  ? 'Completed movies will appear here.'
                  : 'Titles with these statuses will appear here.'}
          </p>
        </div>
      )}

      {selectedTitle && (
        <TitleDetails
          key={selectedTitle.id}
          item={selectedTitle}
          onClose={() => setSelectedTitle(null)}
          onEdit={(item) => {
            setSelectedTitle(null)
            onEdit(item)
          }}
          onRemove={(item) => {
            setSelectedTitle(null)
            onRemove(item)
          }}
        />
      )}
    </section>
  )
}