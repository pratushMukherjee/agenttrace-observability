import type { AgentRun, EvalResult, ExperimentComparison, Intervention } from './types';

const BASE = process.env.NEXT_PUBLIC_AGENTTRACE_API ?? 'http://localhost:4000';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    cache: 'no-store',
    ...init,
    headers: {
      'content-type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) throw new Error(`API ${path} -> ${res.status}`);
  return (await res.json()) as T;
}

export const api = {
  listRuns: () => request<AgentRun[]>('/v1/traces'),
  getRun: (runId: string) => request<AgentRun>(`/v1/traces/${runId}`),
  listEvalResults: () => request<EvalResult[]>('/v1/evals?limit=50'),
  listExperiments: () => request<ExperimentComparison[]>('/v1/experiments'),
  compareExperiment: (id: string) => request<ExperimentComparison>(`/v1/experiments/${id}/compare`),
  listInterventions: () =>
    request<Intervention[]>('/v1/interventions?status=pending&limit=50'),
  approveIntervention: (id: string, decidedBy: string) =>
    request<Intervention>(`/v1/interventions/${id}/approve`, {
      method: 'POST',
      body: JSON.stringify({ decidedBy }),
    }),
  rejectIntervention: (id: string, decidedBy: string) =>
    request<Intervention>(`/v1/interventions/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ decidedBy }),
    }),
};
