import { useState, useEffect } from "react";
import { useProfileStore } from "../../stores/useProfileStore";
import { useBudgetStore } from "../../stores/useBudgetStore";
import { useAuthStore } from "../../stores/useAuthStore";
import { Modal } from "../common/Modal";
import { CurrencyInput } from "../common/CurrencyInput";
import { Select } from "../common/Select";
import { toast } from "../common/Toast";

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const ordinal = (n: number) => {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
};

const DAY_OPTIONS = Array.from({ length: 31 }, (_, i) => ({
  value: String(i + 1),
  label: `${ordinal(i + 1)} of every month`,
}));

const inputClass =
  "h-11 w-full rounded-lg border border-gray-200 bg-white px-3.5 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 dark:border-gray-800 dark:bg-gray-900 dark:text-white";
const labelClass = "mb-1.5 block text-xs font-medium text-gray-500 dark:text-gray-400";

export const ProfileModal = ({ isOpen, onClose }: ProfileModalProps) => {
  const { profile, updateProfile } = useProfileStore();
  const { currentBudget, updateBudget, getBudgetByMonth } = useBudgetStore();
  const user = useAuthStore((s) => s.user);

  const [formData, setFormData] = useState({ name: "", monthlySalary: "", salaryDay: "1" });

  // Sync state when modal opens
  useEffect(() => {
    if (isOpen) {
      setFormData({
        name: profile?.name || "",
        monthlySalary: profile?.monthlySalary?.toString() || "",
        salaryDay: profile?.salaryDay?.toString() || "1",
      });
    }
  }, [isOpen, profile]);

  const previewName = formData.name.trim() || user?.email?.split("@")[0] || "User";
  const avatarUrl = `https://ui-avatars.com/api/?name=${encodeURIComponent(previewName)}&background=eef3ff&color=3069fe&bold=true`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    const salaryNum = parseInt(formData.monthlySalary.replace(/\D/g, "")) || 0;
    const dayNum = parseInt(formData.salaryDay) || 1;

    updateProfile({
      name: formData.name.trim(),
      monthlySalary: salaryNum,
      salaryDay: Math.min(Math.max(dayNum, 1), 31),
    });

    // Also update the current budget's salary if it exists
    const currentMonthStr = new Date().toISOString().slice(0, 7);
    const targetBudget = currentBudget || getBudgetByMonth(currentMonthStr);
    if (targetBudget) {
      updateBudget(targetBudget.id, {
        income: {
          ...targetBudget.income,
          salary: salaryNum,
          total: salaryNum + targetBudget.income.freelance + targetBudget.income.other,
        },
      });
    }

    toast.success("Profile saved", "Your name, salary and payday are updated.");
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Edit profile"
      footer={
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="h-11 flex-1 rounded-lg border border-gray-200 text-sm font-semibold text-gray-700 hover:bg-gray-50 dark:border-gray-800 dark:text-gray-200 dark:hover:bg-gray-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="profile-form"
            disabled={!formData.name.trim()}
            className="h-11 flex-[2] rounded-lg bg-primary-500 text-sm font-semibold text-white hover:bg-primary-600 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Save profile
          </button>
        </div>
      }
    >
      <form id="profile-form" onSubmit={handleSubmit} className="flex flex-col gap-5">
        {/* Identity preview */}
        <div className="flex items-center gap-3 rounded-lg bg-gray-50 p-3 dark:bg-gray-800/60">
          <img src={avatarUrl} alt="" className="h-11 w-11 shrink-0 rounded-lg object-cover" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-gray-900 dark:text-white">{previewName}</p>
            <p className="truncate text-xs text-gray-500 dark:text-gray-400">{user?.email || "No email"}</p>
          </div>
        </div>

        <div>
          <label htmlFor="profile-name" className={labelClass}>Display name</label>
          <input
            id="profile-name"
            type="text"
            required
            autoComplete="name"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className={inputClass}
            placeholder="e.g. John Doe"
          />
          <p className="mt-1 text-xs text-gray-400">Shown in the header and on your avatar.</p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="profile-salary" className={labelClass}>Monthly salary</label>
            <CurrencyInput
              id="profile-salary"
              required
              value={formData.monthlySalary}
              onChange={(val) => setFormData({ ...formData, monthlySalary: val })}
              className={`${inputClass} !font-sans`}
              placeholder="Rp 0"
            />
          </div>
          <div>
            <label htmlFor="profile-payday" className={labelClass}>Payday</label>
            <Select
              id="profile-payday"
              value={formData.salaryDay}
              onChange={(v) => setFormData({ ...formData, salaryDay: v })}
              options={DAY_OPTIONS}
              searchable={false}
            />
          </div>
        </div>
        <p className="-mt-2 text-xs text-gray-400">
          Salary and payday update your dashboard's runway estimate and this month's budget income right away.
        </p>
      </form>
    </Modal>
  );
};
