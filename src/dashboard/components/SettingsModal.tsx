import { Plus, X } from 'lucide-react';
import { useState } from 'react';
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

  const addPinnedCourse = () => {
    const trimmed = courseInput.trim();
    const match = trimmed.match(/(?:[?&]id=|^)(\d+)$/);
    const id = match?.[1];
    if (!id) return;
    if (settings.pinnedCourseIds.includes(id)) {
      setCourseInput('');
      return;
    }
    void onUpdate({ pinnedCourseIds: [...settings.pinnedCourseIds, id] });
    setCourseInput('');
  };

  const removePinnedCourse = (id: string) => {
    void onUpdate({
      pinnedCourseIds: settings.pinnedCourseIds.filter((c) => c !== id),
    });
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

  return (
    <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-white dark:bg-[#1E1F20] border border-[#E0E3E7] dark:border-[#3C4043] rounded-[28px] shadow-xl overflow-hidden">
        <div className="px-6 pt-5 pb-3 flex items-center justify-between">
          <h2 className="font-google-display text-[18px] font-medium">Settings</h2>
          <button
            onClick={onClose}
            className="p-2 rounded-full text-[#444746] dark:text-[#C4C7C5] hover:bg-[#F1F3F4] dark:hover:bg-[#282A2C] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 py-4 space-y-5">
          {/* Notifications toggle */}
          <label className="flex items-center justify-between cursor-pointer">
            <div>
              <p className="text-sm font-medium">Desktop notifications</p>
              <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                Alert before unsubmitted deadlines
              </p>
            </div>
            <input
              type="checkbox"
              checked={settings.notificationsEnabled}
              onChange={(e) => void onUpdate({ notificationsEnabled: e.target.checked })}
              className="w-4 h-4 accent-[#0B57D0] dark:accent-[#A8C7FA]"
            />
          </label>

          {/* Sync interval */}
          <div className="flex items-center justify-between gap-4">
            <label className="text-sm font-medium">Sync frequency</label>
            <select
              value={settings.syncIntervalMinutes}
              onChange={(e) =>
                void onUpdate({ syncIntervalMinutes: Number(e.target.value) })
              }
              className="px-3.5 py-1.5 rounded-full bg-[#E9EEF6] dark:bg-[#282A2C] text-sm border border-transparent"
            >
              <option value={5}>Every 5 min</option>
              <option value={15}>Every 15 min</option>
              <option value={30}>Every 30 min</option>
              <option value={60}>Every 1 hour</option>
            </select>
          </div>

          {/* Reminder offsets */}
          <div className="space-y-3 pt-3 border-t border-[#E0E3E7] dark:border-[#2E3033]">
            <label className="block text-sm font-medium">Reminder times</label>
            <div className="flex flex-wrap gap-1.5">
              {settings.reminderOffsetsMinutes.map((mins) => (
                <span
                  key={mins}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-[#E9EEF6] dark:bg-[#282A2C] text-[#1F1F1F] dark:text-[#E3E3E3]"
                >
                  {formatOffsetLabel(mins)} before
                  <button
                    onClick={() => removeOffset(mins)}
                    className="text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#D93025] dark:hover:text-[#F28B82] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="number"
                min="0.5"
                step="0.5"
                value={customHours}
                onChange={(e) => setCustomHours(e.target.value)}
                className="w-20 px-3 py-1.5 rounded-full bg-[#E9EEF6] dark:bg-[#282A2C] text-sm text-center"
              />
              <span className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                hours before
              </span>
              <button
                onClick={addOffset}
                className="ml-auto inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#E9EEF6] dark:bg-[#282A2C] hover:bg-[#DCE4F0] dark:hover:bg-[#333537] text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          </div>

          {/* Pinned courses */}
          <div className="space-y-3 pt-3 border-t border-[#E0E3E7] dark:border-[#2E3033]">
            <div>
              <label className="block text-sm font-medium">Pinned courses</label>
              <p className="text-xs text-[#5F6368] dark:text-[#9AA0A6]">
                Always sync these course IDs even if Moodle hides them from In Progress
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {settings.pinnedCourseIds.map((id) => (
                <span
                  key={id}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-[#E9EEF6] dark:bg-[#282A2C] text-[#1F1F1F] dark:text-[#E3E3E3]"
                >
                  Course #{id}
                  <button
                    onClick={() => removePinnedCourse(id)}
                    className="text-[#5F6368] dark:text-[#9AA0A6] hover:text-[#D93025] dark:hover:text-[#F28B82] cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Paste course URL or ID (e.g. 4230)"
                value={courseInput}
                onChange={(e) => setCourseInput(e.target.value)}
                className="flex-1 px-3.5 py-1.5 rounded-full bg-[#E9EEF6] dark:bg-[#282A2C] text-xs placeholder:text-[#5F6368] dark:placeholder:text-[#9AA0A6]"
              />
              <button
                onClick={addPinnedCourse}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-[#E9EEF6] dark:bg-[#282A2C] hover:bg-[#DCE4F0] dark:hover:bg-[#333537] text-xs font-medium cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add
              </button>
            </div>
          </div>
        </div>

        <div className="px-6 py-4 flex items-center justify-between">
          <button
            onClick={() => void onTestNotification()}
            className="px-3 py-1.5 rounded-full text-xs font-medium text-[#0B57D0] dark:text-[#A8C7FA] hover:bg-[#E9EEF6] dark:hover:bg-[#282A2C] transition-colors cursor-pointer"
          >
            Test notification
          </button>
          <button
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
