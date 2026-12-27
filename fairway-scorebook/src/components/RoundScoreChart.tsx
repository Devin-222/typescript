import { useState } from 'react'
import type { Course, Round } from '../types'

type RoundScoreChartProps = {
  rounds: Round[]
  courses: Course[]
  loading: boolean
}

const chartWidth = 760
const chartHeight = 280
const leftPadding = 58
const rightPadding = 18
const topPadding = 22
const bottomPadding = 54

function formatDate(date: string) {
  const [year, month, day] = date.split('-')
  return `${day}-${month}-${year}`
}

export default function RoundScoreChart({
  rounds,
  courses,
  loading,
}: RoundScoreChartProps) {
  const [activePointId, setActivePointId] = useState<string | null>(null)
  const [pinnedPointId, setPinnedPointId] = useState<string | null>(null)

  const data = [...rounds]
    .sort(
      (a, b) =>
        a.played_on.localeCompare(b.played_on) || a.id.localeCompare(b.id),
    )
    .map((round) => {
      const course = courses.find((item) => item.id === round.course_id)

      return {
        id: round.id,
        date: round.played_on,
        total: round.scores.reduce((sum, score) => sum + score, 0),
        parTotal: course?.pars?.length
          ? course.pars.reduce((sum, par) => sum + par, 0)
          : undefined,
      }
    })

  if (loading || data.length === 0) {
    return (
      <section className="panel score-chart-panel">
        <h2>Score trend</h2>
        <p className="score-chart-description">
          Your strokes and the course par for each round.
        </p>
        <p className="score-chart-empty">
          {loading
            ? 'Loading round scores…'
            : 'Your score trend will appear here after you record a round.'}
        </p>
      </section>
    )
  }

  const plotWidth = chartWidth - leftPadding - rightPadding
  const plotHeight = chartHeight - topPadding - bottomPadding

  const values = [
    ...data.map((item) => item.total),
    ...data.flatMap((item) =>
      item.parTotal === undefined ? [] : [item.parTotal],
    ),
  ]

  const rawMin = Math.min(...values)
  const rawMax = Math.max(...values)
  const step = Math.max(1, Math.ceil((rawMax - rawMin || 1) / 4))
  const minScore = Math.floor(rawMin / step) * step
  const maxScore = Math.max(minScore + step, Math.ceil(rawMax / step) * step)

  const yTicks: number[] = []
  for (let value = minScore; value <= maxScore; value += step) {
    yTicks.push(value)
  }

  const points = data.map((item, index) => {
    const x =
      data.length === 1
        ? leftPadding + plotWidth / 2
        : leftPadding + (index / (data.length - 1)) * plotWidth

    const y =
      topPadding + ((maxScore - item.total) / (maxScore - minScore)) * plotHeight

    const parY =
      item.parTotal === undefined
        ? undefined
        : topPadding +
          ((maxScore - item.parTotal) / (maxScore - minScore)) * plotHeight

    return { ...item, x, y, parY }
  })

  const scoreLine = points
    .map((point) => `${point.x},${point.y}`)
    .join(' ')

  let previousPointHasPar = false

  const parLine = points
    .map((point) => {
      if (point.parY === undefined) {
        previousPointHasPar = false
        return ''
      }

      const command = previousPointHasPar ? 'L' : 'M'
      previousPointHasPar = true

      return `${command} ${point.x} ${point.parY}`
    })
    .filter(Boolean)
    .join(' ')

  const labelIndexes =
    data.length <= 6
      ? data.map((_, index) => index)
      : Array.from({ length: 6 }, (_, index) =>
          Math.round((index * (data.length - 1)) / 5),
        )

  const hasParData = points.some((point) => point.parY !== undefined)
  const activePoint = points.find((point) => point.id === activePointId)

  function togglePinnedPoint(id: string) {
    const nextPinnedId = pinnedPointId === id ? null : id
    setPinnedPointId(nextPinnedId)
    setActivePointId(nextPinnedId)
  }

  return (
    <section className="panel score-chart-panel">
      <div className="score-chart-heading">
        <div>
          <h2>Score trend</h2>
          <p className="score-chart-description">
            Your strokes compared with the course par for each round.
          </p>
        </div>

        <span className="score-chart-count">
          {data.length} {data.length === 1 ? 'round' : 'rounds'}
        </span>
      </div>

      <div className="score-chart-legend" aria-label="Graph legend">
        <span className="score-chart-legend-item">
          <span className="score-chart-legend-line score-chart-legend-score" />
          Strokes
        </span>

        {hasParData && (
          <span className="score-chart-legend-item">
            <span className="score-chart-legend-line score-chart-legend-par" />
            Course par
          </span>
        )}
      </div>

      <div className="score-chart-wrap">
        <svg
          className="score-chart-svg"
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          role="img"
          aria-label="Line graph showing strokes and course par for each round in date order"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setActivePointId(null)
              setPinnedPointId(null)
            }
          }}
        >
          {yTicks.map((tick) => {
            const y =
              topPadding +
              ((maxScore - tick) / (maxScore - minScore)) * plotHeight

            return (
              <g key={tick}>
                <line
                  x1={leftPadding}
                  x2={chartWidth - rightPadding}
                  y1={y}
                  y2={y}
                  className="score-chart-gridline"
                />
                <text
                  x={leftPadding - 12}
                  y={y + 4}
                  textAnchor="end"
                  className="score-chart-axis-label"
                >
                  {tick}
                </text>
              </g>
            )
          })}

          <line
            x1={leftPadding}
            x2={leftPadding}
            y1={topPadding}
            y2={topPadding + plotHeight}
            className="score-chart-axis"
          />

          <line
            x1={leftPadding}
            x2={chartWidth - rightPadding}
            y1={topPadding + plotHeight}
            y2={topPadding + plotHeight}
            className="score-chart-axis"
          />

          {points.length > 1 && (
            <>
              <polyline
                points={scoreLine}
                className="score-chart-line"
                fill="none"
              />

              {hasParData && (
                <path d={parLine} className="score-chart-par-line" />
              )}
            </>
          )}

          {points.map((point) => (
            <g
              key={point.id}
              className="score-chart-node"
              role="button"
              tabIndex={0}
              aria-label={`${formatDate(point.date)}: ${point.total} strokes${
                point.parTotal === undefined
                  ? ''
                  : `, course par ${point.parTotal}`
              }`}
              aria-pressed={pinnedPointId === point.id}
              onMouseEnter={() => setActivePointId(point.id)}
              onMouseLeave={() => {
                if (pinnedPointId !== point.id) {
                  setActivePointId(null)
                }
              }}
              onFocus={() => setActivePointId(point.id)}
              onBlur={() => {
                if (pinnedPointId !== point.id) {
                  setActivePointId(null)
                }
              }}
              onClick={() => togglePinnedPoint(point.id)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  togglePinnedPoint(point.id)
                }

                if (event.key === 'Escape') {
                  setActivePointId(null)
                  setPinnedPointId(null)
                }
              }}
            >
              {point.parY !== undefined && (
                <circle
                  cx={point.x}
                  cy={point.parY}
                  r="4"
                  className="score-chart-par-point"
                />
              )}

              <circle
                cx={point.x}
                cy={point.y}
                r="6"
                className="score-chart-point"
              />
            </g>
          ))}

          {labelIndexes.map((index) => {
            const point = points[index]
            if (!point) return null

            return (
              <text
                key={`${point.id}-date`}
                x={point.x}
                y={chartHeight - 16}
                textAnchor="middle"
                className="score-chart-date"
              >
                {formatDate(point.date)}
              </text>
            )
          })}
        </svg>

        {activePoint && (
          <div
            className="score-chart-tooltip"
            role="status"
            style={{
              left: `clamp(90px, ${
                (activePoint.x / chartWidth) * 100
              }%, calc(100% - 90px))`,
              top: `clamp(72px, ${
                (activePoint.y / chartHeight) * 100
              }%, calc(100% - 8px))`,
            }}
          >
            <strong>{formatDate(activePoint.date)}</strong>
            <span>{activePoint.total} strokes</span>
            {activePoint.parTotal !== undefined && (
              <small>Course par {activePoint.parTotal}</small>
            )}
          </div>
        )}
      </div>
    </section>
  )
}