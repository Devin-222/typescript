import type { Course, Round } from '../types'

type RoundListProps = {
  rounds: Round[]
  courses: Course[]
  loading?: boolean
  onSelectRound: (round: Round) => void
}

function formatDate(date: string) {
  const [year, month, day] = date.split('-')
  return `${day}-${month}-${year}`
}

export default function RoundList({
  rounds,
  courses,
  loading = false,
  onSelectRound,
}: RoundListProps) {
  if (loading) return <p>Loading rounds…</p>
  if (rounds.length === 0) return <p>Your scorecards will appear here.</p>

  return (
    <ul className="round-list">
      {rounds.map((round) => {
        const total = round.scores.reduce((sum, score) => sum + score, 0)
        const course = courses.find((item) => item.id === round.course_id)

        return (
          <li key={round.id}>
            <button
              className="round-row-button"
              type="button"
              onClick={() => onSelectRound(round)}
            >
              <span>
                {formatDate(round.played_on)} · {course?.name ?? 'Course'}
              </span>
              <strong>{total} strokes</strong>
            </button>
          </li>
        )
      })}
    </ul>
  )
}