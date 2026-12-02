"use client";

import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";
import { getLocalDateString } from "@/lib/utils";

type CalendarMonth = {
  year: number;
  month: number;
};

function parseDate(value: string | null | undefined) {
  if (!value) return null;

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  const date = new Date(year, month, day);

  return date.getFullYear() === year && date.getMonth() === month && date.getDate() === day
    ? date
    : null;
}

function toDateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function toCalendarMonth(date: Date): CalendarMonth {
  return { year: date.getFullYear(), month: date.getMonth() };
}

function displayDate(value: string | null | undefined, dateFormat: DatePickerFormat) {
  const date = parseDate(value);
  if (!date) return "";

  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = String(date.getFullYear());

  if (dateFormat === "MM/DD/YYYY") return `${month}/${day}/${year}`;
  if (dateFormat === "YYYY-MM-DD") return `${year}-${month}-${day}`;
  return `${day}/${month}/${year}`;
}

export type DatePickerFormat = "DD/MM/YYYY" | "MM/DD/YYYY" | "YYYY-MM-DD";

function changeDateMonth(date: Date, amount: number) {
  const monthDate = new Date(date.getFullYear(), date.getMonth() + amount, 1);
  const lastDay = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate();
  return new Date(monthDate.getFullYear(), monthDate.getMonth(), Math.min(date.getDate(), lastDay));
}

export type DatePickerProps = {
  value: string | null;
  onChange: (value: string) => void;
  label?: string;
  name?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  dateFormat?: DatePickerFormat;
  clearable?: boolean;
  onClear?: () => void;
} & (
  | { isOpen: boolean; onOpen: () => void; onClose: () => void }
  | { isOpen?: undefined; onOpen?: never; onClose?: never }
);

export function DatePicker({
  value,
  onChange,
  label,
  name,
  placeholder = "Select a date",
  disabled = false,
  className = "",
  dateFormat = "DD/MM/YYYY",
  clearable = false,
  onClear,
  isOpen: controlledIsOpen,
  onOpen,
  onClose,
}: DatePickerProps) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [localIsOpen, setLocalIsOpen] = useState(false);
  const isOpen = controlledIsOpen ?? localIsOpen;
  const [draftDate, setDraftDate] = useState<string | null>(() =>
    toDateString(parseDate(value) ?? parseDate(getLocalDateString()) ?? new Date()),
  );
  const [visibleMonth, setVisibleMonth] = useState<CalendarMonth>(() =>
    toCalendarMonth(parseDate(getLocalDateString()) ?? new Date()),
  );
  const [position, setPosition] = useState({ top: 8, left: 8 });

  const today = getLocalDateString();
  const monthStart = new Date(visibleMonth.year, visibleMonth.month, 1);
  const daysInMonth = new Date(visibleMonth.year, visibleMonth.month + 1, 0).getDate();
  const leadingDays = monthStart.getDay();
  const cellCount = Math.ceil((leadingDays + daysInMonth) / 7) * 7;
  const monthName = new Intl.DateTimeFormat("en-US", { month: "long" }).format(monthStart);
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 86 }, (_, index) => currentYear - 75 + index);
  if (!years.includes(visibleMonth.year)) years.push(visibleMonth.year);
  years.sort((a, b) => a - b);

  const closePicker = useCallback(() => {
    if (controlledIsOpen !== undefined) onClose();
    else setLocalIsOpen(false);
  }, [controlledIsOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;

    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        closePicker();
        triggerRef.current?.focus({ preventScroll: true });
      } else if (event.key === "Tab") {
        const focusable = popoverRef.current?.querySelectorAll<HTMLElement>(
          "button:not([disabled]), select:not([disabled])",
        );
        if (!focusable?.length) return;

        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    function handleScrollOrResize() {
      closePicker();
    }

    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScrollOrResize);
    window.addEventListener("resize", handleScrollOrResize);

    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScrollOrResize);
      window.removeEventListener("resize", handleScrollOrResize);
    };
  }, [closePicker, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const selector = draftDate
      ? `[data-calendar-date="${draftDate}"]`
      : ".date-picker-clear";
    popoverRef.current?.querySelector<HTMLButtonElement>(selector)?.focus({ preventScroll: true });
  }, [draftDate, isOpen, visibleMonth]);

  function openPicker() {
    if (disabled) return;
    const anchor = triggerRef.current?.getBoundingClientRect();
    if (!anchor) return;

    const picked = parseDate(value) ?? parseDate(getLocalDateString()) ?? new Date();
    const calendarWidth = 300;
    const calendarHeight = 390;
    const gap = 8;
    const centeredLeft = anchor.left + anchor.width / 2 - calendarWidth / 2;
    const left = Math.max(8, Math.min(centeredLeft, window.innerWidth - calendarWidth - 8));
    const preferredTop = window.innerHeight - anchor.bottom < calendarHeight + gap
      && anchor.top > calendarHeight + gap
      ? anchor.top - calendarHeight - gap
      : anchor.bottom + gap;
    const top = Math.max(8, Math.min(preferredTop, window.innerHeight - calendarHeight - 8));

    setDraftDate(toDateString(picked));
    setVisibleMonth(toCalendarMonth(picked));
    setPosition({ top, left });
    if (controlledIsOpen !== undefined) onOpen();
    else setLocalIsOpen(true);
  }

  function handleDayKeyDown(event: KeyboardEvent<HTMLButtonElement>, value: string) {
    const activeDate = parseDate(value) ?? parseDate(getLocalDateString()) ?? new Date();
    let nextDate: Date | null = null;

    switch (event.key) {
      case "ArrowLeft":
        nextDate = new Date(activeDate.getFullYear(), activeDate.getMonth(), activeDate.getDate() - 1);
        break;
      case "ArrowRight":
        nextDate = new Date(activeDate.getFullYear(), activeDate.getMonth(), activeDate.getDate() + 1);
        break;
      case "ArrowUp":
        nextDate = new Date(activeDate.getFullYear(), activeDate.getMonth(), activeDate.getDate() - 7);
        break;
      case "ArrowDown":
        nextDate = new Date(activeDate.getFullYear(), activeDate.getMonth(), activeDate.getDate() + 7);
        break;
      case "Home":
        nextDate = new Date(activeDate.getFullYear(), activeDate.getMonth(), activeDate.getDate() - activeDate.getDay());
        break;
      case "End":
        nextDate = new Date(activeDate.getFullYear(), activeDate.getMonth(), activeDate.getDate() + 6 - activeDate.getDay());
        break;
      case "PageUp":
        nextDate = changeDateMonth(activeDate, event.shiftKey ? -12 : -1);
        break;
      case "PageDown":
        nextDate = changeDateMonth(activeDate, event.shiftKey ? 12 : 1);
        break;
      default:
        return;
    }

    event.preventDefault();
    const nextValue = toDateString(nextDate);
    setDraftDate(nextValue);
    setVisibleMonth(toCalendarMonth(nextDate));
  }

  const calendar = isOpen ? createPortal(
    <div
      className="date-picker-backdrop"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) closePicker();
      }}
    >
      <div
        aria-labelledby="date-picker-title"
        aria-modal="true"
        className="date-picker-popover"
        onPointerDown={(event) => event.stopPropagation()}
        ref={popoverRef}
        role="dialog"
        style={{ top: position.top, left: position.left }}
      >
        <div className="date-picker-heading">
          <span aria-hidden="true" className="date-picker-icon"><CalendarDays size={17} /></span>
          <div>
            <h2 id="date-picker-title">Select Date</h2>
            <p>Choose an application date</p>
          </div>
        </div>

        <div className="date-picker-month-nav">
          <button
            aria-label="Previous month"
            className="date-picker-nav-button"
            onClick={() => setVisibleMonth((current) => {
              const next = new Date(current.year, current.month - 1, 1);
              return toCalendarMonth(next);
            })}
            type="button"
          >
            <ChevronLeft size={16} />
          </button>
          <div className="date-picker-selectors">
            <select
              aria-label="Select month"
              onChange={(event) => setVisibleMonth((current) => ({ ...current, month: Number(event.target.value) }))}
              value={visibleMonth.month}
            >
              {Array.from({ length: 12 }, (_, month) => (
                <option key={month} value={month}>
                  {new Intl.DateTimeFormat("en-US", { month: "long" }).format(new Date(2020, month, 1))}
                </option>
              ))}
            </select>
            <select
              aria-label="Select year"
              onChange={(event) => setVisibleMonth((current) => ({ ...current, year: Number(event.target.value) }))}
              value={visibleMonth.year}
            >
              {years.map((year) => <option key={year} value={year}>{year}</option>)}
            </select>
          </div>
          <button
            aria-label="Next month"
            className="date-picker-nav-button"
            onClick={() => setVisibleMonth((current) => {
              const next = new Date(current.year, current.month + 1, 1);
              return toCalendarMonth(next);
            })}
            type="button"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        <div aria-label={`${monthName} ${visibleMonth.year}`} className="date-picker-calendar" role="grid">
          <div className="date-picker-weekdays" role="row">
            {["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"].map((weekday) => (
              <span key={weekday} role="columnheader">{weekday}</span>
            ))}
          </div>
          <div className="date-picker-days" role="rowgroup">
            {Array.from({ length: cellCount / 7 }, (_, week) => (
              <div className="date-picker-week" key={week} role="row">
                {Array.from({ length: 7 }, (_, dayOfWeek) => {
                  const cellIndex = week * 7 + dayOfWeek;
                  const day = cellIndex - leadingDays + 1;
                  if (day < 1 || day > daysInMonth) {
                    return <span aria-hidden="true" className="date-picker-empty-day" key={dayOfWeek} role="gridcell" />;
                  }

                  const cellDate = new Date(visibleMonth.year, visibleMonth.month, day);
                  const value = toDateString(cellDate);
                  const isSelected = value === draftDate;
                  const isToday = value === today;

                  return (
                    <button
                      aria-current={isToday ? "date" : undefined}
                      aria-label={cellDate.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
                      aria-selected={isSelected}
                      className={`date-picker-day${isSelected ? " is-selected" : ""}${isToday ? " is-today" : ""}`}
                      data-calendar-date={value}
                      key={dayOfWeek}
                      onClick={() => setDraftDate(value)}
                      onKeyDown={(event) => handleDayKeyDown(event, value)}
                      role="gridcell"
                      type="button"
                    >
                      {day}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>

        <div className="date-picker-footer">
          {clearable ? (
            <button className="date-picker-clear" onClick={() => setDraftDate(null)} type="button">Clear</button>
          ) : null}
          <button
            className="date-picker-cancel"
            onClick={() => {
              closePicker();
              triggerRef.current?.focus({ preventScroll: true });
            }}
            type="button"
          >
            Cancel
          </button>
          <button
            className="date-picker-confirm"
            onClick={() => {
              if (draftDate) onChange(draftDate);
              else onClear?.();
              closePicker();
              triggerRef.current?.focus({ preventScroll: true });
            }}
            type="button"
          >
            Confirm
          </button>
        </div>
      </div>
    </div>,
    document.body,
  ) : null;

  return (
    <>
      <button
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-label={`${label ? `${label}: ` : ""}${displayDate(value, dateFormat) || placeholder}`}
        className={`date-picker-trigger${className ? ` ${className}` : ""}`}
        disabled={disabled}
        onClick={(event) => {
          event.stopPropagation();
          if (isOpen) closePicker();
          else openPicker();
        }}
        ref={triggerRef}
        type="button"
      >
        {displayDate(value, dateFormat) || placeholder}
      </button>
      {name ? <input disabled={disabled} name={name} type="hidden" value={value ?? ""} /> : null}
      {calendar}
    </>
  );
}
