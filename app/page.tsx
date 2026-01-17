import { redirect } from 'next/navigation';

export default function HomePage() {
  // Redirect to signup by default
  // Users can navigate to /dashboard directly if they've already signed up
  redirect('/signup');
}
