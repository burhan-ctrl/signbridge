import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <section className="space-y-4">
      <h1 className="text-3xl font-bold">Page not found</h1>
      <Link to="/live" className="text-lg font-semibold text-accent-2 underline underline-offset-4">
        Go to Live conversation
      </Link>
    </section>
  )
}
