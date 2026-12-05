import { Edit2, Trash2 } from "lucide-react";

interface RowActionsProps {
  onEdit?: () => void;
  editLabel?: string;
  onDelete?: () => void;
  deleteLabel?: string;
  className?: string;
}

/** Hover/focus-revealed row actions (Edit / Delete). Parent row must carry Tailwind `group`. */
export const RowActions = ({
  onEdit,
  editLabel = "Edit",
  onDelete,
  deleteLabel = "Delete",
  className = "",
}: RowActionsProps) => (
  <div
    className={`flex items-center md:opacity-0 md:transition-opacity md:group-hover:opacity-100 md:group-focus-within:opacity-100 ${className}`}
  >
    {onEdit && (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onEdit();
        }}
        aria-label={editLabel}
        className="p-1.5 text-gray-400 transition-colors hover:text-primary-500"
      >
        <Edit2 className="h-4 w-4" />
      </button>
    )}
    {onDelete && (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onDelete();
        }}
        aria-label={deleteLabel}
        className="p-1.5 text-gray-400 transition-colors hover:text-rose-500"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    )}
  </div>
);
