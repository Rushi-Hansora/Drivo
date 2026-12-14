import { redirect } from 'next/navigation';

export default function OwnerRejectedRedirectPage() {
  redirect('/owner');
}
