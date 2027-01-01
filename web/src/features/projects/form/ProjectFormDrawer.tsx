import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { Navigate, useBlocker, useLocation, useNavigate, useParams } from 'react-router';
import { z } from 'zod';

import { errorMessage } from '@/api/errors';
import { ApiError } from '@/api/http';
import {
  projectKeys,
  projectsApi,
  type ClearableField,
  type CreateProjectRequest,
  type Project,
  type UpdateProjectRequest,
} from '@/api/projects';
import { purchaseOrderKeys, purchaseOrdersApi } from '@/api/purchaseOrders';
import { quotationKeys, quotationsApi } from '@/api/quotations';
import { AmountInput } from '@/components/AmountInput';
import { Button } from '@/components/Button';
import { Callout } from '@/components/Callout';
import { Combobox } from '@/components/Combobox';
import { DateInput } from '@/components/DateInput';
import { Dialog } from '@/components/Dialog';
import { Drawer, DrawerSection, DrawerTitle } from '@/components/Drawer';
import { Field, Input, Select, Textarea } from '@/components/Form';
import { Skeleton } from '@/components/Misc';
import { Chip, StatusBadge } from '@/components/StatusBadge';
import { AMOUNT_TYPING } from '@/lib/amount';
import { formatDate, ISO_DATE, manilaNow, toIsoDate } from '@/lib/dates';
import {
  CATEGORY,
  COC_COW,
  labelOf,
  SERVICE_REPORT,
  STATUS_TO_CLIENT,
  WORK_STATUS,
  WORK_UPDATE,
  type Category,
  type CocCow,
  type ServiceReport,
  type WorkStatus,
  type WorkUpdate,
} from '@/lib/enums';
import { showToast } from '@/lib/toast';

import { invalidateProjectData } from '../actions';
import { CodePill } from '../details/ProjectDetailsDrawer';
import {
  CANCELLED_HINT,
  COMPLETED_NEEDS_DATE,
  completionBeforeStartError,
  needsWorkUpdateWarning,
  RULE_2_HINT,
  workUpdateWarningText,
} from '../rules';

const DATE_FORMAT_ERROR = 'Use a date like 05 Nov 2026.';
const dateField = z.string().refine((v) => v === '' || ISO_DATE.test(v), DATE_FORMAT_ERROR);

// Form values are strings ("" = not set), like the inputs they bind to
const schema = z
  .object({
    quotationNo: z.string().trim().min(1, 'Enter the quotation #'),
    poNo: z.string(),
    category: z.string().min(1, 'Choose a category'),
    description: z.string(),
    poDate: dateField,
    contractAmount: z.string().refine((v) => v === '' || (AMOUNT_TYPING.test(v) && v !== '.'), 'Use an amount like 1,250.50.'),
    workStatus: z.string(),
    startDate: dateField,
    completionDate: dateField,
    serviceReport: z.string(),
    cocCow: z.string(),
    workUpdate: z.string(),
  })
  .superRefine((v, ctx) => {
    const beforeStart = completionBeforeStartError(v.startDate, v.completionDate); // rule 1
    if (beforeStart && ISO_DATE.test(v.startDate) && ISO_DATE.test(v.completionDate)) {
      ctx.addIssue({ code: 'custom', path: ['completionDate'], message: beforeStart });
    }
    if (v.workStatus === 'completed' && !v.completionDate) {
      ctx.addIssue({ code: 'custom', path: ['workStatus'], message: COMPLETED_NEEDS_DATE }); // rule 2
    }
  });

type FormValues = z.infer<typeof schema>;

const LABELS: Record<keyof FormValues, string> = {
  quotationNo: 'Quotation #',
  poNo: 'PO/WO #',
  category: 'Category',
  description: 'PO/WO description',
  poDate: 'PO/WO date created',
  contractAmount: 'Contract amount',
  workStatus: 'Work status',
  startDate: 'Start date',
  completionDate: 'Completion date',
  serviceReport: 'Service report',
  cocCow: 'COC/COW',
  workUpdate: 'Work updates',
};

/** Defaults for a new project */
function toFormValues(p?: Project): FormValues {
  if (!p) {
    return {
      quotationNo: '',
      poNo: '',
      category: '',
      description: '',
      poDate: toIsoDate(manilaNow()),
      contractAmount: '',
      workStatus: '',
      startDate: '',
      completionDate: '',
      serviceReport: 'na',
      cocCow: 'na',
      workUpdate: 'pending',
    };
  }
  return {
    quotationNo: p.quotationNo,
    poNo: p.poNo ?? '',
    category: p.category,
    description: p.description ?? '',
    poDate: p.poDate ?? '',
    contractAmount: p.contractAmount?.toFixed(2) ?? '',
    workStatus: p.workStatus ?? '',
    startDate: p.startDate ?? '',
    completionDate: p.completionDate ?? '',
    serviceReport: p.serviceReport ?? '',
    cocCow: p.cocCow ?? '',
    workUpdate: p.workUpdate ?? '',
  };
}

const orNull = <T extends string>(value: string): T | null => (value.trim() === '' ? null : (value.trim() as T));
const toAmount = (value: string): number | null => (value === '' ? null : Number(value));
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** A field-level error found while saving (e.g. a PO number used under another quotation) */
class FieldError extends Error {
  constructor(
    readonly field: keyof FormValues,
    message: string,
  ) {
    super(message);
  }
}

const notFoundMessage = (what: string, value: string) => `${value} doesn't exist yet. Pick ${what} from the list, or choose + Create “${value}”.`;

/** Links an existing quotation / PO, or creates one only if + Create was picked */
async function resolveReferences(
  v: FormValues,
  allowNew: { quotation: boolean; po: boolean },
): Promise<{ quotationId: number; poId: number | null }> {
  const quotationNo = v.quotationNo.trim();
  const found = await quotationsApi.list({ q: quotationNo, size: 50 });
  let quotation = found.content.find((q) => same(q.quotationNo, quotationNo));
  if (!quotation) {
    if (!allowNew.quotation) throw new FieldError('quotationNo', notFoundMessage('a quotation', quotationNo));
    quotation = await quotationsApi.create({ quotationNo });
  }

  const poNo = v.poNo.trim();
  if (!poNo) return { quotationId: quotation.id, poId: null };
  const pos = await quotationsApi.purchaseOrders(quotation.id);
  const existing = pos.find((po) => same(po.poNo, poNo));
  if (existing) return { quotationId: quotation.id, poId: existing.id };
  if (!allowNew.po) throw new FieldError('poNo', notFoundMessage('a PO/WO #', poNo));
  try {
    const created = await purchaseOrdersApi.create({ poNo, quotationId: quotation.id });
    return { quotationId: quotation.id, poId: created.id };
  } catch (e) {
    if (e instanceof ApiError && e.status === 409) {
      throw new FieldError('poNo', `${poNo} is already used under another quotation.`);
    }
    throw e;
  }
}

function toCreateRequest(v: FormValues, refs: { quotationId: number; poId: number | null }): CreateProjectRequest {
  return {
    quotationId: refs.quotationId,
    poId: refs.poId,
    category: v.category as Category,
    description: orNull(v.description),
    poDate: orNull(v.poDate),
    contractAmount: toAmount(v.contractAmount),
    workStatus: orNull<WorkStatus>(v.workStatus),
    startDate: orNull(v.startDate),
    completionDate: orNull(v.completionDate),
    serviceReport: orNull<ServiceReport>(v.serviceReport),
    cocCow: orNull<CocCow>(v.cocCow),
    workUpdate: orNull<WorkUpdate>(v.workUpdate),
  };
}

/** Only what changed. Emptied fields go in `clear` (PATCH treats null as "don't change"). */
function toPatchRequest(project: Project, v: FormValues, refs: { quotationId: number; poId: number | null }): UpdateProjectRequest {
  const request: UpdateProjectRequest = { version: project.version };
  const clear: ClearableField[] = [];
  if (refs.quotationId !== project.quotationId) request.quotationId = refs.quotationId;
  const fields: Array<[ClearableField | 'category', string | number | null, string | number | null]> = [
    ['poId', refs.poId, project.poId],
    ['category', v.category, project.category],
    ['description', orNull(v.description), project.description],
    ['poDate', orNull(v.poDate), project.poDate],
    ['contractAmount', toAmount(v.contractAmount), project.contractAmount],
    ['workStatus', orNull(v.workStatus), project.workStatus],
    ['startDate', orNull(v.startDate), project.startDate],
    ['completionDate', orNull(v.completionDate), project.completionDate],
    ['serviceReport', orNull(v.serviceReport), project.serviceReport],
    ['cocCow', orNull(v.cocCow), project.cocCow],
    ['workUpdate', orNull(v.workUpdate), project.workUpdate],
  ];
  for (const [key, next, current] of fields) {
    if (next === current) continue;
    if (next === null) {
      // Moving quotation already drops a PO that doesn't belong to it
      if (key !== 'category' && !(key === 'poId' && request.quotationId !== undefined)) clear.push(key);
    } else {
      (request as unknown as Record<string, unknown>)[key] = next;
    }
  }
  if (clear.length > 0) request.clear = clear;
  return request;
}

/** /projects/new and /projects/:id/edit (admin only, see the router). */
export function ProjectFormDrawer({ mode }: { mode: 'create' | 'edit' }) {
  const { id } = useParams();
  const projectId = Number(id);
  if (mode === 'edit' && !Number.isInteger(projectId)) throw new ApiError(404, `/projects/${id ?? ''}`, { status: 404 });

  const location = useLocation();
  const navigate = useNavigate();
  const project = useQuery({
    queryKey: projectKeys.detail(projectId),
    queryFn: () => projectsApi.get(projectId),
    enabled: mode === 'edit',
  });

  const closeTarget = { pathname: mode === 'edit' ? `/projects/${projectId}` : '/projects', search: location.search };
  const close = () => void navigate(closeTarget, { state: location.state });

  if (mode === 'edit') {
    if (!project.data) {
      return (
        <Drawer label="Edit project" mobileTitle="Edit project" onClose={close} header={<Skeleton className="h-8 w-3/4" />}>
          <div className="space-y-4 py-5">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-11 w-full" />
            ))}
          </div>
        </Drawer>
      );
    }
    // Archived projects are read-only
    if (project.data.archivedAt) return <Navigate to={closeTarget} state={location.state} replace />;
  }

  return <ProjectForm key={project.data?.id ?? 'new'} project={mode === 'edit' ? project.data : undefined} onClose={close} />;
}

const ALL_QUOTATIONS = { size: 500, sort: 'quotationNo,desc' };

function ProjectForm({ project, onClose }: { project: Project | undefined; onClose: () => void }) {
  const isEdit = project !== undefined;
  const qc = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const leaving = useRef(false);
  const prevWorkStatus = useRef(project?.workStatus && project.workStatus !== 'completed' ? project.workStatus : '');
  const [pendingWorkUpdate, setPendingWorkUpdate] = useState<string | null>(null);
  // "+ Create" picks: the typed number the user chose to create (only counts while it's still typed)
  const [createdQuotation, setCreatedQuotation] = useState<string | null>(null);
  const [createdPo, setCreatedPo] = useState<string | null>(null);
  // Rule 2: the completion date that picking another status just cleared (for Undo)
  const [clearedDate, setClearedDate] = useState<string | null>(null);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    watch,
    reset,
    setError,
    trigger,
    formState: { errors, isDirty },
  } = useForm<FormValues>({ resolver: zodResolver(schema), mode: 'onChange', defaultValues: toFormValues(project) });

  const quotationNo = watch('quotationNo');
  const poNo = watch('poNo');
  const workUpdate = watch('workUpdate');
  const fieldErrors = Object.entries(errors).filter(([key]) => key !== 'root') as Array<[keyof FormValues, { message?: string }]>;

  // Suggestions for the two typed reference fields
  const quotations = useQuery({ queryKey: quotationKeys.list(ALL_QUOTATIONS), queryFn: () => quotationsApi.list(ALL_QUOTATIONS), throwOnError: false });
  const matchedQuotation = quotations.data?.content.find((q) => same(q.quotationNo, quotationNo));
  const purchaseOrders = useQuery({
    queryKey: quotationKeys.purchaseOrders(matchedQuotation?.id ?? 0),
    queryFn: () => quotationsApi.purchaseOrders(matchedQuotation?.id ?? 0),
    enabled: matchedQuotation !== undefined,
    throwOnError: false,
  });
  const newQuotation = quotationNo.trim() !== '' && quotations.data !== undefined && !matchedQuotation;
  const newPo = poNo.trim() !== '' && (newQuotation || (purchaseOrders.data !== undefined && !purchaseOrders.data.some((po) => same(po.poNo, poNo))));
  const quotationCreated = createdQuotation !== null && same(createdQuotation, quotationNo);
  const poCreated = createdPo !== null && same(createdPo, poNo);

  const save = useMutation({
    mutationFn: async (v: FormValues) => {
      const refs = await resolveReferences(v, { quotation: quotationCreated, po: poCreated });
      return project ? projectsApi.update(project.id, toPatchRequest(project, v, refs)) : projectsApi.create(toCreateRequest(v, refs));
    },
    onSuccess: (saved) => {
      qc.setQueryData(projectKeys.detail(saved.id), saved);
      invalidateProjectData(qc);
      void qc.invalidateQueries({ queryKey: quotationKeys.all });
      void qc.invalidateQueries({ queryKey: purchaseOrderKeys.all });
      showToast({ message: isEdit ? `${saved.projectCode} saved` : `${saved.projectCode} created`, tone: 'success' });
      leaving.current = true;
      void navigate({ pathname: `/projects/${saved.id}`, search: location.search }, { replace: true, state: location.state });
    },
    onError: (e) => {
      if (e instanceof FieldError) {
        setError(e.field, { message: e.message }, { shouldFocus: true });
        return;
      }
      if (e instanceof ApiError && e.isStaleVersion && project) {
        // The global handler already showed the toast; load the latest and start over from it
        void projectsApi.get(project.id).then((fresh) => {
          qc.setQueryData(projectKeys.detail(fresh.id), fresh);
          reset(toFormValues(fresh));
        });
        return;
      }
      setError('root', { message: errorMessage(e) });
    },
  });

  // Unsaved changes: Cancel, ✕, Esc and browser Back all navigate, and this catches them
  const blocker = useBlocker(({ currentLocation, nextLocation }) => !leaving.current && isDirty && currentLocation.pathname !== nextLocation.pathname);

  const onSubmit = (v: FormValues) => {
    if (isEdit && !isDirty) {
      onClose();
      return;
    }
    // New numbers need an explicit "+ Create"
    if (newQuotation && !quotationCreated) {
      setError('quotationNo', { message: notFoundMessage('a quotation', v.quotationNo.trim()) }, { shouldFocus: true });
      return;
    }
    if (newPo && !poCreated) {
      setError('poNo', { message: notFoundMessage('a PO/WO #', v.poNo.trim()) }, { shouldFocus: true });
      return;
    }
    save.mutate(v);
  };

  const applyWorkUpdate = (next: string) => setValue('workUpdate', next, { shouldDirty: true, shouldValidate: true });

  // Rule 2 (strict): another status clears the completion date, with an Undo
  const onWorkStatusChange = (next: string) => {
    if (next !== 'completed') prevWorkStatus.current = next;
    const date = getValues('completionDate');
    if (next !== 'completed' && date !== '') {
      setClearedDate(date);
      setValue('completionDate', '', { shouldDirty: true, shouldValidate: true });
    } else {
      setClearedDate(null);
    }
  };
  const undoClearedDate = () => {
    if (clearedDate === null) return;
    setValue('completionDate', clearedDate, { shouldDirty: true, shouldValidate: true });
    setValue('workStatus', 'completed', { shouldDirty: true, shouldValidate: true });
    setClearedDate(null);
  };

  // Rule 2: a completion date sets Completed; clearing it puts the previous status back (or Ongoing)
  const onCompletionDateChange = (next: string) => {
    setClearedDate(null);
    const status = getValues('workStatus');
    if (ISO_DATE.test(next) && status !== 'completed') {
      prevWorkStatus.current = status;
      setValue('workStatus', 'completed', { shouldDirty: true, shouldValidate: true });
    } else if (next === '' && status === 'completed') {
      setValue('workStatus', prevWorkStatus.current || 'ongoing', { shouldDirty: true, shouldValidate: true });
    }
  };

  const errorCount = fieldErrors.length;

  return (
    <Drawer
      label={isEdit ? `Edit ${project.projectCode}` : 'New project'}
      mobileTitle={isEdit ? 'Edit project' : 'New project'}
      onClose={onClose}
      header={
        <DrawerTitle
          chips={
            isEdit ? (
              <>
                <CodePill>{project.projectCode}</CodePill>
                <Chip>{labelOf(CATEGORY, project.category)}</Chip>
                <span className="text-xs text-slate-400">Editing</span>
              </>
            ) : (
              <>
                <CodePill>New</CodePill>
                <span className="text-xs text-slate-400">Draft</span>
              </>
            )
          }
          title={isEdit ? project.description || 'Untitled project' : 'New project'}
        />
      }
      footer={
        <div className="flex items-center justify-between gap-3">
          <p className={errorCount > 0 ? 'text-sm font-medium text-red-600' : 'hidden text-xs text-slate-500 sm:block'} aria-live="polite">
            {errorCount > 0 ? `Fix ${errorCount} ${errorCount === 1 ? 'error' : 'errors'} to save` : 'Dates are shown as DD MMM YYYY'}
          </p>
          <div className="ml-auto flex items-center gap-2">
            <Button onClick={onClose} disabled={save.isPending}>
              Cancel
            </Button>
            <Button
              type="submit"
              form="project-form"
              variant="primary"
              className="shadow-brand"
              loading={save.isPending}
              disabled={errorCount > 0}
            >
              {isEdit ? 'Save changes' : 'Create project'}
            </Button>
          </div>
        </div>
      }
    >
      <form id="project-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-3 lg:space-y-0">
        {/* Mobile: a summary of what needs fixing, at the top */}
        {errorCount > 0 ? (
          <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 lg:hidden">
            <p className="font-semibold">Fix {errorCount === 1 ? 'this' : `these ${errorCount}`} before saving:</p>
            <ul className="mt-1 list-disc pl-5">
              {fieldErrors.map(([key, error]) => (
                <li key={key}>
                  <a href={`#${key}`} className="underline">
                    {LABELS[key]}
                  </a>
                  : {error.message}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
        {errors.root?.message ? (
          <Callout tone="danger" className="lg:mt-5">
            {errors.root.message}
          </Callout>
        ) : null}

        <DrawerSection title="References">
          <div className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2">
            <Field label="Project ID" htmlFor="projectCode" hint="Generated automatically">
              <Input id="projectCode" disabled value={project?.projectCode ?? ''} placeholder="Assigned on save" />
            </Field>
            <Field label="Category" htmlFor="category" error={errors.category?.message}>
              <Select id="category" options={CATEGORY} placeholder="Select category…" invalid={!!errors.category} {...register('category')} />
            </Field>

            <Field
              label="Quotation #"
              htmlFor="quotationNo"
              error={errors.quotationNo?.message}
              hint={
                !newQuotation
                  ? 'One quotation can cover several POs'
                  : quotationCreated
                    ? "New quotation: it's created when you save."
                    : 'Not found. Choose + Create in the list to add it.'
              }
            >
              <Controller
                control={control}
                name="quotationNo"
                render={({ field }) => (
                  <Combobox
                    id="quotationNo"
                    value={field.value}
                    onBlur={field.onBlur}
                    onChange={field.onChange}
                    options={quotations.data?.content.map((q) => q.quotationNo) ?? []}
                    onCreate={quotations.data ? setCreatedQuotation : undefined}
                    created={quotationCreated}
                    placeholder="QTN-2026-0000"
                    invalid={!!errors.quotationNo}
                  />
                )}
              />
            </Field>
            <Field
              label="PO/WO #"
              htmlFor="poNo"
              optional
              error={errors.poNo?.message}
              hint={
                !newPo
                  ? 'One PO can cover several projects'
                  : poCreated
                    ? "New PO/WO #: it's created when you save."
                    : 'Not found. Choose + Create in the list to add it.'
              }
            >
              <Controller
                control={control}
                name="poNo"
                render={({ field }) => (
                  <Combobox
                    id="poNo"
                    value={field.value}
                    onBlur={field.onBlur}
                    onChange={field.onChange}
                    options={purchaseOrders.data?.map((po) => po.poNo) ?? []}
                    onCreate={newQuotation || purchaseOrders.data ? setCreatedPo : undefined}
                    created={poCreated}
                    placeholder="Leave blank if it hasn't arrived"
                    invalid={!!errors.poNo}
                  />
                )}
              />
            </Field>

            <Field label="PO/WO description" htmlFor="description" className="sm:col-span-2">
              <Textarea id="description" placeholder="Describe the scope of work" {...register('description')} />
            </Field>

            <Field label="PO/WO date created" htmlFor="poDate" error={errors.poDate?.message}>
              <Controller
                control={control}
                name="poDate"
                render={({ field }) => <DateInput id="poDate" value={field.value} onChange={field.onChange} onBlur={field.onBlur} invalid={!!errors.poDate} />}
              />
            </Field>

            <Field label="Contract amount" htmlFor="contractAmount" optional error={errors.contractAmount?.message}>
              <Controller
                control={control}
                name="contractAmount"
                render={({ field }) => (
                  <AmountInput id="contractAmount" value={field.value} onChange={field.onChange} onBlur={field.onBlur} invalid={!!errors.contractAmount} />
                )}
              />
            </Field>
          </div>
        </DrawerSection>

        <DrawerSection title="Schedule & work">
          <div className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2">
            <Field
              label="Work status"
              htmlFor="workStatus"
              error={errors.workStatus?.message}
              hint={RULE_2_HINT}
              className="sm:col-span-2"
            >
              <Select
                id="workStatus"
                options={WORK_STATUS}
                placeholder="Select work status…"
                invalid={!!errors.workStatus}
                {...register('workStatus', {
                  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => onWorkStatusChange(e.target.value),
                })}
              />
            </Field>
            <Field label="Start date" htmlFor="startDate" error={errors.startDate?.message}>
              <Controller
                control={control}
                name="startDate"
                render={({ field }) => (
                  <DateInput
                    id="startDate"
                    value={field.value}
                    onChange={(v) => {
                      field.onChange(v);
                      // Rule 1 depends on both dates: re-check the completion date too
                      if (getValues('completionDate')) void trigger('completionDate');
                    }}
                    onBlur={field.onBlur}
                    invalid={!!errors.startDate}
                  />
                )}
              />
            </Field>
            <Field
              label="Completion date"
              htmlFor="completionDate"
              error={errors.completionDate?.message}
              hint={
                clearedDate ? (
                  <>
                    Cleared ({formatDate(clearedDate)}) since it's no longer Completed.{' '}
                    <button type="button" className="font-semibold text-brand-600 hover:underline" onClick={undoClearedDate}>
                      Undo
                    </button>
                  </>
                ) : (
                  'Clear it to revert Work status.'
                )
              }
            >
              <Controller
                control={control}
                name="completionDate"
                render={({ field }) => (
                  <DateInput
                    id="completionDate"
                    value={field.value}
                    onChange={(v) => {
                      field.onChange(v);
                      onCompletionDateChange(v);
                    }}
                    onBlur={field.onBlur}
                    invalid={!!errors.completionDate}
                  />
                )}
              />
            </Field>
          </div>
        </DrawerSection>

        <DrawerSection title="Documents & billing">
          <div className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2">
            <Field label="Service report" htmlFor="serviceReport">
              <Select id="serviceReport" options={SERVICE_REPORT} placeholder="Select…" {...register('serviceReport')} />
            </Field>
            <Field label="COC/COW" htmlFor="cocCow">
              <Select id="cocCow" options={COC_COW} placeholder="Select…" {...register('cocCow')} />
            </Field>
            <Field
              label="Work updates"
              htmlFor="workUpdate"
              hint={workUpdate === 'cancelled' ? CANCELLED_HINT : 'OK for billing means it can be submitted to the client.'}
            >
              <Controller
                control={control}
                name="workUpdate"
                render={({ field }) => (
                  <Select
                    id="workUpdate"
                    options={WORK_UPDATE}
                    placeholder="Select…"
                    value={field.value}
                    onBlur={field.onBlur}
                    onChange={(e) => {
                      const next = e.target.value;
                      // Rule 5: warn first when a submitted project leaves OK for billing
                      if (isEdit && needsWorkUpdateWarning(field.value as WorkUpdate | '', next as WorkUpdate | '', project.statusToClient)) {
                        setPendingWorkUpdate(next);
                      } else {
                        applyWorkUpdate(next);
                      }
                    }}
                  />
                )}
              />
            </Field>
            {/* Read-only: it follows the buttons in the project details (submit, client's reply, invoice) */}
            <div>
              <p className="mb-1.5 text-sm font-medium text-ink">Status to client</p>
              <div className="flex h-11 items-center">
                <StatusBadge options={STATUS_TO_CLIENT} value={project?.statusToClient ?? null} empty="Not submitted" />
              </div>
              <p className="mt-1.5 text-[13px] text-slate-500">Changes when you submit or record the client's reply in the project details.</p>
            </div>
          </div>
        </DrawerSection>
      </form>

      <Dialog
        open={pendingWorkUpdate !== null}
        onClose={() => setPendingWorkUpdate(null)}
        role="alertdialog"
        title="Change Work updates?"
        description={workUpdateWarningText(project?.statusToClient, (pendingWorkUpdate ?? '') as WorkUpdate | '')}
        footer={
          <>
            <Button onClick={() => setPendingWorkUpdate(null)}>Cancel</Button>
            <Button
              variant="danger"
              onClick={() => {
                if (pendingWorkUpdate !== null) applyWorkUpdate(pendingWorkUpdate);
                setPendingWorkUpdate(null);
              }}
            >
              Change to {labelOf(WORK_UPDATE, (pendingWorkUpdate || null) as WorkUpdate | null, 'empty')}
            </Button>
          </>
        }
      />

      <Dialog
        open={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        role="alertdialog"
        title="Discard your changes?"
        description="You have unsaved changes to this project. If you leave now, they'll be lost."
        footer={
          <>
            <Button onClick={() => blocker.reset?.()}>Keep editing</Button>
            <Button variant="danger" onClick={() => blocker.proceed?.()}>
              Discard
            </Button>
          </>
        }
      />
    </Drawer>
  );
}
