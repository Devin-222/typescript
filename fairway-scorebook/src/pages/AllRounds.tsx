import RoundBreakdown from '../components/RoundBreakdown'
import RoundList from '../components/RoundList'
import type { Course, Round } from '../types'

type AllRoundsProps = {
  rounds: Round[]
  courses: Course[]
  loading: boolean
  selectedRound: Round | null
  selectedRoundCourse?: Course
  onAddRound: () => void
  onSelectRound: (round: Round) => void
  onCloseBreakdown: () => void
  onEditRound: (round: Round) => void
  onDeleteRound: (round: Round) => void
}

export default function AllRounds({
  rounds,
  courses,
  loading,
  selectedRound,
  selectedRoundCourse,
  onAddRound,
  onSelectRound,
  onCloseBreakdown,
  onEditRound,
  onDeleteRound,
}: AllRoundsProps) {
  return (
    <>
      <section className="panel">
        <div className="courses-heading">
          <div>
            <p className="eyebrow">YOUR SCOREBOOK</p>
            <h2>All rounds</h2>
          </div>

          <button
            className="secondary-button"
            type="button"
            onClick={onAddRound}
          >
            + Add a round
          </button>
        </div>

        <RoundList
          rounds={rounds}
          courses={courses}
          loading={loading}
          onSelectRound={onSelectRound}
        />
      </section>

      {selectedRound && (
        <RoundBreakdown
          round={selectedRound}
          course={selectedRoundCourse}
          onClose={onCloseBreakdown}
          onEdit={onEditRound}
          onDelete={onDeleteRound}
        />
      )}
    </>
  )
}