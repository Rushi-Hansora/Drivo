import { redirect } from 'next/navigation';

export default function RegisterOwnerRedirectPage() {
  redirect('/signup?mode=owner');
}
