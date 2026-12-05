import { KeyboardEvent, ReactNode, useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Plus, Search } from "lucide-react";
import { Popover, triggerClass } from "./Popover";

export type SelectOption = {
  value: string;
  label: string;
  group?: string;
  icon?: ReactNode;
  /** Muted text after the label (e.g. the parent category); also matched by search. */
  description?: string;
};

interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: (SelectOption | string)[];
  placeholder?: string;
  disabled?: boolean;
  id?: string;
  "aria-label"?: string;
  size?: "md" | "sm";
  /** Show a search box. Defaults to on when there are more than 8 options. */
  searchable?: boolean;
  /** Adds an option for the empty value (e.g. "All categories"). */
  emptyOption?: string;
  /** Borderless trigger, for use inside a grouped control (e.g. month + year). */
  bare?: boolean;
  /** Icon in the trigger when the selected option has none (e.g. a search icon). */
  triggerIcon?: ReactNode;
  className?: string;
  /**
   * Accept a value that isn't in the list: what's typed in the search box can be picked as is, and a
   * current value missing from the options still shows. Turns the search box on.
   */
  creatable?: boolean;
  /** Icon for a typed-in value (creatable), e.g. a bank logo for that name. */
  createIcon?: (value: string) => ReactNode;
}

export const Select = ({
  value,
  onChange,
  options,
  placeholder = "Select",
  disabled,
  id,
  "aria-label": ariaLabel,
  size = "md",
  searchable,
  emptyOption,
  bare = false,
  triggerIcon,
  className = "",
  creatable = false,
  createIcon,
}: SelectProps) => {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  const all = useMemo<SelectOption[]>(() => {
    const norm = options.map((o) => (typeof o === "string" ? { value: o, label: o } : o));
    // A typed-in value that isn't an option still shows as selected.
    if (creatable && value && !norm.some((o) => o.value === value)) norm.unshift({ value, label: value, icon: createIcon?.(value) });
    return emptyOption !== undefined ? [{ value: "", label: emptyOption }, ...norm] : norm;
  }, [options, emptyOption, creatable, value, createIcon]);

  const showSearch = creatable || (searchable ?? all.length > 8);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return all;
    // Every word must match the label or description: "kopi food" finds Kopi · Food & Beverage.
    const words = q.split(/\s+/);
    const hits = all.filter((o) => {
      const text = `${o.label} ${o.description ?? ""}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
    // Offer the typed text itself unless it's already an option.
    const typed = query.trim();
    if (creatable && !all.some((o) => o.value.toLowerCase() === typed.toLowerCase()))
      hits.push({ value: typed, label: `Use "${typed}"`, icon: createIcon?.(typed) ?? <Plus className="h-4 w-4 text-gray-400" /> });
    return hits;
  }, [all, query, creatable, createIcon]);

  const selected = all.find((o) => o.value === value);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActive(Math.max(0, all.findIndex((o) => o.value === value)));
    if (showSearch) requestAnimationFrame(() => searchRef.current?.focus());
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active, open, listId]);

  const pick = (o: SelectOption) => {
    onChange(o.value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (disabled) return;
    if (!open) {
      if (["ArrowDown", "ArrowUp", "Enter", " "].includes(e.key)) {
        e.preventDefault();
        setOpen(true);
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((i) => Math.min(shown.length - 1, i + 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((i) => Math.max(0, i - 1));
    } else if (e.key === "Enter") {
      e.preventDefault();
      if (shown[active]) pick(shown[active]);
    } else if (e.key === "Tab") {
      setOpen(false);
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        onKeyDown={onKeyDown}
        className={`${
          bare
            ? "flex h-full items-center gap-1.5 rounded-md px-2.5 text-sm font-semibold text-gray-900 outline-none hover:bg-gray-50 focus-visible:ring-2 focus-visible:ring-primary-500/30 dark:text-white dark:hover:bg-gray-800"
            : triggerClass(disabled, size)
        } ${className}`}
      >
        <span className={`${bare ? "" : "flex-1"} truncate ${selected && (selected.value || emptyOption) ? "" : "text-gray-400"}`}>
          {selected?.icon ? (
            <span className="inline-flex min-w-0 items-center gap-2">
              {selected.icon}
              <span className="truncate">
                {selected.label}
                {selected.description && <span className="ml-1.5 text-xs font-normal text-gray-400">{selected.description}</span>}
              </span>
            </span>
          ) : triggerIcon ? (
            <span className="inline-flex items-center gap-2">
              {triggerIcon}
              {selected ? selected.label : placeholder}
            </span>
          ) : selected ? (
            selected.label
          ) : (
            placeholder
          )}
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-gray-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      <Popover anchorRef={triggerRef} open={open} onClose={() => setOpen(false)}>
        {showSearch && (
          <div className="flex items-center gap-2 border-b border-gray-100 px-3 py-2 dark:border-gray-800">
            <Search className="h-4 w-4 shrink-0 text-gray-400" />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={onKeyDown}
              placeholder="Search"
              aria-label="Search options"
              className="w-full bg-transparent text-sm text-gray-900 outline-none placeholder:text-gray-400 dark:text-white"
            />
          </div>
        )}
        <ul id={listId} role="listbox" className="max-h-64 overflow-y-auto p-1">
          {shown.length === 0 && <li className="px-3 py-2 text-sm text-gray-400">No results</li>}
          {shown.map((o, i) => {
            const isSel = o.value === value;
            return (
              <li
                key={o.value || "__empty"}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={isSel}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(o)}
                className={`flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm ${
                  i === active ? "bg-gray-100 dark:bg-gray-800" : ""
                } ${isSel ? "font-semibold text-primary-600 dark:text-primary-400" : "text-gray-700 dark:text-gray-200"}`}
              >
                {o.icon}
                <span className="flex-1 truncate">
                  {o.label}
                  {o.description && <span className="ml-1.5 text-xs font-normal text-gray-400">{o.description}</span>}
                </span>
                {isSel && <Check className="h-4 w-4 shrink-0" />}
              </li>
            );
          })}
        </ul>
      </Popover>
    </>
  );
};
