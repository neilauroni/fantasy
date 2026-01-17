import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-espn-darker flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-espn-dark rounded-lg shadow-xl p-8 text-center">
        <h1 className="text-6xl font-bold text-espn-accent mb-4">404</h1>
        <h2 className="text-2xl font-bold text-white mb-4">Page Not Found</h2>
        <p className="text-gray-400 mb-6">
          The page you&apos;re looking for doesn&apos;t exist.
        </p>
        <Link
          href="/dashboard"
          className="inline-block bg-espn-accent hover:bg-orange-600 text-white font-bold py-3 px-6 rounded-lg transition-colors"
        >
          Go to Dashboard
        </Link>
      </div>
    </div>
  );
}
