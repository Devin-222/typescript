import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react'
import CourseCard from '../components/CourseCard'
import { supabase } from '../utils/supabase'
import type { Course } from '../types'

type CoursesProps = {
  onCourseSaved: (course: Course) => void
}

export default function Courses({ onCourseSaved }: CoursesProps) {
  const [courses, setCourses] = useState<Course[]>([])
  const [showForm, setShowForm] = useState(false)
  const [editingCourseId, setEditingCourseId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [location, setLocation] = useState('')
  const [holes, setHoles] = useState('9')
  const [pars, setPars] = useState<number[]>(Array(9).fill(4))
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreviewUrl, setImagePreviewUrl] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    async function loadCourses() {
      const { data, error } = await supabase
        .from('courses')
        .select('id, name, location, holes, pars, image_url')
        .order('created_at', { ascending: false })

      if (error) {
        setError(error.message)
      } else {
        setCourses((data ?? []) as Course[])
      }

      setLoading(false)
    }

    void loadCourses()
  }, [])

  useEffect(() => {
    return () => {
      if (imagePreviewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(imagePreviewUrl)
      }
    }
  }, [imagePreviewUrl])

  function startNewCourse() {
    setEditingCourseId(null)
    setName('')
    setLocation('')
    setHoles('9')
    setPars(Array(9).fill(4))
    setImageFile(null)
    setImagePreviewUrl('')
    setError('')
    setShowForm(true)
  }

  function startEditingCourse(course: Course) {
    setEditingCourseId(course.id)
    setName(course.name)
    setLocation(course.location ?? '')
    setHoles(String(course.holes))
    setPars([...course.pars])
    setImageFile(null)
    setImagePreviewUrl(course.image_url ?? '')
    setError('')
    setShowForm(true)
  }

  function changeHoleCount(newHoleCount: string) {
    const count = Number(newHoleCount)
    setHoles(newHoleCount)
    setPars((current) =>
      Array.from({ length: count }, (_, index) => current[index] ?? 4),
    )
  }

  function updatePar(holeIndex: number, newPar: number) {
    setPars((current) =>
      current.map((par, index) => (index === holeIndex ? newPar : par)),
    )
  }

  function choosePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file) return

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Choose a JPG, PNG, or WebP photo.')
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('The course photo must be smaller than 5 MB.')
      return
    }

    setError('')
    setImageFile(file)
    setImagePreviewUrl(URL.createObjectURL(file))
  }

  async function uploadCoursePhoto(courseId: string, file: File) {
    const { data: userData, error: userError } = await supabase.auth.getUser()

    if (userError || !userData.user) {
      throw new Error(userError?.message ?? 'Could not find your account.')
    }

    const path = `${userData.user.id}/${courseId}/cover`
    const { error } = await supabase.storage
      .from('course-photos')
      .upload(path, file, {
        upsert: true,
        contentType: file.type,
        cacheControl: '3600',
      })

    if (error) throw new Error(error.message)

    const { data } = supabase.storage
      .from('course-photos')
      .getPublicUrl(path)

    return `${data.publicUrl}?v=${Date.now()}`
  }

  async function saveCourse(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')

    const values = {
      name: name.trim(),
      location: location.trim() || null,
      holes: Number(holes),
      pars,
    }

    try {
      let savedCourse: Course

      if (editingCourseId) {
        const { data, error } = await supabase
          .from('courses')
          .update(values)
          .eq('id', editingCourseId)
          .select('id, name, location, holes, pars, image_url')
          .single()

        if (error) throw new Error(error.message)
        savedCourse = data as Course
      } else {
        const { data, error } = await supabase
          .from('courses')
          .insert({ ...values, image_url: null })
          .select('id, name, location, holes, pars, image_url')
          .single()

        if (error) throw new Error(error.message)
        savedCourse = data as Course
        setEditingCourseId(savedCourse.id)
      }

      if (imageFile) {
        const imageUrl = await uploadCoursePhoto(savedCourse.id, imageFile)
        const { data, error } = await supabase
          .from('courses')
          .update({ image_url: imageUrl })
          .eq('id', savedCourse.id)
          .select('id, name, location, holes, pars, image_url')
          .single()

        if (error) throw new Error(error.message)
        savedCourse = data as Course
      }

      setCourses((current) => {
        const exists = current.some((course) => course.id === savedCourse.id)
        return exists
          ? current.map((course) =>
              course.id === savedCourse.id ? savedCourse : course,
            )
          : [savedCourse, ...current]
      })

      onCourseSaved(savedCourse)
      setImageFile(null)
      setImagePreviewUrl(savedCourse.image_url ?? '')
      setShowForm(false)
      setEditingCourseId(null)
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : 'Could not save the course.',
      )
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="panel courses-panel">
      <div className="courses-heading">
        <div>
          <p className="eyebrow">YOUR PLACES</p>
          <h2>My courses</h2>
        </div>

        <button
          className="secondary-button"
          type="button"
          onClick={startNewCourse}
        >
          + Add a course
        </button>
      </div>

      {loading && <p>Loading courses…</p>}

      {!loading && courses.length === 0 && (
        <p>Add the course where you usually play to get started.</p>
      )}

      {courses.length > 0 && (
        <ul className="course-grid">
          {courses.map((course) => (
            <CourseCard
              key={course.id}
              course={course}
              onEdit={startEditingCourse}
            />
          ))}
        </ul>
      )}

      {showForm && (
        <form className="course-form" onSubmit={saveCourse}>
          <h3>{editingCourseId ? 'Edit course' : 'Add a course'}</h3>

          <label>
            Course name
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Lakeside Golf Club"
              maxLength={60}
              required
            />
          </label>

          <label>
            Location <span className="optional">(optional)</span>
            <input
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              placeholder="Town or area"
              maxLength={60}
            />
          </label>

          <label>
            Number of holes
            <select
              value={holes}
              onChange={(event) => changeHoleCount(event.target.value)}
            >
              <option value="9">9 holes</option>
              <option value="18">18 holes</option>
            </select>
          </label>

          <label>
            Course photo <span className="optional">(optional)</span>
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={choosePhoto}
            />
          </label>

          {imagePreviewUrl && (
            <div className="course-photo-preview">
              <img src={imagePreviewUrl} alt="Course photo preview" />
            </div>
          )}

          <div>
            <p className="par-label">PAR FOR EACH HOLE</p>
            <div className="par-inputs">
              {pars.map((par, index) => (
                <label key={index}>
                  Hole {index + 1}
                  <input
                    type="number"
                    min="3"
                    max="6"
                    value={par}
                    onChange={(event) =>
                      updatePar(index, Number(event.target.value))
                    }
                    required
                  />
                </label>
              ))}
            </div>
          </div>

          {error && <p className="course-error">{error}</p>}

          <div className="form-buttons">
            <button type="submit" disabled={saving}>
              {saving ? 'Saving…' : 'Save course'}
            </button>
            <button
              className="secondary-button"
              type="button"
              onClick={() => {
                setShowForm(false)
                setError('')
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {error && !showForm && <p className="course-error">{error}</p>}
    </section>
  )
}