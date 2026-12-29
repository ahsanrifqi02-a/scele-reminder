import { BellOff, BellRing, Check, ExternalLink, Eye, EyeOff } from 'lucide-react';
import { Badge, Button, Tooltip } from '../../components/ui';
import { sanitizeSceleUrl } from '../../lib/moodleParser';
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
      className={`group p-4 flex items-center justify-between gap-4 hover:bg-[var(--bg-subtle)] transition-colors duration-150 ${
        assignment.muted ? 'opacity-55' : ''
      }`}
    >
      {/* Left: status indicator + title + course */}
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <div className="shrink-0 flex items-center justify-center w-5 h-5 mt-0.5">
          {isSubmitted ? (
            <span
              className="w-5 h-5 rounded-[var(--radius-pill)] bg-[var(--success-soft)] text-[var(--success)] flex items-center justify-center"
              aria-label="Submitted"
            >
              <Check className="w-4 h-4" />
            </span>
          ) : (
            <span
              className={`w-2 h-2 rounded-[var(--radius-pill)] ${
                isOverdue
                  ? 'bg-[var(--danger)]'
                  : isDraft || isToday
                    ? 'bg-[var(--warning)]'
                    : 'bg-[var(--border-strong)]'
              }`}
              aria-label={
                isDraft
                  ? 'Draft not submitted'
                  : assignment.submissionStatus === 'unknown'
                    ? 'Status unknown'
                    : 'Not submitted'
              }
            />
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex items-center gap-2 min-w-0">
            <a
              href={sanitizeSceleUrl(assignment.url) ?? undefined}
              target="_blank"
              rel="noopener noreferrer"
              className={`text-[14px] font-medium leading-[1.3] truncate hover:text-[var(--accent)] transition-colors duration-150 ${
                isSubmitted ? 'text-[var(--text-secondary)]' : 'text-[var(--text-primary)]'
              }`}
            >
              {assignment.title}
            </a>
            <ExternalLink className="w-4 h-4 text-[var(--text-muted)] opacity-0 group-hover:opacity-100 transition-opacity duration-150 shrink-0" />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[12px] leading-[1.5] text-[var(--text-muted)] truncate">
              {assignment.courseName}
            </p>
            {isDraft && <Badge tone="warning">Draft</Badge>}
            {assignment.submissionStatus === 'unknown' && (
              <Badge tone="neutral">Status unknown</Badge>
            )}
            {assignment.muted && <Badge tone="neutral">Muted</Badge>}
          </div>
        </div>
      </div>

      {/* Right: deadline + actions */}
      <div className="shrink-0 flex items-center gap-3">
        <div className="text-right space-y-1">
          {!isSubmitted && (
            <p
              className={`text-[12px] font-medium leading-[1.3] tabular-nums ${
                isOverdue
                  ? 'text-[var(--danger-text)]'
                  : isToday
                    ? 'text-[var(--warning-text)]'
                    : 'text-[var(--text-primary)]'
              }`}
            >
              {formatCountdown(assignment.dueAt)}
            </p>
          )}
          <p className="text-[12px] leading-[1.3] text-[var(--text-muted)] tabular-nums">
            {dueText}
          </p>
        </div>

        <div className="flex items-center gap-1">
          {!assignment.ignored && (
            <Tooltip
              content={assignment.muted ? 'Unmute reminders' : 'Mute reminders'}
              align="right"
            >
              <Button
                variant="ghost"
                size="icon"
                onClick={() => onToggleMute(assignment.id)}
                aria-label={
                  assignment.muted
                    ? `Unmute reminders for ${assignment.title}`
                    : `Mute reminders for ${assignment.title}`
                }
              >
                {assignment.muted ? (
                  <BellOff className="w-4 h-4" />
                ) : (
                  <BellRing className="w-4 h-4" />
                )}
              </Button>
            </Tooltip>
          )}

          {assignment.ignored ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onToggleIgnore(assignment.id)}
            >
              <Eye className="w-4 h-4" />
              Restore
            </Button>
          ) : (
            <Tooltip content="Ignore assignment (e.g. another class)" align="right">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onToggleIgnore(assignment.id)}
                aria-label={`Ignore ${assignment.title}`}
              >
                <EyeOff className="w-4 h-4" />
                <span className="hidden sm:inline">Ignore</span>
              </Button>
            </Tooltip>
          )}
        </div>
      </div>
    </div>
  );
}
