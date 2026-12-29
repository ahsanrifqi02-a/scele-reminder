import { Check, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button, Input, Modal } from '../../components/ui';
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
    <Modal
      title="My Courses"
      description="Select only the courses you are taking this semester. Unchecked courses are hidden from Dashboard, Materials, Side Panel, badge, and notifications."
      size="md"
      onClose={onClose}
      footer={
        <>
          <span className="text-[12px] text-[var(--text-muted)] tabular-nums">
            {activeCount} of {courses.length} active
          </span>
          <Button variant="primary" size="md" onClick={onClose}>
            Done
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Search & Bulk Actions */}
        <div className="space-y-2">
          {courses.length > 4 && (
            <Input
              inputSize="sm"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onClear={() => setQuery('')}
              placeholder="Filter courses"
              aria-label="Filter courses"
              leadingIcon={<Search className="w-4 h-4" />}
            />
          )}

          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] text-[var(--text-secondary)] tabular-nums">
              {activeCount} of {courses.length} selected
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={selectAll}
                disabled={activeCount === courses.length}
              >
                Select all
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={clearAll}
                disabled={activeCount === 0}
              >
                Clear all
              </Button>
            </div>
          </div>
        </div>

        {/* Course Checklist */}
        {courses.length === 0 ? (
          <div className="py-8 text-center text-[14px] text-[var(--text-muted)]">
            No courses discovered yet. Run Sync first to load your SCELE courses.
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-8 text-center text-[14px] text-[var(--text-muted)]">
            No courses match &ldquo;{query}&rdquo;.
          </div>
        ) : (
          <div className="rounded-[var(--radius-md)] border border-[var(--border-default)] divide-y divide-[var(--border-default)] overflow-hidden">
            {filtered.map((course) => {
              const isSelected = !isCourseHidden(course.name, hiddenCourses);
              return (
                <button
                  key={course.name}
                  type="button"
                  onClick={() => toggleCourse(course.name)}
                  className={`w-full text-left p-3 flex items-center gap-3 transition-colors duration-150 cursor-pointer ${
                    isSelected
                      ? 'bg-[var(--accent-soft)] hover:bg-[var(--accent-soft)]'
                      : 'bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)] opacity-70'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-[var(--radius-sm)] flex items-center justify-center shrink-0 border transition-colors duration-150 ${
                      isSelected
                        ? 'bg-[var(--accent)] border-[var(--accent)] text-[var(--text-inverse)]'
                        : 'border-[var(--border-strong)] bg-transparent'
                    }`}
                  >
                    {isSelected && <Check className="w-4 h-4" />}
                  </span>

                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-[14px] font-medium leading-[1.3] truncate text-[var(--text-primary)]">
                      {course.name}
                    </p>
                    <p className="text-[12px] leading-[1.3] text-[var(--text-muted)] tabular-nums">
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
    </Modal>
  );
}
