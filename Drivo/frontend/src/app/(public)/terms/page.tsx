import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <Card>
        <CardHeader>
          <CardTitle className="font-heading text-2xl text-[#101D35]">
            Drivo Terms of Service
          </CardTitle>
          <CardDescription>
            Standard booking, identity verification, and fleet partner terms for Drivo.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm leading-relaxed text-[#64748B]">
          <p>
            By creating a Customer or Fleet Partner account on Drivo, you agree to provide accurate
            identity details, comply with local driver licensing requirements, and honor branch
            inspection and return policies.
          </p>
          <p>
            Fleet Partner applications undergo administrator review prior to listing vehicles publicly
            on the Drivo marketplace.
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
