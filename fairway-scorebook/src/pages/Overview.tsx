import RoundBreakdown from '../components/RoundBreakdown'
import RoundList from '../components/RoundList'
import RoundScoreChart from '../components/RoundScoreChart'
import StatsGrid from '../components/StatsGrid'
import CourseCard from '../components/CourseCard'
import type { Course, Round } from '../types'

type OverviewProps = {
  rounds: Round[]
  courses: Course[]
  loading: boolean
  average: string
  best: number | string
  selectedRound: Round | null
  selectedRoundCourse?: Course
  onSelectRound: (round: Round) => void
  onCloseBreakdown: () => void
  onEditRound: (round: Round) => void
  onDeleteRound: (round: Round) => void
}

export default function Overview({
  rounds,
  courses,
  loading,
  average,
  best,
  selectedRound,
  selectedRoundCourse,
  onSelectRound,
  onCloseBreakdown,
  onEditRound,
  onDeleteRound,
}: OverviewProps) {
  return (
    <div className="overview-layout">
      <div className="overview-left-column">
        <StatsGrid
          roundsPlayed={loading ? '…' : rounds.length}
          averageScore={loading ? '…' : average}
          bestRound={loading ? '…' : best}
        />

        <section className="panel">
          <h2>Recent rounds</h2>
          <RoundList
            rounds={rounds.slice(0, 3)}
            courses={courses}
            loading={loading}
            onSelectRound={onSelectRound}
          />
        </section>
      </div>

      <RoundScoreChart
        rounds={rounds}
        courses={courses}
        loading={loading}
      />

      {selectedRound && (
        <section className="overview-breakdown">
          <RoundBreakdown
            round={selectedRound}
            course={selectedRoundCourse}
            onClose={onCloseBreakdown}
            onEdit={onEditRound}
            onDelete={onDeleteRound}
          />
        </section>
      )}

      <section className="panel courses-panel overview-courses">
        <div className="courses-heading">
          <div>
            <p className="eyebrow">YOUR PLACES</p>
            <h2>My courses</h2>
          </div>
        </div>

        {courses.length === 0 ? (
          <p>You haven’t added any courses yet.</p>
        ) : (
          <ul className="course-grid">
            {courses.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}