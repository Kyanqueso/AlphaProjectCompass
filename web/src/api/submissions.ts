import type { Decision } from '@/lib/enums';

import { api } from './http';
import { projectKeys } from './projects';

// Mirrors SubmissionRoundResponse.java
export interface SubmissionRound {
  id: number;
  projectId: number;
  roundNo: number;
  submittedAt: string;
  /** Who sent it ("Sent by …"); null for old rounds */
  submittedByName: string | null;
  decision: Decision;
  decidedAt: string | null;
  clientNote: string | null;
}

// Mirrors DecisionRequest.java ("awaiting" is rejected by the backend)
export interface DecisionRequest {
  decision: Exclude<Decision, 'awaiting'>;
  clientNote?: string | null;
}

export const submissionKeys = {
  list: (projectId: number) => [...projectKeys.detail(projectId), 'submissions'] as const,
};

/** Submitting and deciding change the project too, so refetch it after */
export const submissionsApi = {
  list: (projectId: number) => api.get<SubmissionRound[]>(`/projects/${projectId}/submissions`),
  /** 409 if the latest round is still awaiting a decision */
  submit: (projectId: number) => api.post<SubmissionRound>(`/projects/${projectId}/submissions`),
  decide: (projectId: number, roundId: number, body: DecisionRequest) =>
    api.patch<SubmissionRound>(`/projects/${projectId}/submissions/${roundId}/decision`, body),
  /** "Undo approval": the latest approved round goes back to awaiting. 409 once invoicing started. */
  undoApproval: (projectId: number, roundId: number) =>
    api.delete<SubmissionRound>(`/projects/${projectId}/submissions/${roundId}/decision`),
};
