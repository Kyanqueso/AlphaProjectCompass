import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';

import { billingKeys } from '@/api/billing';
import { dashboardKeys } from '@/api/dashboard';
import { errorMessage } from '@/api/errors';
import { projectKeys, projectsApi, type Project } from '@/api/projects';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { CATEGORY, labelOf } from '@/lib/enums';
import { showToast } from '@/lib/toast';

/** After any project change: lists, counts, details, dashboard and billing may all be affected. */
export function invalidateProjectData(qc: QueryClient) {
  void qc.invalidateQueries({ queryKey: projectKeys.all });
  void qc.invalidateQueries({ queryKey: dashboardKeys.all });
  void qc.invalidateQueries({ queryKey: billingKeys.all });
}

/** Code, description, quotation, PO: shown in the archive / delete confirmations. */
export function ProjectSummary({ project }: { project: Project }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-lg bg-slate-50 p-3 text-sm">
      <dt className="text-slate-500">Project</dt>
      <dd className="font-medium text-slate-900">{project.projectCode}</dd>
      <dt className="text-slate-500">Description</dt>
      <dd className="text-slate-800">{project.description || '—'}</dd>
      <dt className="text-slate-500">Quotation #</dt>
      <dd className="text-slate-800">{project.quotationNo}</dd>
      <dt className="text-slate-500">PO/WO #</dt>
      <dd className="text-slate-800">{project.poNo ?? 'No PO yet'}</dd>
      <dt className="text-slate-500">Category</dt>
      <dd className="text-slate-800">{labelOf(CATEGORY, project.category)}</dd>
    </dl>
  );
}

/** Archive, restore and delete with their dialogs and undo toasts */
export function useProjectActions({ onDeleted }: { onDeleted?: (project: Project) => void } = {}) {
  const qc = useQueryClient();
  const [archiving, setArchiving] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState<Project | null>(null);

  const archive = async (project: Project, { undoable = true } = {}) => {
    await projectsApi.archive(project.id);
    invalidateProjectData(qc);
    showToast({
      message: `${project.projectCode} moved to Archive`,
      ...(undoable ? { action: { label: 'Undo', onClick: () => void restore(project, { undoable: false }) } } : {}),
    });
  };

  const restore = async (project: Project, { undoable = true } = {}) => {
    try {
      await projectsApi.restore(project.id);
      invalidateProjectData(qc);
      showToast({
        message: `${project.projectCode} restored`,
        ...(undoable ? { action: { label: 'Undo', onClick: () => void archive(project, { undoable: false }).catch(toastError) } } : {}),
      });
    } catch (e) {
      toastError(e);
    }
  };

  const deletePermanently = async (project: Project) => {
    await projectsApi.deletePermanently(project.id);
    // Drop it first, so nothing refetches it and lands on the 404 page
    qc.removeQueries({ queryKey: projectKeys.detail(project.id) });
    invalidateProjectData(qc);
    showToast({ message: `${project.projectCode} deleted permanently` });
    onDeleted?.(project);
  };

  const dialogs: ReactNode = (
    <>
      <ConfirmDialog
        open={archiving !== null}
        onClose={() => setArchiving(null)}
        title={`Archive ${archiving?.projectCode ?? ''}?`}
        description="It moves to the Archive tab and is hidden from the dashboard and counts. You can restore it any time."
        confirmLabel="Archive"
        tone="danger"
        onConfirm={() => (archiving ? archive(archiving) : undefined)}
      >
        {archiving ? <ProjectSummary project={archiving} /> : null}
      </ConfirmDialog>
      <ConfirmDialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={`Delete ${deleting?.projectCode ?? ''} permanently?`}
        description="This deletes the project with its submission history, billing record and activity. It can't be undone."
        confirmLabel="Delete permanently"
        tone="danger"
        onConfirm={() => (deleting ? deletePermanently(deleting) : undefined)}
      >
        {deleting ? <ProjectSummary project={deleting} /> : null}
      </ConfirmDialog>
    </>
  );

  return {
    requestArchive: setArchiving,
    requestDelete: setDeleting,
    restore: (project: Project) => void restore(project),
    dialogs,
  };
}

function toastError(e: unknown) {
  showToast({ message: errorMessage(e), tone: 'error' });
}
