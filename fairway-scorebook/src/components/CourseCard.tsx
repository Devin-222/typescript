import type { Course } from '../types'

type CourseCardProps = {
  course: Course
  onEdit?: (course: Course) => void
}

export default function CourseCard({ course, onEdit }: CourseCardProps) {
  const parTotal = course.pars.reduce((sum, par) => sum + par, 0)

  return (
    <li className="course-card">
      <div className="course-card-photo">
        {course.image_url ? (
          <img src={course.image_url} alt={`${course.name} golf course`} />
        ) : (
          <div className="course-photo-placeholder">No course photo</div>
        )}
      </div>

      <div className="course-card-content">
        <div>
          <h3>{course.name}</h3>
          <p>
            {course.location || 'Location not set'} · {course.holes} holes · Par{' '}
            {parTotal}
          </p>
        </div>

        {onEdit && (
          <button
            className="secondary-button"
            type="button"
            onClick={() => onEdit(course)}
          >
            Edit
          </button>
        )}
      </div>
    </li>
  )
}