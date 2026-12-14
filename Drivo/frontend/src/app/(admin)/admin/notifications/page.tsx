'use client';

import { motion } from 'framer-motion';
import { Bell, CheckCheck, Clock, RefreshCw } from 'lucide-react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { RoleGuard } from '@/components/auth/role-guard';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { DrivoLoader } from '@/components/ui/DrivoLoader';
import { ApiClientError } from '@/lib/api/client';
import {
  fetchAdminNotificationsRequest,
  markAllAdminNotificationsReadRequest,
  markAdminNotificationReadRequest,
} from '@/lib/auth/auth-api';
import { cn } from '@/lib/utils';
import type { AdminNotificationDto } from '@/types/auth';

function isToday(iso: string): boolean {
  const date = new Date(iso);
  const now = new Date();
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );
}

function AdminNotificationsContent() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<AdminNotificationDto[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminNotificationsRequest({ skipGlobalLoader: true });
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Unable to load notifications.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadNotifications();
  }, [loadNotifications]);

  async function handleNotificationClick(item: AdminNotificationDto) {
    if (item.readAt === null) {
      try {
        await markAdminNotificationReadRequest(item.id);
        setNotifications((prev) =>
          prev.map((n) => (n.id === item.id ? { ...n, readAt: new Date().toISOString() } : n)),
        );
        setUnreadCount((prev) => Math.max(0, prev - 1));
      } catch {
        // Still navigate to the application cleanly
      }
    }
    if (item.businessId) {
      router.push(`/admin/owners/${item.businessId}`);
    }
  }

  async function handleMarkAllRead() {
    if (markingAll || unreadCount === 0) {
      return;
    }
    setMarkingAll(true);
    try {
      await markAllAdminNotificationsReadRequest();
      const nowIso = new Date().toISOString();
      setNotifications((prev) => prev.map((n) => ({ ...n, readAt: n.readAt ?? nowIso })));
      setUnreadCount(0);
    } catch (err) {
      setError(
        err instanceof ApiClientError ? err.message : 'Unable to mark notifications as read.',
      );
    } finally {
      setMarkingAll(false);
    }
  }

  const todayItems = notifications.filter((n) => isToday(n.createdAt));
  const earlierItems = notifications.filter((n) => !isToday(n.createdAt));

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E2E8F0] pb-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Bell className="h-5 w-5 text-[#007A74]" aria-hidden="true" />
            <h1 className="font-heading text-2xl font-bold text-[#101D35]">Notifications</h1>
          </div>
          <p className="text-sm text-[#64748B]">
            {unreadCount > 0 ? `${unreadCount} unread` : 'All notifications read'}
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={markingAll || unreadCount === 0}
          onClick={() => void handleMarkAllRead()}
          className="gap-1.5 rounded-lg border-[#E2E8F0] text-[#101D35]"
        >
          <CheckCheck className="h-4 w-4 text-[#007A74]" aria-hidden="true" />
          {markingAll ? 'Marking...' : 'Mark all as read'}
        </Button>
      </div>

      {loading ? (
        <div className="flex justify-center rounded-xl border border-[#E2E8F0] bg-white py-12">
          <DrivoLoader size="md" showLabel label="Loading notifications..." delayMs={0} />
        </div>
      ) : error ? (
        <Card className="rounded-xl border-[#E2E8F0] bg-white shadow-none">
          <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
            <p className="text-sm text-[#DC2626]">{error}</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void loadNotifications()}
              className="gap-1.5"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : notifications.length === 0 ? (
        <Card className="rounded-xl border-[#E2E8F0] bg-white shadow-none">
          <CardContent className="flex flex-col items-start gap-4 p-8 sm:flex-row sm:items-center">
            <Image
              src="/illustrations/no-notifications.svg"
              alt="No notifications"
              width={180}
              height={120}
              className="h-24 w-auto"
            />
            <div className="space-y-1">
              <h2 className="font-heading text-base font-bold text-[#101D35]">
                No notifications yet
              </h2>
              <p className="text-sm text-[#64748B]">
                You will be notified here when a new owner verifies their email or resubmits
                business details.
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {[
            { label: 'Today', items: todayItems },
            { label: 'Earlier', items: earlierItems },
          ].map(
            (group) =>
              group.items.length > 0 && (
                <section key={group.label} className="space-y-2.5">
                  <h2 className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    {group.label}
                  </h2>
                  <div className="space-y-2">
                    {group.items.map((item, idx) => {
                      const isUnread = item.readAt === null;
                      return (
                        <motion.button
                          key={item.id}
                          type="button"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.18, delay: idx * 0.03 }}
                          onClick={() => void handleNotificationClick(item)}
                          className={cn(
                            'flex w-full items-start justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-white p-4 text-left transition-colors hover:border-[#007A74] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#007A74]',
                            isUnread && 'border-l-4 border-l-[#00C2B8]',
                          )}
                        >
                          <div className="space-y-1">
                            <p className="text-sm font-semibold text-[#101D35]">{item.title}</p>
                            <p className="text-xs text-[#64748B]">{item.body}</p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1 text-xs text-[#64748B]">
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{new Date(item.createdAt).toLocaleString()}</span>
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                </section>
              ),
          )}
        </div>
      )}
    </main>
  );
}

export default function AdminNotificationsPage() {
  return (
    <RoleGuard allowedRoles={['ADMIN']}>
      <AdminNotificationsContent />
    </RoleGuard>
  );
}
