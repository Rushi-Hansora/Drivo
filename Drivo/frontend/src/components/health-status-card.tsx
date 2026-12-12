'use client';

import { useCallback, useEffect, useState } from 'react';
import { Database, RefreshCw, Server } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { apiFetch } from '@/lib/api/client';

interface HealthData {
  status: 'ok' | 'degraded';
  service: string;
  environment: string;
  uptimeSeconds: number;
  database: {
    status: 'connected' | 'disconnected';
    latencyMs: number | null;
  };
}

export function HealthStatusCard() {
  const [loading, setLoading] = useState(true);
  const [health, setHealth] = useState<HealthData | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchHealth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await apiFetch<HealthData>('/health', { skipGlobalLoader: true });
      setHealth(result.data);
      setRequestId(result.requestId);
    } catch {
      setHealth(null);
      setRequestId(null);
      setError('Backend API is offline or unreachable');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchHealth();
  }, [fetchHealth]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-4">
        <div>
          <CardTitle className="flex items-center gap-2">
            <Server className="h-5 w-5" />
            System Health Check
          </CardTitle>
          <CardDescription>
            Live connectivity check against GET /api/v1/health
            {requestId ? ` • Trace ID: ${requestId.slice(0, 8)}...` : ''}
          </CardDescription>
        </div>
        <Button variant="outline" size="sm" onClick={() => void fetchHealth()} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {error ? (
          <div className="flex items-center justify-between rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800">
            <span>{error}</span>
            <Badge variant="warning">Offline</Badge>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex items-center justify-between rounded-md border border-border px-3 py-2">
              <span className="text-muted-foreground">Backend API</span>
              <Badge variant={health?.status === 'ok' ? 'success' : 'warning'}>
                {loading ? 'Checking...' : health?.status === 'ok' ? 'Healthy' : 'Degraded'}
              </Badge>
            </div>
            <div className="flex items-center justify-between rounded-md border border-border px-3 py-2">
              <span className="flex items-center gap-1.5 text-muted-foreground">
                <Database className="h-4 w-4" />
                PostgreSQL
              </span>
              <Badge variant={health?.database.status === 'connected' ? 'success' : 'warning'}>
                {loading
                  ? 'Checking...'
                  : health?.database.status === 'connected'
                    ? `Connected (${health.database.latencyMs ?? 0} ms)`
                    : 'Disconnected'}
              </Badge>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
