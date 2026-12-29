import { CalendarDays, CalendarRange, ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button, Card, Tabs, Tooltip } from '../../components/ui';
import { sanitizeSceleUrl } from '../../lib/moodleParser';
import type { Assignment } from '../../types/assignment';

interface CalendarViewProps {
  assignments: Assignment[];
}

type CalendarMode = 'month' | 'week';

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function CalendarView({ assignments }: CalendarViewProps) {
  const [mode, setMode] = useState<CalendarMode>('month');
  const [cursor, setCursor] = useState(() => new Date());

  const byDate = useMemo(() => {
    const map = new Map<string, Assignment[]>();
    for (const a of assignments) {
      const key = toDateKey(new Date(a.dueAt));
      const list = map.get(key) ?? [];
      list.push(a);
      map.set(key, list);
    }
    return map;
  }, [assignments]);

  const days = useMemo(() => {
    const list: Date[] = [];
    if (mode === 'month') {
      const year = cursor.getFullYear();
      const month = cursor.getMonth();
      const firstDay = new Date(year, month, 1);
      const startOffset = firstDay.getDay();
      const start = new Date(year, month, 1 - startOffset);
      for (let i = 0; i < 42; i++) {
        list.push(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
      }
    } else {
      const start = new Date(cursor);
      start.setDate(cursor.getDate() - cursor.getDay());
      for (let i = 0; i < 7; i++) {
        list.push(new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
      }
    }
    return list;
  }, [cursor, mode]);

  const navigate = (dir: -1 | 1) => {
    const next = new Date(cursor);
    if (mode === 'month') {
      next.setMonth(cursor.getMonth() + dir);
    } else {
      next.setDate(cursor.getDate() + dir * 7);
    }
    setCursor(next);
  };

  const todayKey = toDateKey(new Date());
  const headerLabel =
    mode === 'month'
      ? cursor.toLocaleDateString([], { month: 'long', year: 'numeric' })
      : `Week of ${days[0]?.toLocaleDateString([], { month: 'short', day: 'numeric' })}`;

  return (
    <Card padded={false}>
      {/* Calendar Header */}
      <div className="p-4 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-default)]">
        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={() => setCursor(new Date())}>
            Today
          </Button>
          <div className="flex items-center gap-1">
            <Tooltip content={mode === 'month' ? 'Previous month' : 'Previous week'}>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => navigate(-1)}
                aria-label={mode === 'month' ? 'Previous month' : 'Previous week'}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
            </Tooltip>
            <Tooltip content={mode === 'month' ? 'Next month' : 'Next week'}>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => navigate(1)}
                aria-label={mode === 'month' ? 'Next month' : 'Next week'}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </Tooltip>
          </div>
          <h2 className="text-[16px] font-semibold leading-[1.3] text-[var(--text-primary)] ml-2">
            {headerLabel}
          </h2>
        </div>

        <Tabs
          ariaLabel="Calendar range"
          value={mode}
          onChange={setMode}
          items={[
            { value: 'month', label: 'Month', icon: <CalendarDays className="w-4 h-4" /> },
            { value: 'week', label: 'Week', icon: <CalendarRange className="w-4 h-4" /> },
          ]}
        />
      </div>

      {/* Day labels */}
      <div className="grid grid-cols-7 border-b border-[var(--border-default)] bg-[var(--bg-subtle)] text-center text-[12px] font-medium leading-[1.3] text-[var(--text-secondary)]">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <div key={d} className="py-2">
            {d}
          </div>
        ))}
      </div>

      {/* Calendar cells */}
      <div className="grid grid-cols-7 divide-x divide-y divide-[var(--border-default)]">
        {days.map((day) => {
          const key = toDateKey(day);
          const items = byDate.get(key) ?? [];
          const isCurrentMonth = day.getMonth() === cursor.getMonth();
          const isToday = key === todayKey;

          return (
            <div
              key={key}
              className={`min-h-[96px] p-2 flex flex-col gap-2 ${
                mode === 'month' && !isCurrentMonth ? 'opacity-40' : ''
              }`}
            >
              <span
                className={`w-6 h-6 rounded-[var(--radius-pill)] inline-flex items-center justify-center text-[12px] font-medium tabular-nums ${
                  isToday
                    ? 'bg-[var(--accent)] text-[var(--text-inverse)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                {day.getDate()}
              </span>

              <div className="space-y-1 overflow-y-auto max-h-[68px]">
                {items.map((a) => {
                  const isSub = a.submissionStatus === 'submitted';
                  const isOverdue = !isSub && a.dueAt < Date.now();
                  return (
                    <a
                      key={a.id}
                      href={sanitizeSceleUrl(a.url) ?? undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`${a.courseName}: ${a.title}`}
                      className="flex items-center gap-1 px-1 py-1 rounded-[var(--radius-sm)] text-[12px] leading-[1.3] hover:bg-[var(--bg-subtle)] transition-colors duration-150"
                    >
                      <span
                        className={`w-2 h-2 rounded-[var(--radius-pill)] shrink-0 ${
                          isSub
                            ? 'bg-[var(--success)]'
                            : isOverdue
                              ? 'bg-[var(--danger)]'
                              : 'bg-[var(--accent)]'
                        }`}
                      />
                      <span
                        className={`truncate ${
                          isSub ? 'text-[var(--text-muted)]' : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {a.title}
                      </span>
                    </a>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
