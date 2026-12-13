export type Tab = 'overview' | 'rounds' | 'courses' | 'account'

export type Course = {
  id: string
  name: string
  location: string | null
  holes: number
  pars: number[]
  image_url: string | null
}

export type Round = {
  id: string
  course_id: string
  played_on: string
  scores: number[]
}