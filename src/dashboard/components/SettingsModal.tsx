import { Bell, ChevronDown, ChevronRight, Plus, X } from 'lucide-react';
import { useState } from 'react';
import {
  Badge,
  Button,
  ConfirmDialog,
  Input,
  Modal,
  Select,
  Toggle,
} from '../../components/ui';
import { formatOffsetLabel } from '../../lib/reminders';
import type { AppSettings } from '../../types/assignment';

interface SettingsModalProps {
  settings: AppSettings;
  onUpdate: (next: Partial<AppSettings>) => Promise<void>;
  onTestNotification: () => Promise<void>;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  onUpdate,
  onTestNotification,
  onClose,
}: SettingsModalProps) {
  const [customHours, setCustomHours] = useState('12');
  const [courseInput, setCourseInput] = useState('');
  const [courseError, setCourseError] = useState<string | undefined>(undefined);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [pendingRemoveCourse, setPendingRemoveCourse] = useState<string | null>(null);
  const [testSent, setTestSent] = useState(false);

  const addPinnedCourse = () => {
    const trimmed = courseInput.trim();
    const match = trimmed.match(/(?:[?&]id=|^)(\d+)$/);
    const id = match?.[1];
    if (!id) {
      setCourseError('Enter a numeric course ID or paste a SCELE course URL.');
      return;
    }
    setCourseError(undefined);
    if (settings.pinnedCourseIds.includes(id)) {
      setCourseInput('');
      return;
    }
    void onUpdate({ pinnedCourseIds: [...settings.pinnedCourseIds, id] });
    setCourseInput('');
  };

  const confirmRemovePinnedCourse = () => {
    if (!pendingRemoveCourse) return;
    void onUpdate({
      pinnedCourseIds: settings.pinnedCourseIds.filter((c) => c !== pendingRemoveCourse),
    });
    setPendingRemoveCourse(null);
  };

  const addOffset = () => {
    const hours = Number(customHours);
    if (!Number.isFinite(hours) || hours <= 0) return;
    const mins = Math.round(hours * 60);
    if (settings.reminderOffsetsMinutes.includes(mins)) return;
    const next = [...settings.reminderOffsetsMinutes, mins].sort((a, b) => b - a);
    void onUpdate({ reminderOffsetsMinutes: next });
  };

  const removeOffset = (mins: number) => {
    void onUpdate({
      reminderOffsetsMinutes: settings.reminderOffsetsMinutes.filter((m) => m !== mins),
    });
  };

  const handleTestNotification = async () => {
    await onTestNotification();
    setTestSent(true);
    window.setTimeout(() => setTestSent(false), 3000);
  };

  return (
    <>
      <Modal
        title="Settings"
        description="Configure background sync, deadline reminders, and advanced course options."
        size="md"
        onClose={onClose}
        footer={
          <>
            <span className="text-[12px] text-[var(--text-muted)]">
              Changes are saved automatically
            </span>
            <Button variant="primary" size="md" onClick={onClose}>
              Done
            </Button>
          </>
        }
      >
        <div className="space-y-6">
          {/* General Section */}
          <section className="space-y-4">
            <h3 className="text-[12px] font-semibold uppercase tracking-wide leading-[1.3] text-[var(--text-secondary)]">
              General
            </h3>

            <Toggle
              checked={settings.notificationsEnabled}
              onChange={(checked) => void onUpdate({ notificationsEnabled: checked })}
              label="Desktop notifications"
              description="Send browser alerts before unsubmitted assignment deadlines."
            />

            <Select
              label="Sync frequency"
              helperText="How often SCELE-Reminder checks for updated deadlines in the background."
              value={settings.syncIntervalMinutes}
              onChange={(e) =>
                void onUpdate({ syncIntervalMinutes: Number(e.target.value) })
              }
            >
              <option value={5}>Every 5 minutes</option>
              <option value={15}>Every 15 minutes</option>
              <option value={30}>Every 30 minutes</option>
              <option value={60}>Every 1 hour</option>
            </Select>
          </section>

          {/* Reminders Section */}
          <section className="space-y-3 pt-4 border-t border-[var(--border-default)]">
            <div>
              <h3 className="text-[12px] font-semibold uppercase tracking-wide leading-[1.3] text-[var(--text-secondary)]">
                Reminder schedule
              </h3>
              <p className="text-[12px] leading-[1.5] text-[var(--text-muted)] mt-1">
                Receive an alert at each milestone before an assignment is due.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {settings.reminderOffsetsMinutes.map((mins) => (
                <Badge key={mins} tone="neutral">
                  <span>{formatOffsetLabel(mins)} before</span>
                  <button
                    type="button"
                    onClick={() => removeOffset(mins)}
                    aria-label={`Remove ${formatOffsetLabel(mins)} reminder`}
                    className="ml-1 text-[var(--text-muted)] hover:text-[var(--danger)] transition-colors duration-150 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </Badge>
              ))}
            </div>

            <div className="flex items-end gap-2">
              <div className="w-[120px]">
                <Input
                  label="Hours before"
                  inputSize="sm"
                  type="number"
                  min="0.5"
                  step="0.5"
                  value={customHours}
                  onChange={(e) => setCustomHours(e.target.value)}
                />
              </div>
              <Button variant="secondary" size="sm" onClick={addOffset}>
                <Plus className="w-4 h-4" />
                Add reminder
              </Button>
            </div>
          </section>

          {/* Collapsible Advanced Section */}
          <section className="pt-4 border-t border-[var(--border-default)]">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              aria-expanded={showAdvanced}
              className="w-full flex items-center justify-between gap-2 py-2 rounded-[var(--radius-md)] text-left text-[14px] font-medium text-[var(--text-primary)] hover:text-[var(--accent)] transition-colors duration-150 cursor-pointer"
            >
              <span>Advanced settings</span>
              {showAdvanced ? (
                <ChevronDown className="w-4 h-4 text-[var(--text-muted)]" />
              ) : (
                <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
              )}
            </button>

            {showAdvanced && (
              <div className="mt-3 space-y-4">
                <div className="space-y-3">
                  <div>
                    <p className="text-[14px] font-medium leading-[1.3] text-[var(--text-primary)]">
                      Pinned courses
                    </p>
                    <p className="text-[12px] leading-[1.5] text-[var(--text-muted)] mt-1">
                      Force sync specific course IDs even if Moodle excludes them from In Progress.
                    </p>
                  </div>

                  {settings.pinnedCourseIds.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {settings.pinnedCourseIds.map((id) => (
                        <Badge key={id} tone="primary">
                          <span>Course #{id}</span>
                          <button
                            type="button"
                            onClick={() => setPendingRemoveCourse(id)}
                            aria-label={`Remove pinned course ${id}`}
                            className="ml-1 hover:text-[var(--danger)] transition-colors duration-150 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </Badge>
                      ))}
                    </div>
                  )}

                  <div className="flex items-start gap-2">
                    <div className="flex-1 min-w-0">
                      <Input
                        inputSize="sm"
                        placeholder="Paste course URL or ID (e.g. 4230)"
                        value={courseInput}
                        errorText={courseError}
                        onChange={(e) => {
                          setCourseInput(e.target.value);
                          if (courseError) setCourseError(undefined);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') addPinnedCourse();
                        }}
                      />
                    </div>
                    <Button variant="secondary" size="sm" onClick={addPinnedCourse}>
                      <Plus className="w-4 h-4" />
                      Add course
                    </Button>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border-default)] flex items-center justify-between gap-3">
                  <div>
                    <p className="text-[14px] font-medium leading-[1.3] text-[var(--text-primary)]">
                      Notification check
                    </p>
                    <p className="text-[12px] leading-[1.5] text-[var(--text-muted)] mt-1">
                      Verify desktop alerts are enabled in your browser and OS.
                    </p>
                  </div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => void handleTestNotification()}
                  >
                    <Bell className="w-4 h-4" />
                    {testSent ? 'Sent' : 'Send test'}
                  </Button>
                </div>
              </div>
            )}
          </section>
        </div>
      </Modal>

      {pendingRemoveCourse && (
        <ConfirmDialog
          title="Remove pinned course?"
          message={`Course #${pendingRemoveCourse} will no longer be force-synced if Moodle hides it from In Progress.`}
          confirmLabel="Remove course"
          destructive
          onConfirm={confirmRemovePinnedCourse}
          onCancel={() => setPendingRemoveCourse(null)}
        />
      )}
    </>
  );
}
