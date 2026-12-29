import { BellOff, BellRing, Check, ExternalLink, Eye, EyeOff } from 'lucide-react';
import { formatCountdown, getUrgencyGroup } from '../../lib/reminders';
import type { Assignment } from '../../types/assignment';

interface AssignmentCardProps {
  assignment: Assignment;
  onToggleMute: (id: string) => void;
  onToggleIgnore: (id: string) => void;
}

export function AssignmentCard({
  assignment,
  onToggleMute,
  onToggleIgnore,
}: AssignmentCardProps) {
  const urgency = getUrgencyGroup(assignment);
  const isSubmitted = assignment.submissionStatus === 'submitted';
  const isDraft = assignment.submissionStatus === 'draft';
  const isOverdue = urgency === 'overdue';
  const isToday = urgency === 'due_today';

  const dueText = new Date(assignment.dueAt).toLocaleString([], {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <div
      className={`group flex items-center gap-3.5 px-5 py-3.5 hover:bg-[#F2F6FC] dark:hover:bg-[#282A2C] transition-colors ${
        assignment.muted ? 'opacity-45' : ''
      }`}
    >
      {/* Subtle status indicator */}
      <div className="shrink-0 flex items-center justify-center w-5 h-5">
        {isSubmitted ? (
          <span className="w-4.5 h-4.5 rounded-full bg-[#E6F4EA] dark:bg-[#1E3A2A] text-[#188038] dark:text-[#81C995] flex items-center justify-center">
            <Check className="w-3 h-3 stroke-[2.5]" />
          </span>
        ) : (
          <span
            className={`w-2 h-2 rounded-full ${
              isOverdue
                ? 'bg-[#D93025] dark:bg-[#F28B82]'
                : isDraft || isToday
                ? 'bg-[#E37400] dark:bg-[#FDD663]'
                : 'bg-[#BDC1C6] dark:bg-[#5F6368]'
            }`}
            title={
              isDraft
                ? 'Draft (not submitted)'
                : assignment.submissionStatus === 'unknown'
                ? 'Status unknown'
                : 'Not submitted'
            }
          />
        )}
      </div>

      {/* Main content */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <a
            href={assignment.url}
            target="_blank"
            rel="noreferrer"
            className={`text-[14px] font-medium truncate hover:text-[#0B57D0] dark:hover:text-[#A8C7FA] transition-colors ${
              isSubmitted
                ? 'text-[#5F6368] dark:text-[#9AA0A6]'
                : 'text-[#1F1F1F] dark:text-[#E3E3E3]'
            }`}
          >
            {assignment.title}
          </a>
          <ExternalLink className="w-3 h-3 text-[#5F6368] dark:text-[#9AA0A6] opacity-0 group-hover:opacity-75 transition-opacity shrink-0" />
        </div>

        <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] truncate mt-0.5">
          {assignment.courseName}
          {isDraft && ' · Draft'}
          {assignment.submissionStatus === 'unknown' && ' · Status unknown'}
          {assignment.muted && ' · Muted'}
        </p>
      </div>

      {/* Right side: due date + quiet mute action */}
      <div className="shrink-0 flex items-center gap-3">
        <div className="text-right">
          {!isSubmitted && (
            <p
              className={`text-xs font-medium tabular-nums ${
                isOverdue
                  ? 'text-[#D93025] dark:text-[#F28B82]'
                  : isToday
                  ? 'text-[#B06000] dark:text-[#FDD663]'
                  : 'text-[#1F1F1F] dark:text-[#E3E3E3]'
              }`}
            >
              {formatCountdown(assignment.dueAt)}
            </p>
          )}
          <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] tabular-nums">
            {dueText}
          </p>
        </div>

        <div className="flex items-center gap-1">
          {!assignment.ignored && (
            <button
              type="button"
              onClick={() => onToggleMute(assignment.id)}
              title={assignment.muted ? 'Unmute reminders' : 'Mute reminders'}
              className="p-2 rounded-full text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#1F1F1F] dark:hover:text-[#E3E3E3] hover:bg-[#E1E5EA] dark:hover:bg-[#333537] opacity-65 group-hover:opacity-100 transition-all cursor-pointer"
            >
              {assignment.muted ? (
                <BellOff className="w-3.5 h-3.5" />
              ) : (
                <BellRing className="w-3.5 h-3.5" />
              )}
            </button>
          )}

          {assignment.ignored ? (
            <button
              type="button"
              onClick={() => onToggleIgnore(assignment.id)}
              title="Restore assignment to dashboard"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-[#E9EEF6] dark:bg-[#282A2C] text-[#0B57D0] dark:text-[#A8C7FA] hover:bg-[#DCE4F0] dark:hover:bg-[#333537] transition-colors cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              Restore
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onToggleIgnore(assignment.id)}
              title="Ignore assignment (e.g. submission for another class)"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#1F1F1F] dark:hover:text-[#E3E3E3] hover:bg-[#E1E5EA] dark:hover:bg-[#333537] opacity-65 group-hover:opacity-100 transition-all cursor-pointer"
            >
              <EyeOff className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ignore</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
