import { useEffect, useState } from "react";
import type { RefObject } from "react";
import { cx, FOCUS_RING } from "../../components/ui/cx";
import { CloseIcon } from "../../components/ui/icons";
import { Input } from "../../components/ui/Input";
import { MAX_SEARCH_LENGTH } from "./listParams";

/** How long typing must pause before the search runs. */
export const SEARCH_DELAY_MS = 300;

interface SearchFieldProps {
  /** The search in the URL. */
  value: string;
  onSearch: (q: string) => void;
  inputRef: RefObject<HTMLInputElement | null>;
}

/**
 * Searches as you type, once typing pauses, so each keystroke doesn't fetch. Enter searches at
 * once. Follows the URL when it changes elsewhere (Back, Clear filters).
 */
export function SearchField({ value, onSearch, inputRef }: SearchFieldProps) {
  const [text, setText] = useState(value);
  const [urlValue, setUrlValue] = useState(value);
  if (value !== urlValue) {
    // The URL changed. Show its search, unless it is just what is being typed (trimmed).
    setUrlValue(value);
    if (value !== text.trim()) setText(value);
  }

  useEffect(() => {
    const next = text.trim();
    if (next === value) return;
    const timer = setTimeout(() => {
      onSearch(next);
    }, SEARCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [text, value, onSearch]);

  const clear = () => {
    setText("");
    if (value !== "") onSearch("");
    inputRef.current?.focus();
  };

  return (
    <form
      role="search"
      aria-label="Applications"
      className="min-w-0 flex-1 basis-64"
      onSubmit={(event) => {
        event.preventDefault();
        const next = text.trim();
        if (next !== value) onSearch(next);
      }}
    >
      <Input
        ref={inputRef}
        label="Search"
        placeholder="Company or job title"
        autoComplete="off"
        maxLength={MAX_SEARCH_LENGTH}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
        }}
        trailing={
          text !== "" && (
            <button
              type="button"
              onClick={clear}
              aria-label="Clear search"
              className={cx("rounded-md p-1.5 text-slate-600 hover:bg-slate-100", FOCUS_RING)}
            >
              <CloseIcon className="size-4" />
            </button>
          )
        }
      />
    </form>
  );
}
