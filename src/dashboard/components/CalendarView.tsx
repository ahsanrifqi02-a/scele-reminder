import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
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
    <div className="bg-white dark:bg-[#1E1F20] rounded-3xl overflow-hidden border border-[#E0E3E7] dark:border-[#2E3033]">
      <div className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 border-b border-[#E0E3E7] dark:border-[#2E3033]">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setCursor(new Date())}
            className="mr-2 px-3.5 py-1.5 text-xs font-medium rounded-full border border-[#DADCE0] dark:border-[#3C4043] text-[#1F1F1F] dark:text-[#E3E3E3] hover:bg-[#F1F3F4] dark:hover:bg-[#282A2C] transition-colors cursor-pointer"
          >
            Today
          </button>
          <button
            onClick={() => navigate(-1)}
            className="p-1.5 rounded-full text-[#444746] dark:text-[#C4C7C5] hover:bg-[#F1F3F4] dark:hover:bg-[#282A2C] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={() => navigate(1)}
            className="p-1.5 rounded-full text-[#444746] dark:text-[#C4C7C5] hover:bg-[#F1F3F4] dark:hover:bg-[#282A2C] cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <h2 className="font-google-display text-[16px] font-medium ml-2">
            {headerLabel}
          </h2>
        </div>

        <div className="inline-flex rounded-full bg-[#E9EEF6] dark:bg-[#282A2C] p-0.5 text-xs">
          <button
            onClick={() => setMode('month')}
            className={`px-3.5 py-1 rounded-full font-medium transition-colors cursor-pointer ${
              mode === 'month'
                ? 'bg-[#C2E7FF] dark:bg-[#004A77] text-[#001D35] dark:text-[#C2E7FF]'
                : 'text-[#444746] dark:text-[#C4C7C5]'
            }`}
          >
            Month
          </button>
          <button
            onClick={() => setMode('week')}
            className={`px-3.5 py-1 rounded-full font-medium transition-colors cursor-pointer ${
              mode === 'week'
                ? 'bg-[#C2E7FF] dark:bg-[#004A77] text-[#001D35] dark:text-[#C2E7FF]'
                : 'text-[#444746] dark:text-[#C4C7C5]'
            }`}
          >
            Week
          </button>
        </div>
      </div>

      {/* Day labels */}
      <div className="grid grid-cols-7 border-b border-[#E0E3E7] dark:border-[#2E3033] text-center text-[11px] font-medium text-[#5F6368] dark:text-[#9AA0A6] uppercase tracking-wider">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
          <div key={d} className="py-2">
            {d}
          </div>
        ))}
      </div>

      {/* Calendar cells */}
      <div className="grid grid-cols-7 divide-x divide-y divide-[#ECEFF1] dark:divide-[#2E3033]">
        {days.map((day) => {
          const key = toDateKey(day);
          const items = byDate.get(key) ?? [];
          const isCurrentMonth = day.getMonth() === cursor.getMonth();
          const isToday = key === todayKey;

          return (
            <div
              key={key}
              className={`min-h-[96px] p-2 flex flex-col gap-1.5 ${
                mode === 'month' && !isCurrentMonth ? 'opacity-35' : ''
              }`}
            >
              <span
                className={`w-6 h-6 rounded-full inline-flex items-center justify-center text-[11px] font-medium tabular-nums ${
                  isToday
                    ? 'bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#062E6F]'
                    : 'text-[#5F6368] dark:text-[#9AA0A6]'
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
                      href={a.url}
                      target="_blank"
                      rel="noreferrer"
                      title={`${a.courseName}: ${a.title}`}
                      className="flex items-center gap-1.5 px-1.5 py-0.5 rounded-md text-[11px] hover:bg-[#F2F6FC] dark:hover:bg-[#282A2C] transition-colors"
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                          isSub
                            ? 'bg-[#188038] dark:bg-[#81C995]'
                            : isOverdue
                            ? 'bg-[#D93025] dark:bg-[#F28B82]'
                            : 'bg-[#0B57D0] dark:bg-[#A8C7FA]'
                        }`}
                      />
                      <span
                        className={`truncate ${
                          isSub
                            ? 'text-[#5F6368] dark:text-[#9AA0A6]'
                            : 'text-[#1F1F1F] dark:text-[#E3E3E3]'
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
    </div>
  );
}
