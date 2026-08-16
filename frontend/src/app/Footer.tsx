export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-[var(--color-border)] px-4 py-6 text-center text-sm text-[var(--color-muted)] sm:px-8">
      <p>
        Developed by{" "}
        <a href="https://victoroluwayimika.com"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-[var(--color-accent)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--color-accent)] focus-visible:ring-offset-2"
        >
          Victor Oluwayimika
        </a>
      </p>
      <p className="mt-1 text-xs">&copy; {year} StudyPDF</p>
    </footer>
  );
}