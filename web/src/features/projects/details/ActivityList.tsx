import { faArrowRight } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { errorMessage } from '@/api/errors';
import { projectKeys, projectsApi } from '@/api/projects';
import { Avatar, Skeleton } from '@/components/Misc';
import { formatRelative } from '@/lib/dates';

import { describeActivity } from '../activity';

const FIRST = { size: 5 };
const ALL = { size: 500 };

/** Newest 5 entries, then "Show all activity" loads the rest. Field changes show old → new. */
export function ActivityList({ projectId }: { projectId: number }) {
  const [showAll, setShowAll] = useState(false);
  const params = showAll ? ALL : FIRST;
  const activity = useQuery({
    queryKey: projectKeys.activity(projectId, params),
    queryFn: () => projectsApi.activity(projectId, params),
    throwOnError: false,
  });

  if (activity.isPending) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }
  if (activity.isError) {
    return (
      <p className="text-sm text-slate-600">
        {errorMessage(activity.error)}{' '}
        <button type="button" className="font-medium text-brand-700 hover:underline" onClick={() => void activity.refetch()}>
          Try again
        </button>
      </p>
    );
  }

  const { content, page } = activity.data;
  return (
    <div>
      <ol className="space-y-3">
        {content.map((a) => {
          const text = describeActivity(a);
          const who = a.userName ?? 'System';
          return (
            <li key={a.id} className="flex gap-3">
              <Avatar name={who} size="sm" />
              <div className="min-w-0 text-sm">
                <p className="text-slate-800">
                  <span className="font-medium text-slate-900">{who}</span> {text.action}
                </p>
                {text.change ? (
                  <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-slate-600">
                    <span className="line-through decoration-slate-400">{text.change.from}</span>
                    <FontAwesomeIcon icon={faArrowRight} className="text-xs text-slate-400" aria-label="changed to" />
                    <span className="font-medium text-slate-800">{text.change.to}</span>
                  </p>
                ) : null}
                <p className="mt-0.5 text-xs text-slate-500">{formatRelative(a.createdAt)}</p>
              </div>
            </li>
          );
        })}
      </ol>
      {!showAll && page.totalElements > content.length ? (
        <button type="button" onClick={() => setShowAll(true)} className="mt-4 text-sm font-medium text-brand-700 hover:underline">
          Show all activity ({page.totalElements})
        </button>
      ) : null}
    </div>
  );
}
