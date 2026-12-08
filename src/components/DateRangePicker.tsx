import { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react';

interface DateRangePickerProps {
  startDate: string;
  endDate: string;
  minDateKey: string;
  maxDateKey: string;
  dateCounts: Record<string, number>;
  totalRows: number;
  filteredRowsCount: number;
  dateColumnLabel: string;
  onRangeChange: (start: string, end: string) => void;
}

const THAI_MONTHS_FULL = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

const THAI_MONTHS_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
];

const WEEKDAYS_TH = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];

function parseKey(key: string): { year: number; month: number; day: number } | null {
  const m = key.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return {
    year: Number(m[1]),
    month: Number(m[2]),
    day: Number(m[3]),
  };
}

function toDateKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function formatThaiShortDate(key: string): string {
  const parsed = parseKey(key);
  if (!parsed) return key;
  const beShort = String((parsed.year + 543) % 100).padStart(2, '0');
  return `${parsed.day} ${THAI_MONTHS_SHORT[parsed.month - 1]} ${beShort}`;
}

function shiftDateKey(key: string, deltaDays: number): string {
  const parsed = parseKey(key);
  if (!parsed) return key;
  const dt = new Date(parsed.year, parsed.month - 1, parsed.day + deltaDays);
  return toDateKey(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
}

export function DateRangePicker({
  startDate,
  endDate,
  minDateKey,
  maxDateKey,
  dateCounts,
  totalRows,
  filteredRowsCount,
  dateColumnLabel,
  onRangeChange,
}: DateRangePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [pickingStage, setPickingStage] = useState<'idle' | 'picking-end'>('idle');
  const [hoverDate, setHoverDate] = useState<string>('');
  const containerRef = useRef<HTMLDivElement>(null);

  const initialMonth = useMemo(() => {
    const target = endDate || maxDateKey || minDateKey;
    const parsed = parseKey(target);
    if (parsed) return { year: parsed.year, month: parsed.month };
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() + 1 };
  }, [endDate, maxDateKey, minDateKey]);

  const [viewMonth, setViewMonth] = useState<{ year: number; month: number }>(
    initialMonth
  );

  // Sync calendar month when dataset bounds change
  useEffect(() => {
    setViewMonth(initialMonth);
  }, [initialMonth]);

  // Close popover on outside click or Escape
  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
        setPickingStage('idle');
        setHoverDate('');
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        setPickingStage('idle');
        setHoverDate('');
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Build quick presets from available data bounds
  const presets = useMemo(() => {
    const list: Array<{
      id: string;
      label: string;
      start: string;
      end: string;
    }> = [
      {
        id: 'all',
        label: 'ทั้งหมด',
        start: '',
        end: '',
      },
    ];

    if (!minDateKey || !maxDateKey) return list;

    // Last 7 days from maxDateKey (only if dataset spans more than 7 days)
    const sevenDaysStart = shiftDateKey(maxDateKey, -6);
    if (sevenDaysStart > minDateKey) {
      list.push({
        id: '7d',
        label: '7 วันล่าสุด',
        start: sevenDaysStart,
        end: maxDateKey,
      });
    }

    // Distinct months present in dateCounts (up to 3 most recent months)
    const monthKeys = Array.from(
      new Set(Object.keys(dateCounts).map((k) => k.slice(0, 7)))
    )
      .sort()
      .slice(-3);

    if (monthKeys.length > 1) {
      for (const ym of monthKeys) {
        const [yStr, mStr] = ym.split('-');
        const y = Number(yStr);
        const m = Number(mStr);
        const lastDay = new Date(y, m, 0).getDate();
        const monthStart = toDateKey(y, m, 1);
        const monthEnd = toDateKey(y, m, lastDay);
        const beShort = String((y + 543) % 100).padStart(2, '0');
        list.push({
          id: `month-${ym}`,
          label: `${THAI_MONTHS_SHORT[m - 1]} ${beShort}`,
          start: monthStart < minDateKey ? minDateKey : monthStart,
          end: monthEnd > maxDateKey ? maxDateKey : monthEnd,
        });
      }
    }

    return list;
  }, [minDateKey, maxDateKey, dateCounts]);

  const activePresetId = useMemo(() => {
    if (!startDate && !endDate) return 'all';
    const match = presets.find(
      (p) => p.id !== 'all' && p.start === startDate && p.end === endDate
    );
    return match ? match.id : 'custom';
  }, [startDate, endDate, presets]);

  // Calendar grid days for viewMonth
  const calendarDays = useMemo(() => {
    const { year, month } = viewMonth;
    const firstWeekday = new Date(year, month - 1, 1).getDay();
    const daysInMonth = new Date(year, month, 0).getDate();

    const cells: Array<{
      key: string;
      day: number;
      count: number;
      inBounds: boolean;
    } | null> = [];

    for (let i = 0; i < firstWeekday; i++) {
      cells.push(null);
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const key = toDateKey(year, month, day);
      cells.push({
        key,
        day,
        count: dateCounts[key] ?? 0,
        inBounds: key >= minDateKey && key <= maxDateKey,
      });
    }
    return cells;
  }, [viewMonth, dateCounts, minDateKey, maxDateKey]);

  const handleDayClick = (key: string) => {
    if (pickingStage === 'idle') {
      onRangeChange(key, key);
      setPickingStage('picking-end');
      setHoverDate(key);
    } else {
      const s = startDate || key;
      if (key < s) {
        onRangeChange(key, s);
      } else {
        onRangeChange(s, key);
      }
      setPickingStage('idle');
      setHoverDate('');
      setIsOpen(false);
    }
  };

  const handlePrevMonth = () => {
    setViewMonth((prev) =>
      prev.month === 1
        ? { year: prev.year - 1, month: 12 }
        : { year: prev.year, month: prev.month - 1 }
    );
  };

  const handleNextMonth = () => {
    setViewMonth((prev) =>
      prev.month === 12
        ? { year: prev.year + 1, month: 1 }
        : { year: prev.year, month: prev.month + 1 }
    );
  };

  const displayRangeText = (() => {
    if (!startDate && !endDate) {
      if (minDateKey === maxDateKey) return formatThaiShortDate(minDateKey);
      return `${formatThaiShortDate(minDateKey)} – ${formatThaiShortDate(maxDateKey)}`;
    }
    if (startDate && endDate) {
      if (startDate === endDate) return formatThaiShortDate(startDate);
      return `${formatThaiShortDate(startDate)} – ${formatThaiShortDate(endDate)}`;
    }
    if (startDate) return `ตั้งแต่ ${formatThaiShortDate(startDate)}`;
    return `ถึง ${formatThaiShortDate(endDate)}`;
  })();

  const isFiltered = Boolean(startDate || endDate);

  // Preview range calculation when picking end date
  const visualStart = (() => {
    if (pickingStage === 'picking-end' && startDate && hoverDate) {
      return hoverDate < startDate ? hoverDate : startDate;
    }
    return startDate;
  })();

  const visualEnd = (() => {
    if (pickingStage === 'picking-end' && startDate && hoverDate) {
      return hoverDate < startDate ? startDate : hoverDate;
    }
    return endDate;
  })();

  return (
    <div className="pt-4 mt-5 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      {/* Left: Label & Live Matched Count */}
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        <span className="font-medium text-slate-700">
          ช่วงเวลา ({dateColumnLabel})
        </span>
        <span aria-hidden="true" className="text-slate-300">
          ·
        </span>
        <span className="text-slate-500 tabular-nums">
          แสดง{' '}
          <strong className="font-semibold text-slate-800">
            {filteredRowsCount.toLocaleString('th-TH')}
          </strong>{' '}
          จาก {totalRows.toLocaleString('th-TH')} รายการ
        </span>
      </div>

      {/* Right: Quick Presets + Interactive Thai Calendar Trigger */}
      <div className="flex flex-wrap items-center gap-2.5">
        {/* Quick Preset Segmented Control */}
        <div
          role="group"
          aria-label="เลือกช่วงเวลาด่วน"
          className="inline-flex items-center flex-wrap gap-1 p-1 bg-slate-100 rounded-lg"
        >
          {presets.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  onRangeChange(preset.start, preset.end);
                  setPickingStage('idle');
                  setIsOpen(false);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Custom Thai Calendar Popover Trigger */}
        <div ref={containerRef} className="relative">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setIsOpen((prev) => !prev);
                setPickingStage('idle');
              }}
              aria-expanded={isOpen}
              className={`inline-flex items-center gap-2 h-9 px-3 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                isFiltered || isOpen
                  ? 'bg-teal-50/70 border-teal-600 text-teal-900'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Calendar
                className={`w-3.5 h-3.5 shrink-0 ${
                  isFiltered || isOpen ? 'text-teal-700' : 'text-slate-500'
                }`}
                aria-hidden="true"
              />
              <span>{displayRangeText}</span>
            </button>

            {isFiltered && (
              <button
                type="button"
                onClick={() => {
                  onRangeChange('', '');
                  setPickingStage('idle');
                  setIsOpen(false);
                }}
                aria-label="ล้างตัวกรองวันที่"
                title="แสดงทุกวัน"
                className="inline-flex items-center justify-center w-9 h-9 text-slate-500 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition-colors cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Thai Calendar Popover */}
          {isOpen && (
            <div
              role="dialog"
              aria-label="ปฏิทินเลือกช่วงวันที่"
              className="fixed inset-x-4 top-28 sm:inset-auto sm:absolute sm:right-0 sm:top-auto sm:mt-2 z-40 mx-auto max-w-[340px] sm:max-w-none sm:w-[324px] bg-white border border-slate-200 rounded-xl shadow-lg p-4"
            >
              {/* Popover Header: Month / Buddhist Year Navigation */}
              <div className="flex items-center justify-between gap-2 mb-3">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  aria-label="เดือนก่อนหน้า"
                  className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-display text-sm font-semibold text-slate-900 tabular-nums">
                  {THAI_MONTHS_FULL[viewMonth.month - 1]}{' '}
                  {viewMonth.year + 543}
                </span>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  aria-label="เดือนถัดไป"
                  className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Instruction prompt */}
              <p className="text-[11px] text-slate-500 text-center mb-2.5">
                {pickingStage === 'picking-end'
                  ? 'คลิกเลือกวันสิ้นสุด (หรือคลิกวันเดิมซ้ำเพื่อดูวันเดียว)'
                  : 'คลิกวันเริ่มต้นเพื่อเลือกช่วงวันที่ · จุดสีเขียวคือวันที่มีข้อมูล'}
              </p>

              {/* Weekday Headers */}
              <div className="grid grid-cols-7 gap-1 mb-1 text-center text-[11px] font-medium text-slate-400">
                {WEEKDAYS_TH.map((wd) => (
                  <div key={wd} className="py-1">
                    {wd}
                  </div>
                ))}
              </div>

              {/* Calendar Grid */}
              <div className="grid grid-cols-7 gap-y-1 text-xs tabular-nums">
                {calendarDays.map((cell, idx) => {
                  if (!cell) {
                    return <div key={`empty-${idx}`} className="h-9" />;
                  }

                  const isEdge =
                    (visualStart && cell.key === visualStart) ||
                    (visualEnd && cell.key === visualEnd);
                  const isInRange =
                    visualStart &&
                    visualEnd &&
                    cell.key > visualStart &&
                    cell.key < visualEnd;
                  const hasData = cell.count > 0;

                  return (
                    <button
                      key={cell.key}
                      type="button"
                      disabled={!cell.inBounds}
                      onClick={() => handleDayClick(cell.key)}
                      onMouseEnter={() => {
                        if (pickingStage === 'picking-end' && cell.inBounds) {
                          setHoverDate(cell.key);
                        }
                      }}
                      title={
                        hasData
                          ? `${formatThaiShortDate(cell.key)}: ${cell.count} รายการ`
                          : formatThaiShortDate(cell.key)
                      }
                      className={`relative h-9 flex flex-col items-center justify-center rounded-lg transition-colors ${
                        !cell.inBounds
                          ? 'text-slate-300 cursor-not-allowed'
                          : isEdge
                          ? 'bg-teal-700 text-white font-semibold cursor-pointer'
                          : isInRange
                          ? 'bg-teal-50 text-teal-900 font-medium cursor-pointer'
                          : hasData
                          ? 'text-slate-900 font-medium hover:bg-slate-100 cursor-pointer'
                          : 'text-slate-500 hover:bg-slate-50 cursor-pointer'
                      }`}
                    >
                      <span>{cell.day}</span>
                      {hasData && (
                        <span
                          className={`w-1 h-1 rounded-full mt-0.5 ${
                            isEdge ? 'bg-teal-200' : 'bg-teal-600'
                          }`}
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Popover Footer */}
              <div className="mt-3 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => {
                    onRangeChange('', '');
                    setPickingStage('idle');
                    setIsOpen(false);
                  }}
                  className="text-slate-600 hover:text-slate-900 font-medium cursor-pointer"
                >
                  ดูข้อมูลทั้งหมด
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    setPickingStage('idle');
                  }}
                  className="px-3 py-1 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer"
                >
                  ตกลง
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
