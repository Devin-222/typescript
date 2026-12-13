import { useEffect, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import Account from './pages/Account'
import AllRounds from './pages/AllRounds'
import Courses from './pages/Courses'
import Overview from './pages/Overview'
import AppHeader from './components/AppHeader'
import MainTabs from './components/MainTabs'
import RoundForm from './components/RoundForm'
import Auth from './Auth'
import { supabase } from './utils/supabase'
import type { Course, Round, Tab } from './types'
import './App.css'

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [checkingSession, setCheckingSession] = useState(true)
  const [activeTab, setActiveTab] = useState<Tab>('overview')
  const [displayUsername, setDisplayUsername] = useState('')
  const [displayAvatar, setDisplayAvatar] = useState('')
  const [courses, setCourses] = useState<Course[]>([])
  const [rounds, setRounds] = useState<Round[]>([])
  const [loadingData, setLoadingData] = useState(true)
  const [pageError, setPageError] = useState('')

  const [showForm, setShowForm] = useState(false)
  const [savingRound, setSavingRound] = useState(false)
  const [editingRoundId, setEditingRoundId] = useState<string | null>(null)
  const [selectedRoundId, setSelectedRoundId] = useState<string | null>(null)

  const [courseId, setCourseId] = useState('')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [scores, setScores] = useState<number[]>(Array(9).fill(4))

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setCheckingSession(false)
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, newSession) => {
      setSession(newSession)
      setCheckingSession(false)
    })

    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    const metadata = session?.user.user_metadata
    const username = metadata?.username
    const avatarUrl = metadata?.avatar_url

    setDisplayUsername(typeof username === 'string' ? username : '')
    setDisplayAvatar(typeof avatarUrl === 'string' ? avatarUrl : '')
  }, [session])

  useEffect(() => {
    if (!session) return

    let cancelled = false

    async function loadDashboard() {
      setLoadingData(true)
      setPageError('')

      const [courseResult, roundResult] = await Promise.all([
        supabase
          .from('courses')
          .select('id, name, location, holes, pars, image_url')
          .order('created_at', { ascending: false }),
        supabase
          .from('rounds')
          .select('id, course_id, played_on, scores')
          .order('played_on', { ascending: false }),
      ])

      if (cancelled) return

      if (courseResult.error) {
        setPageError(courseResult.error.message)
      } else {
        setCourses((courseResult.data ?? []) as Course[])
      }

      if (roundResult.error) {
        setPageError(roundResult.error.message)
      } else {
        setRounds((roundResult.data ?? []) as Round[])
      }

      setLoadingData(false)
    }

    void loadDashboard()

    return () => {
      cancelled = true
    }
  }, [session])

  const totals = rounds.map((round) =>
    round.scores.reduce((sum, score) => sum + score, 0),
  )

  const average =
    totals.length > 0
      ? (
          totals.reduce((sum, total) => sum + total, 0) / totals.length
        ).toFixed(1)
      : '—'

  const best = totals.length > 0 ? Math.min(...totals) : '—'
  const selectedRound =
    rounds.find((round) => round.id === selectedRoundId) ?? null
  const selectedRoundCourse = selectedRound
    ? courses.find((course) => course.id === selectedRound.course_id)
    : undefined

  async function startRound() {
    setPageError('')

    const { data, error } = await supabase
      .from('courses')
      .select('id, name, location, holes, pars, image_url')
      .order('created_at', { ascending: false })

    if (error) {
      setPageError(error.message)
      return
    }

    const availableCourses = (data ?? []) as Course[]
    setCourses(availableCourses)

    if (availableCourses.length === 0) {
      setPageError('Add a course before recording a round.')
      return
    }

    const firstCourse = availableCourses[0]
    setEditingRoundId(null)
    setSelectedRoundId(null)
    setCourseId(firstCourse.id)
    setScores([...firstCourse.pars])
    setDate(new Date().toISOString().slice(0, 10))
    setShowForm(true)
  }

  function chooseCourse(newCourseId: string) {
    setCourseId(newCourseId)
    const selectedCourse = courses.find((course) => course.id === newCourseId)
    if (selectedCourse) setScores([...selectedCourse.pars])
  }

  function updateScore(holeIndex: number, newScore: number) {
    setScores((current) =>
      current.map((score, index) => (index === holeIndex ? newScore : score)),
    )
  }

  function editRound(round: Round) {
    setPageError('')
    setSelectedRoundId(null)
    setEditingRoundId(round.id)
    setCourseId(round.course_id)
    setDate(round.played_on)
    setScores([...round.scores])
    setShowForm(true)
  }

  function updateCourseInDashboard(updatedCourse: Course) {
    setCourses((current) => {
      const exists = current.some((course) => course.id === updatedCourse.id)
      return exists
        ? current.map((course) =>
            course.id === updatedCourse.id ? updatedCourse : course,
          )
        : [updatedCourse, ...current]
    })
  }

  async function saveRound(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPageError('')
    setSavingRound(true)

    try {
      if (editingRoundId) {
        const { data, error } = await supabase
          .from('rounds')
          .update({ course_id: courseId, played_on: date, scores })
          .eq('id', editingRoundId)
          .select('id, course_id, played_on, scores')
          .single()

        if (error) throw new Error(error.message)

        const updatedRound = data as Round
        setRounds((current) =>
          current
            .map((round) =>
              round.id === updatedRound.id ? updatedRound : round,
            )
            .sort((a, b) => b.played_on.localeCompare(a.played_on)),
        )
        setSelectedRoundId(updatedRound.id)
      } else {
        const { data, error } = await supabase
          .from('rounds')
          .insert({ course_id: courseId, played_on: date, scores })
          .select('id, course_id, played_on, scores')
          .single()

        if (error) throw new Error(error.message)

        const newRound = data as Round
        setRounds((current) =>
          [newRound, ...current].sort((a, b) =>
            b.played_on.localeCompare(a.played_on),
          ),
        )
      }

      setShowForm(false)
      setEditingRoundId(null)
    } catch (error) {
      setPageError(
        error instanceof Error ? error.message : 'Could not save the round.',
      )
    } finally {
      setSavingRound(false)
    }
  }

  async function deleteRound(round: Round) {
    if (!window.confirm('Delete this round? This cannot be undone.')) return

    setPageError('')
    const { error } = await supabase
      .from('rounds')
      .delete()
      .eq('id', round.id)

    if (error) {
      setPageError(error.message)
      return
    }

    setRounds((current) => current.filter((item) => item.id !== round.id))
    setSelectedRoundId(null)
  }

  async function signOut() {
    await supabase.auth.signOut()
  }

  function chooseTab(tab: Tab) {
    setActiveTab(tab)
    setSelectedRoundId(null)
    setShowForm(false)
    setEditingRoundId(null)
    setPageError('')
  }

  if (checkingSession) return <main>Loading your account…</main>
  if (!session) return <Auth />

  return (
    <main>
      <AppHeader
        username={displayUsername}
        email={session.user.email ?? ''}
        avatarUrl={displayAvatar}
        onSignOut={signOut}
      />

      <MainTabs activeTab={activeTab} onChooseTab={chooseTab} />

      {pageError && <p className="course-error">{pageError}</p>}

      {activeTab === 'overview' && (
        <Overview
          rounds={rounds}
          courses={courses}
          loading={loadingData}
          average={average}
          best={best}
          selectedRound={selectedRound}
          selectedRoundCourse={selectedRoundCourse}
          onSelectRound={(round) => setSelectedRoundId(round.id)}
          onCloseBreakdown={() => setSelectedRoundId(null)}
          onEditRound={editRound}
          onDeleteRound={deleteRound}
        />
      )}

      {activeTab === 'rounds' && (
        <AllRounds
          rounds={rounds}
          courses={courses}
          loading={loadingData}
          selectedRound={selectedRound}
          selectedRoundCourse={selectedRoundCourse}
          onAddRound={startRound}
          onSelectRound={(round) => setSelectedRoundId(round.id)}
          onCloseBreakdown={() => setSelectedRoundId(null)}
          onEditRound={editRound}
          onDeleteRound={deleteRound}
        />
      )}

      {activeTab === 'courses' && (
        <Courses onCourseSaved={updateCourseInDashboard} />
      )}

      {activeTab === 'account' && (
        <Account
          onUsernameChanged={setDisplayUsername}
          onAvatarChanged={setDisplayAvatar}
        />
      )}

      {showForm && (
        <RoundForm
          courses={courses}
          courseId={courseId}
          date={date}
          scores={scores}
          editing={Boolean(editingRoundId)}
          saving={savingRound}
          onCourseChange={chooseCourse}
          onDateChange={setDate}
          onScoreChange={updateScore}
          onSubmit={saveRound}
          onCancel={() => {
            setShowForm(false)
            setEditingRoundId(null)
          }}
        />
      )}
    </main>
  )
}

export default App