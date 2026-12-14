"use client";

import { useState, useEffect } from "react";

export type OrgOption = { id: number; name: string };

interface Props {
  value: string; // selected org ID as string, "" = no filter
  onSelect: (orgId: string) => void;
  disabled?: boolean;
}

const INPUT_CLASS =
  "w-full rounded-lg border border-gray-300 px-3 py-2 pr-7 text-sm text-gray-900 " +
  "placeholder-gray-400 focus:border-blue-500 focus:outline-none focus:ring-1 " +
  "focus:ring-blue-500 disabled:bg-gray-50 disabled:text-gray-400";

const MAX_DROPDOWN_ITEMS = 100;

export default function OrgSelector({ value, onSelect, disabled }: Props) {
  const [orgs, setOrgs] = useState<OrgOption[] | null>(null); // null = loading
  const [loadError, setLoadError] = useState(false);
  // typedText: non-null while the input is focused (tracks what the user has typed)
  // null = input is not focused; display falls back to the confirmed org name
  const [typedText, setTypedText] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  // Fetch the full org list once on mount.
  useEffect(() => {
    fetch("/api/admin/organizations")
      .then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json() as Promise<OrgOption[]>;
      })
      .then((data) => setOrgs(Array.isArray(data) ? data : []))
      .catch(() => {
        setLoadError(true);
        setOrgs([]);
      });
  }, []);

  // Derived values — no setState needed to keep these in sync.
  const selectedOrg =
    orgs && value ? (orgs.find((o) => String(o.id) === value) ?? null) : null;

  // While focused, show what the user is typing; when blurred, show the confirmed name.
  const inputValue = typedText !== null ? typedText : (selectedOrg?.name ?? "");

  // Filter dropdown by typed text; show all when focused but nothing typed yet.
  const filtered = orgs
    ? orgs
        .filter(
          (o) =>
            !typedText ||
            o.name.toLowerCase().includes(typedText.toLowerCase())
        )
        .slice(0, MAX_DROPDOWN_ITEMS)
    : [];

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    setTypedText(e.target.value);
    setIsOpen(true);
  }

  function handleFocus() {
    setTypedText(""); // start with empty text so the full list appears
    if (orgs && orgs.length > 0) setIsOpen(true);
  }

  function handleBlur() {
    setIsOpen(false);
    setTypedText(null); // restore to derived display (confirmed org name or "")
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      setIsOpen(false);
      setTypedText(null);
      e.currentTarget.blur();
    }
    if (e.key === "Enter" && isOpen && filtered.length > 0) {
      e.preventDefault();
      handleSelect(filtered[0]);
    }
  }

  function handleSelect(org: OrgOption) {
    setIsOpen(false);
    setTypedText(null);
    onSelect(String(org.id));
  }

  function handleClear() {
    setIsOpen(false);
    setTypedText(null);
    onSelect("");
  }

  const isLoading = orgs === null && !loadError;

  return (
    <div className="relative">
      <input
        type="text"
        value={inputValue}
        onChange={handleChange}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        disabled={disabled || isLoading || loadError}
        placeholder={
          isLoading
            ? "Loading…"
            : loadError
              ? "Failed to load organizations"
              : "Search organizations…"
        }
        className={`${INPUT_CLASS}${loadError ? " border-red-300" : ""}`}
        autoComplete="off"
      />

      {/* Loading indicator */}
      {isLoading && (
        <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-gray-400">
          …
        </span>
      )}

      {/* Clear button — only when an org is confirmed and not loading/errored */}
      {selectedOrg && !isLoading && !loadError && !disabled && (
        <button
          type="button"
          aria-label="Clear organization filter"
          onMouseDown={(e) => {
            e.preventDefault(); // prevent blur before click registers
            handleClear();
          }}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-base leading-none text-gray-400 hover:text-gray-600"
        >
          ×
        </button>
      )}

      {/* Dropdown */}
      {isOpen && filtered.length > 0 && (
        <ul className="absolute z-10 mt-1 max-h-48 w-full overflow-y-auto rounded-lg border border-gray-200 bg-white py-1 shadow-lg">
          {filtered.map((org) => (
            <li key={org.id}>
              <button
                type="button"
                className="w-full px-3 py-2 text-left text-sm text-gray-900 hover:bg-gray-50"
                onMouseDown={(e) => e.preventDefault()} // prevent input blur
                onClick={() => handleSelect(org)}
              >
                {org.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
