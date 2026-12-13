import type { FormEvent } from 'react'
import type { Course } from '../types'

type RoundFormProps = {
  courses: Course[]
  courseId: string
  date: string
  scores: number[]
  editing: boolean
  saving: boolean
  onCourseChange: (courseId: string) => void
  onDateChange: (date: string) => void
  onScoreChange: (holeIndex: number, score: number) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onCancel: () => void
}

export default function RoundForm({
  courses,
  courseId,
  date,
  scores,
  editing,
  saving,
  onCourseChange,
  onDateChange,
  onScoreChange,
  onSubmit,
  onCancel,
}: RoundFormProps) {
  const selectedCourse = courses.find((course) => course.id === courseId)

  return (
    <section className="panel round-form">
      <h2>{editing ? 'Edit round' : 'Record a round'}</h2>

      <form onSubmit={onSubmit}>
        <label>
          Course
          <select
            value={courseId}
            onChange={(event) => onCourseChange(event.target.value)}
            required
          >
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.name} · {course.holes} holes
              </option>
            ))}
          </select>
        </label>

        <label>
          Date
          <input
            type="date"
            value={date}
            onChange={(event) => onDateChange(event.target.value)}
            required
          />
        </label>

        <div className="score-inputs">
          {scores.map((score, index) => {
            const par = selectedCourse?.pars[index] ?? 4

            return (
              <label key={index}>
                Hole {index + 1} - Par {par}
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={score}
                  onChange={(event) =>
                    onScoreChange(index, Number(event.target.value))
                  }
                  required
                />
              </label>
            )
          })}
        </div>

        <div className="form-buttons">
          <button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save scorecard'}
          </button>
          <button
            className="secondary-button"
            type="button"
            onClick={onCancel}
          >
            Cancel
          </button>
        </div>
      </form>
    </section>
  )
}