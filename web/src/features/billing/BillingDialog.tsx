import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { billingApi, billingKeys, type BillingRecord, type BillingRecordRequest } from '@/api/billing';
import { errorMessage } from '@/api/errors';
import { ApiError } from '@/api/http';
import { projectKeys, projectsApi, type Project } from '@/api/projects';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { Dialog } from '@/components/Dialog';
import { Field, Input, Select } from '@/components/Form';
import { invalidateProjectData } from '@/features/projects/actions';
import { invoicingNeedsOkForBilling } from '@/features/projects/rules';
import { cn } from '@/lib/cn';
import { BILLING_STATUS, type BillingStatus } from '@/lib/enums';
import { showToast } from '@/lib/toast';

const schema = z
  .object({
    projectId: z.string(),
    invoiceNo: z.string(),
    invoiceDate: z.string(),
    collectedDate: z.string(),
    status: z.enum(['ongoing', 'invoicing', 'collection_done']),
  })
  .superRefine((v, ctx) => {
    if (v.invoiceNo.trim() && !v.invoiceDate) ctx.addIssue({ code: 'custom', path: ['invoiceDate'], message: 'Add the invoice date.' });
    if (v.invoiceDate && !v.invoiceNo.trim()) ctx.addIssue({ code: 'custom', path: ['invoiceNo'], message: 'Add the invoice #.' });
    if (v.collectedDate && !v.invoiceNo.trim()) ctx.addIssue({ code: 'custom', path: ['collectedDate'], message: 'Add the invoice # first.' });
  });
type Values = z.infer<typeof schema>;

/** Invoice # → Invoicing, collected date → Collection done */
function autoStatus(invoiceNo: string, collectedDate: string): BillingStatus {
  if (collectedDate) return 'collection_done';
  if (invoiceNo.trim()) return 'invoicing';
  return 'ongoing';
}

/** Add or edit a billing record; status follows what's typed but can be changed */
export function BillingDialog({
  record,
  project: fixedProject,
  focus,
  onClose,
}: {
  record: BillingRecord | null;
  /** Add a record for this project (no project picker) */
  project?: Project;
  focus?: 'invoiceNo' | 'collectedDate';
  onClose: () => void;
}) {
  const isEdit = record !== null;
  const qc = useQueryClient();
  const [removing, setRemoving] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    getValues,
    setError,
    setFocus,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: 'onChange',
    defaultValues: {
      projectId: record ? String(record.projectId) : fixedProject ? String(fixedProject.id) : '',
      invoiceNo: record?.invoiceNo ?? '',
      invoiceDate: record?.invoiceDate ?? '',
      collectedDate: record?.collectedDate ?? '',
      status: record?.status ?? 'ongoing',
    },
  });

  // After the dialog's own focus handling
  useEffect(() => {
    if (!focus) return;
    const t = setTimeout(() => setFocus(focus), 50);
    return () => clearTimeout(t);
  }, [focus, setFocus]);

  const projectId = watch('projectId');
  const status = watch('status');
  const invoiceNo = watch('invoiceNo');

  const billable = useQuery({
    queryKey: billingKeys.billableProjects(),
    queryFn: billingApi.billableProjects,
    enabled: !isEdit && !fixedProject,
    throwOnError: false,
  });
  // Rule 3 needs the project's Work updates
  const project = useQuery({
    queryKey: projectKeys.detail(Number(projectId)),
    queryFn: () => projectsApi.get(Number(projectId)),
    enabled: projectId !== '',
    throwOnError: false,
  });
  const okForBillingError = status !== 'ongoing' && project.data ? invoicingNeedsOkForBilling(project.data.workUpdate) : null;

  const save = useMutation({
    mutationFn: (v: Values) => {
      const body: BillingRecordRequest = {
        invoiceNo: v.invoiceNo.trim() || null,
        invoiceDate: v.invoiceDate || null,
        collectedDate: v.collectedDate || null,
        status: v.status,
      };
      return record ? billingApi.update(record.id, body) : billingApi.create({ ...body, projectId: Number(v.projectId) });
    },
    onSuccess: (saved) => {
      invalidateProjectData(qc);
      showToast({ message: `${saved.projectCode}: billing ${isEdit ? 'saved' : 'record added'}`, tone: 'success' });
      onClose();
    },
    onError: (e) => {
      if (e instanceof ApiError && e.status === 409 && /invoice number/i.test(e.message)) {
        setError('invoiceNo', { message: e.message });
      } else {
        setError('root', { message: errorMessage(e) });
      }
    },
  });

  const remove = async () => {
    if (!record) return;
    await billingApi.remove(record.id);
    invalidateProjectData(qc);
    showToast({ message: `${record.projectCode}: billing record removed` });
    onClose();
  };

  const onSubmit = (v: Values) => {
    if (!isEdit && !v.projectId) {
      setError('projectId', { message: 'Choose a project.' });
      return;
    }
    if (okForBillingError) return;
    save.mutate(v);
  };

  const hasErrors = Object.keys(errors).some((k) => k !== 'root') || okForBillingError !== null;

  return (
    <>
      <Dialog
        open={!removing}
        onClose={onClose}
        dismissible={!save.isPending}
        size="lg"
        title={isEdit ? `Billing · ${record.projectCode}` : fixedProject ? `Add invoice · ${fixedProject.projectCode}` : 'Add billing record'}
        description={
          isEdit
            ? (record.projectDescription ?? undefined)
            : fixedProject
              ? (fixedProject.description ?? undefined)
              : 'Only projects without a billing record are listed.'
        }
        footer={
          <>
            {isEdit ? (
              <Button variant="danger-ghost" className="lg:mr-auto" onClick={() => setRemoving(true)} disabled={save.isPending}>
                Remove record
              </Button>
            ) : null}
            <Button onClick={onClose} disabled={save.isPending}>
              Cancel
            </Button>
            <Button type="submit" form="billing-form" variant="primary" loading={save.isPending} disabled={hasErrors}>
              {isEdit ? 'Save' : 'Add record'}
            </Button>
          </>
        }
      >
        <form id="billing-form" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
          {errors.root?.message ? (
            <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {errors.root.message}
            </p>
          ) : null}

          {!isEdit && !fixedProject ? (
            <Field label="Project" htmlFor="billing-project" required error={errors.projectId?.message}>
              <Select id="billing-project" invalid={!!errors.projectId} {...register('projectId')}>
                <option value="">{billable.isPending ? 'Loading…' : billable.data?.length === 0 ? 'Every project already has a record' : 'Choose a project'}</option>
                {billable.data?.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.projectCode} · {p.description ?? ''}
                  </option>
                ))}
              </Select>
            </Field>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <fieldset className="space-y-3 rounded-lg border border-slate-200 p-3">
              <legend className="px-1 text-sm font-semibold text-slate-900">Invoicing</legend>
              <Field label="Invoice #" htmlFor="invoiceNo" error={errors.invoiceNo?.message}>
                <Input
                  id="invoiceNo"
                  invalid={!!errors.invoiceNo}
                  placeholder="e.g. INV-2026-0331"
                  {...register('invoiceNo', {
                    deps: ['invoiceDate', 'collectedDate'],
                    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
                      setValue('status', autoStatus(e.target.value, getValues('collectedDate')), { shouldValidate: true }),
                  })}
                />
              </Field>
              <Field label="Invoice date" htmlFor="invoiceDate" error={errors.invoiceDate?.message}>
                <Input id="invoiceDate" type="date" invalid={!!errors.invoiceDate} {...register('invoiceDate', { deps: ['invoiceNo'] })} />
              </Field>
            </fieldset>

            <fieldset className="space-y-3 rounded-lg border border-slate-200 p-3">
              <legend className="px-1 text-sm font-semibold text-slate-900">Collection</legend>
              <Field label="Invoice #" htmlFor="collectionInvoiceNo" hint="Same invoice as Invoicing.">
                <Input id="collectionInvoiceNo" disabled value={invoiceNo} placeholder="—" />
              </Field>
              <Field label="Collected date" htmlFor="collectedDate" error={errors.collectedDate?.message}>
                <Input
                  id="collectedDate"
                  type="date"
                  invalid={!!errors.collectedDate}
                  {...register('collectedDate', {
                    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
                      setValue('status', autoStatus(getValues('invoiceNo'), e.target.value), { shouldValidate: true }),
                  })}
                />
              </Field>
            </fieldset>
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-medium text-slate-800">Status</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {BILLING_STATUS.map((option) => (
                <label
                  key={option.value}
                  className={cn(
                    'flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm',
                    status === option.value ? 'border-brand-500 bg-brand-50 ring-1 ring-brand-500' : 'border-slate-300 hover:bg-slate-50',
                  )}
                >
                  <input type="radio" value={option.value} className="accent-brand-600" {...register('status')} />
                  {option.label}
                </label>
              ))}
            </div>
            {okForBillingError ? (
              <p className="mt-2 text-sm text-rose-700" role="alert">
                {okForBillingError}
              </p>
            ) : (
              <p className="mt-2 text-sm text-slate-500">Set automatically from what you type. You can still pick it yourself.</p>
            )}
          </fieldset>
        </form>
      </Dialog>

      <ConfirmDialog
        open={removing}
        onClose={() => setRemoving(false)}
        title={`Remove the billing record for ${record?.projectCode ?? ''}?`}
        description="The invoice and collection details are removed and the project's billing status goes back to Ongoing."
        confirmLabel="Remove record"
        tone="danger"
        onConfirm={remove}
      />
    </>
  );
}
