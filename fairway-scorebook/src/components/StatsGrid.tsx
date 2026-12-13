type StatsGridProps = {
  roundsPlayed: number | string
  averageScore: string
  bestRound: number | string
}

export default function StatsGrid({
  roundsPlayed,
  averageScore,
  bestRound,
}: StatsGridProps) {
  return (
    <section className="stats-grid" aria-label="Golf statistics">
      <article className="stat-card">
        <h2>Rounds played</h2>
        <p>{roundsPlayed}</p>
      </article>

      <article className="stat-card">
        <h2>Average score</h2>
        <p>{averageScore}</p>
      </article>

      <article className="stat-card">
        <h2>Best round</h2>
        <p>{bestRound}</p>
      </article>
    </section>
  )
}