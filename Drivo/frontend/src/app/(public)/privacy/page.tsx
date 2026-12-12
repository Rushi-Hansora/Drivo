import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-2xl text-[#101D35]">
            Drivo Privacy Policy
          </CardTitle>
          <CardDescription>
            How Drivo safeguards your account credentials, sessions, and verification records.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm leading-relaxed text-[#64748B]">
          <p>
            Drivo keeps access tokens strictly in memory and issues HttpOnly, SameSite=Strict refresh
            session cookies alongside Argon2id password hashing and hashed verification links.
          </p>
          <p>
            You may inspect and revoke active sessions anytime from your account security dashboard.
          </p>
          <div className="pt-2">
            <Link href="/signup">
              <Button variant="brand">Back to Sign up</Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </main>
  );
}
