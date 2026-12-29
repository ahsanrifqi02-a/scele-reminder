import { Check, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { isCourseHidden } from '../../lib/reminders';

export interface SelectableCourse {
  name: string;
  totalCount: number;
  upcomingCount: number;
}

interface CourseSelectorModalProps {
  courses: SelectableCourse[];
  hiddenCourses: string[];
  onChange: (hiddenCourses: string[]) => Promise<void>;
  onClose: () => void;
}

export function CourseSelectorModal({
  courses,
  hiddenCourses,
  onChange,
  onClose,
}: CourseSelectorModalProps) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return courses;
    return courses.filter((c) => c.name.toLowerCase().includes(q));
  }, [courses, query]);

  const activeCount = useMemo(
    () => courses.filter((c) => !isCourseHidden(c.name, hiddenCourses)).length,
    [courses, hiddenCourses]
  );

  const toggleCourse = (courseName: string) => {
    const hidden = isCourseHidden(courseName, hiddenCourses);
    if (hidden) {
      const normalized = courseName.trim().toLowerCase();
      void onChange(
        hiddenCourses.filter((c) => c.trim().toLowerCase() !== normalized)
      );
    } else {
      void onChange([...hiddenCourses, courseName]);
    }
  };

  const selectAll = () => {
    void onChange([]);
  };

  const clearAll = () => {
    void onChange(courses.map((c) => c.name));
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-[#1E1F20] border border-[#E0E3E7] dark:border-[#3C4043] rounded-[28px] shadow-xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="px-6 pt-5 pb-3 flex items-start justify-between gap-3 shrink-0">
          <div>
            <h2 className="font-google-display text-[18px] font-medium">
              My Courses
            </h2>
            <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6] mt-0.5">
              Choose the courses you are taking now. Unchecked courses are hidden
              from your dashboard, side panel, badge, and notifications.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-full text-[#444746] dark:text-[#C4C7C5] hover:bg-[#F1F3F4] dark:hover:bg-[#282A2C] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Bulk Actions */}
        <div className="px-6 pb-3 space-y-2.5 shrink-0">
          {courses.length > 5 && (
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#5F6368] dark:text-[#9AA0A6] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter courses..."
                className="w-full pl-9 pr-4 py-1.5 rounded-full bg-[#E9EEF6] dark:bg-[#282A2C] text-xs placeholder:text-[#5F6368] dark:placeholder:text-[#9AA0A6] border border-transparent focus:bg-white dark:focus:bg-[#131314] focus:border-[#DADCE0] dark:focus:border-[#3C4043] focus:outline-none transition-colors"
              />
            </div>
          )}

          <div className="flex items-center justify-between text-xs">
            <span className="text-[#5F6368] dark:text-[#9AA0A6] tabular-nums">
              {activeCount} of {courses.length} selected
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={selectAll}
                disabled={activeCount === courses.length}
                className="px-2.5 py-1 rounded-full text-xs font-medium text-[#0B57D0] dark:text-[#A8C7FA] hover:bg-[#E9EEF6] dark:hover:bg-[#282A2C] disabled:opacity-40 transition-colors cursor-pointer"
              >
                Select all
              </button>
              <button
                type="button"
                onClick={clearAll}
                disabled={activeCount === 0}
                className="px-2.5 py-1 rounded-full text-xs font-medium text-[#444746] dark:text-[#C4C7C5] hover:bg-[#E9EEF6] dark:hover:bg-[#282A2C] disabled:opacity-40 transition-colors cursor-pointer"
              >
                Clear all
              </button>
            </div>
          </div>
        </div>

        {/* Course Checklist */}
        <div className="px-4 pb-2 overflow-y-auto flex-1">
          {courses.length === 0 ? (
            <div className="py-10 px-4 text-center text-xs text-[#5F6368] dark:text-[#9AA0A6]">
              No courses discovered yet. Run Sync first to load your SCELE courses.
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-8 px-4 text-center text-xs text-[#5F6368] dark:text-[#9AA0A6]">
              No courses match &ldquo;{query}&rdquo;.
            </div>
          ) : (
            <div className="space-y-1">
              {filtered.map((course) => {
                const isSelected = !isCourseHidden(course.name, hiddenCourses);
                return (
                  <button
                    key={course.name}
                    type="button"
                    onClick={() => toggleCourse(course.name)}
                    className={`w-full text-left px-3.5 py-2.5 rounded-2xl flex items-center gap-3 transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#E8F0FE]/70 dark:bg-[#1A2D4A]/60 hover:bg-[#E8F0FE] dark:hover:bg-[#1A2D4A]'
                        : 'hover:bg-[#F2F6FC] dark:hover:bg-[#282A2C] opacity-65'
                    }`}
                  >
                    <span
                      className={`w-4.5 h-4.5 rounded-md flex items-center justify-center shrink-0 border transition-colors ${
                        isSelected
                          ? 'bg-[#0B57D0] dark:bg-[#A8C7FA] border-[#0B57D0] dark:border-[#A8C7FA] text-white dark:text-[#062E6F]'
                          : 'border-[#747775] dark:border-[#8E918F] bg-transparent'
                      }`}
                    >
                      {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="text-[13px] font-medium truncate text-[#1F1F1F] dark:text-[#E3E3E3]">
                        {course.name}
                      </p>
                      <p className="text-[11px] text-[#5F6368] dark:text-[#9AA0A6] tabular-nums">
                        {course.upcomingCount > 0
                          ? `${course.upcomingCount} upcoming · ${course.totalCount} total`
                          : course.totalCount > 0
                          ? `${course.totalCount} past/submitted`
                          : 'No assignments synced'}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-[#E0E3E7] dark:border-[#2E3033] flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-full bg-[#0B57D0] dark:bg-[#A8C7FA] text-white dark:text-[#062E6F] hover:opacity-90 text-xs font-medium transition-opacity cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
