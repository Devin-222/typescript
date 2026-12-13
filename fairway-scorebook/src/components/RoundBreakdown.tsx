import type { Course, Round } from '../types'

type RoundBreakdownProps = {
  round: Round
  course?: Course
  onClose: () => void
  onEdit: (round: Round) => void
  onDelete: (round: Round) => void
}

function formatDate(date: string) {
  const [year, month, day] = date.split('-')
  return `${day}-${month}-${year}`
}

function scoreToParLabel(difference: number) {
  if (difference === 0) return 'Par'
  return difference > 0 ? `+${difference}` : String(difference)
}

function getHoleResult(score: number, par: number) {
  if (score === 1) return { label: 'Hole in 1', className: 'medal-diamond' }

  const difference = score - par

  switch (difference) {
    case -4:
      return { label: 'Condor', className: 'medal-gold' }
    case -3:
      return { label: 'Albatross', className: 'medal-gold' }
    case -2:
      return { label: 'Eagle', className: 'medal-silver' }
    case -1:
      return { label: 'Birdie', className: '' }
    case 0:
      return { label: 'Par', className: 'medal-bronze' }
    case 1:
      return { label: 'Bogey', className: '' }
    case 2:
      return { label: 'Double bogey', className: '' }
    case 3:
      return { label: 'Triple bogey', className: '' }
    case 4:
      return { label: 'Quadruple bogey', className: '' }
    default:
      return difference < 0
        ? { label: `${Math.abs(difference)} under par`, className: '' }
        : { label: `${difference} over par`, className: '' }
  }
}

export default function RoundBreakdown({
  round,
  course,
  onClose,
  onEdit,
  onDelete,
}: RoundBreakdownProps) {
  const pars = course?.pars ?? Array(round.scores.length).fill(4)
  const total = round.scores.reduce((sum, score) => sum + score, 0)
  const parTotal = pars.reduce((sum, par) => sum + par, 0)

  return (
    <section className="panel round-details">
      <div className="detail-heading">
        <div>
          <p className="eyebrow">ROUND BREAKDOWN</p>
          <h2>{course?.name ?? 'Course'}</h2>
          <p>{formatDate(round.played_on)}</p>
        </div>

        <button className="secondary-button" type="button" onClick={onClose}>
          Close
        </button>
      </div>

      <div className="hole-breakdown">
        {round.scores.map((score, index) => {
          const par = pars[index] ?? 4
          const result = getHoleResult(score, par)

          return (
            <div className={`hole-card ${result.className}`} key={index}>
              <span>Hole {index + 1} - Par {par}</span>
              <strong>{score}</strong>
              <small>{result.label}</small>
            </div>
          )
        })}
      </div>

      <div className="round-total">
        <span>
          Total {total} · Par {parTotal}
        </span>
        <strong>{scoreToParLabel(total - parTotal)}</strong>
      </div>

      <div className="detail-actions">
        <button type="button" onClick={() => onEdit(round)}>
          Edit round
        </button>
        <button
          className="danger-button"
          type="button"
          onClick={() => onDelete(round)}
        >
          Delete round
        </button>
      </div>
    </section>
  )
}