import { Eye, EyeOff } from "lucide-react";

/** Eye toggle placed inside a `relative` wrapper on the right of a password input (input needs `pr-10`). */
export const PasswordRevealButton = ({
  visible,
  onToggle,
  controls,
}: {
  visible: boolean;
  onToggle: () => void;
  /** id of the input this button reveals */
  controls: string;
}) => (
  <button
    type="button"
    onClick={onToggle}
    aria-label={visible ? "Hide password" : "Show password"}
    aria-pressed={visible}
    aria-controls={controls}
    className="absolute right-1.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-gray-800 dark:hover:text-gray-200"
  >
    {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
  </button>
);
