import { Link } from "react-router-dom";

export default function RouteErrorBoundary() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-8 text-center">
      <p role="alert" className="text-[var(--color-ink)]">
        Something went wrong. Please try again.
      </p>
      <Link
        to="/"
        className="rounded-xl bg-[var(--color-accent)] px-4 py-2 font-medium text-[var(--color-accent-ink)] shadow-sm"
      >
        Back to home
      </Link>
    </main>
  );
}