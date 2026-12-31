import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-app-bg flex items-center justify-center p-6">
      <div className="text-center">
        <div className="text-7xl font-bold text-app-accent mb-3">404</div>
        <h2 className="text-xl font-semibold text-white mb-2">Page Not Found</h2>
        <p className="text-label-secondary mb-8">
          The page you&apos;re looking for doesn&apos;t exist.
        </p>
        <Link
          href="/dashboard"
          className="inline-block bg-app-accent text-app-ink font-semibold py-3 px-8 rounded-xl active:opacity-80 transition-opacity"
        >
          Go to Dashboard
        </Link>
      </div>
    </div>
  );
}
