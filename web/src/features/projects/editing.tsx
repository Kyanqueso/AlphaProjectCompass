import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useBlocker } from 'react-router';

import { errorMessage } from '@/api/errors';
import { ApiError, type Page } from '@/api/http';
import { projectKeys, projectsApi, type ClearableField, type Project, type UpdateProjectRequest } from '@/api/projects';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/dates';
import {
  CATEGORY,
  COC_COW,
  SERVICE_REPORT,
  WORK_STATUS,
  WORK_UPDATE,
  labelOf,
  type Option,
} from '@/lib/enums';
import { handleStaleVersion } from '@/lib/queryClient';
import { showToast } from '@/lib/toast';

import { invalidateProjectData } from './actions';
import { disabledWorkStatuses, needsWorkUpdateWarning, workUpdateWarningText } from './rules';

/** Fields that become dropdowns in edit mode */
export type EditableField = 'category' | 'workStatus' | 'serviceReport' | 'cocCow' | 'workUpdate';
/** What a cell change saves. completionDate only changes through rule 2 (null = clear it). */
type Patch = Partial<Pick<Project, EditableField | 'completionDate'>>;

export const EDITABLE_OPTIONS: Record<EditableField, readonly Option[]> = {
  category: CATEGORY,
  workStatus: WORK_STATUS,
  serviceReport: SERVICE_REPORT,
  cocCow: COC_COW,
  workUpdate: WORK_UPDATE,
};

export const EDITABLE_LABELS: Record<EditableField, string> = {
  category: 'Category',
  workStatus: 'Work status',
  serviceReport: 'Service report',
  cocCow: 'COC/COW',
  workUpdate: 'Work updates',
};

/** Edit table: saves each change right away, optimistic and queued per row */
export function useEditTable() {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const [overrides, setOverrides] = useState<Record<number, Patch>>({});
  const [pendingCount, setPendingCount] = useState(0);
  const [hasSaved, setHasSaved] = useState(false);
  const chains = useRef(new Map<number, Promise<void>>());
  const versions = useRef(new Map<number, number>());
  const [warning, setWarning] = useState<{ project: Project; next: Project['workUpdate'] } | null>(null);

  const dropOverride = (id: number, patch: Patch) =>
    setOverrides((all) => {
      const current = { ...all[id] };
      for (const key of Object.keys(patch) as Array<keyof Patch>) {
        if (current[key] === patch[key]) delete current[key];
      }
      const next = { ...all };
      if (Object.keys(current).length === 0) delete next[id];
      else next[id] = current;
      return next;
    });

  const save = useCallback(
    (project: Project, patch: Patch) => {
      const id = project.id;
      setOverrides((all) => ({ ...all, [id]: { ...all[id], ...patch } }));
      setPendingCount((n) => n + 1);

      const run = async () => {
        try {
          const updated = await projectsApi.update(id, toRequest(versions.current.get(id) ?? project.version, patch));
          versions.current.set(id, updated.version);
          // Put the saved row into every cached list page and its details
          qc.setQueriesData<Page<Project>>({ queryKey: projectKeys.lists() }, (old) =>
            old ? { ...old, content: old.content.map((p) => (p.id === id ? updated : p)) } : old,
          );
          qc.setQueryData(projectKeys.detail(id), updated);
          setHasSaved(true);
        } catch (e) {
          versions.current.delete(id);
          if (e instanceof ApiError && e.isStaleVersion) {
            handleStaleVersion(e); // toast + refetch
          } else {
            showToast({ message: `Couldn't save ${project.projectCode}: ${errorMessage(e)}`, tone: 'error' });
          }
        } finally {
          dropOverride(id, patch); // rolls back on failure; on success the server row already has it
          setPendingCount((n) => n - 1);
        }
      };

      const previous = chains.current.get(id) ?? Promise.resolve();
      chains.current.set(id, previous.then(run));
    },
    [qc],
  );

  // When everything is saved, refresh lists and counts (e.g. a row set to Cancelled moves tabs)
  useEffect(() => {
    if (pendingCount === 0 && hasSaved) invalidateProjectData(qc);
  }, [pendingCount, hasSaved, qc]);

  /** Applies rules 2 and 5, then saves */
  const requestChange = (project: Project, field: EditableField, value: string) => {
    const patch = { [field]: value } as Patch;
    // Rule 5: warn before leaving OK for billing after a submission
    if (field === 'workUpdate' && needsWorkUpdateWarning(project.workUpdate, value as Project['workUpdate'], project.statusToClient)) {
      setWarning({ project, next: value as Project['workUpdate'] });
      return;
    }
    // Rule 2 (strict): another status clears the completion date, with an Undo
    const clearedDate = field === 'workStatus' && value !== 'completed' ? project.completionDate : null;
    if (clearedDate) {
      save(project, { ...patch, completionDate: null });
      showToast({
        message: `${project.projectCode}: completion date (${formatDate(clearedDate)}) cleared, since it's no longer Completed.`,
        action: { label: 'Undo', onClick: () => save(project, { workStatus: 'completed', completionDate: clearedDate }) },
      });
      return;
    }
    save(project, patch);
  };

  const withOverrides = (rows: Project[]): Project[] => rows.map((p) => (overrides[p.id] ? { ...p, ...overrides[p.id] } : p));

  const warningDialog: ReactNode = (
    <Dialog
      open={warning !== null}
      onClose={() => setWarning(null)}
      role="alertdialog"
      title={`Change Work updates for ${warning?.project.projectCode ?? ''}?`}
      description={warning ? workUpdateWarningText(warning.project.statusToClient, warning.next) : undefined}
      footer={
        <>
          <Button onClick={() => setWarning(null)}>Cancel</Button>
          <Button
            variant="danger"
            onClick={() => {
              if (warning) save(warning.project, { workUpdate: warning.next });
              setWarning(null);
            }}
          >
            Change to {labelOf(WORK_UPDATE, warning?.next ?? null, 'empty')}
          </Button>
        </>
      }
    />
  );

  return {
    editing,
    setEditing,
    pendingCount,
    status: pendingCount > 0 ? ('saving' as const) : hasSaved ? ('saved' as const) : ('idle' as const),
    withOverrides,
    requestChange,
    warningDialog,
  };
}

/** PATCH treats null as "don't change", so emptied fields go in `clear` */
function toRequest(version: number, patch: Patch): UpdateProjectRequest {
  const clear: ClearableField[] = [];
  const request: Record<string, unknown> = { version };
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) clear.push(key as ClearableField);
    else if (value !== undefined) request[key] = value;
  }
  if (clear.length > 0) request.clear = clear;
  return request as unknown as UpdateProjectRequest;
}

/** "Leaving the page while a save is still running waits for it." Mount only while editing. */
export function WaitForSaves({ pendingCount }: { pendingCount: number }) {
  const blocker = useBlocker(({ currentLocation, nextLocation }) => pendingCount > 0 && currentLocation.pathname !== nextLocation.pathname);
  useEffect(() => {
    if (blocker.state === 'blocked' && pendingCount === 0) blocker.proceed();
  }, [blocker, pendingCount]);
  return null;
}

/** One editable cell: a compact native select with the rules applied. */
export function InlineSelect({
  project,
  field,
  onChange,
  className,
}: {
  project: Project;
  field: EditableField;
  onChange: (project: Project, field: EditableField, value: string) => void;
  className?: string;
}) {
  const value = project[field];
  const disabledValues = field === 'workStatus' ? disabledWorkStatuses(project.completionDate) : [];
  const label = `${EDITABLE_LABELS[field]} for ${project.projectCode}`;

  return (
    <select
      aria-label={label}
      value={value ?? ''}
      onChange={(e) => onChange(project, field, e.target.value)}
      className={cn(
        'h-8 w-full min-w-36 rounded-md border border-slate-300 bg-white pr-7 pl-2 text-sm text-slate-900',
        'focus:border-brand-500 focus:ring-2 focus:ring-brand-100 focus:outline-none disabled:cursor-not-allowed disabled:border-field-disabled-border disabled:bg-field-disabled disabled:text-field-disabled-ink',
        className,
      )}
    >
      {/* Empty values can't be picked inline; they're cleared in the project form */}
      <option value="" disabled>
        —
      </option>
      {EDITABLE_OPTIONS[field].map((o) => (
        <option key={o.value} value={o.value} disabled={disabledValues.includes(o.value)}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
