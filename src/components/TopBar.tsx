import { RefreshCw } from 'lucide-react';

interface TopBarProps {
  onRefresh: () => void;
  isLoading: boolean;
  isSurvey?: boolean;
}

export function TopBar({ onRefresh, isLoading, isSurvey = false }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 min-h-16 py-2 flex items-center justify-between gap-3 sm:gap-6">
        {/* Zone 1: Brand wordmark */}
        <a
          href="#overview"
          className="font-display text-sm sm:text-base font-semibold tracking-tight text-slate-900 leading-snug min-w-0 max-w-md line-clamp-2"
        >
          แบบสำรวจความพึงพอใจด้านความสะอาดและการปฏิบัติงานของพนักงานทำความสะอาด
        </a>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="เมนูหลัก"
          className="hidden xl:flex items-center gap-5 text-sm font-medium text-slate-600 shrink-0"
        >
          {isSurvey ? (
            <>
              <a
                href="#datasource"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                รายงานผลการประเมินความพึงพอใจ
              </a>
              <a
                href="#part1"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                ส่วนที่ 1 ผู้ตอบ
              </a>
              <a
                href="#part2"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                ส่วนที่ 2 ผลประเมิน
              </a>
              <a
                href="#part3"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                ส่วนที่ 3 ข้อเสนอแนะ
              </a>
            </>
          ) : (
            <>
              <a
                href="#datasource"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                รายงานและช่วงเวลา
              </a>
              <a
                href="#overview"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                ภาพรวมผลประเมิน
              </a>
              <a
                href="#topics"
                className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
              >
                รายละเอียดรายหัวข้อ
              </a>
            </>
          )}
        </nav>

        {/* Zone 3: 1 Primary Action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
          >
            <RefreshCw
              className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>รีเฟรชข้อมูล</span>
          </button>
        </div>
      </div>

      {/* Mobile / Tablet Quick Section Navigation Strip */}
      <nav
        aria-label="เมนูลัดบนมือถือ"
        className="xl:hidden border-t border-slate-100 bg-slate-50/80 px-4 py-2 flex items-center gap-4 overflow-x-auto text-xs font-medium text-slate-600"
      >
        {isSurvey ? (
          <>
            <a
              href="#datasource"
              className="hover:text-teal-800 whitespace-nowrap shrink-0 py-0.5"
            >
              ช่วงเวลา & ภาพรวม
            </a>
            <a
              href="#part1"
              className="hover:text-teal-800 whitespace-nowrap shrink-0 py-0.5"
            >
              ส่วนที่ 1 ผู้ตอบ
            </a>
            <a
              href="#part2"
              className="hover:text-teal-800 whitespace-nowrap shrink-0 py-0.5"
            >
              ส่วนที่ 2 ผลประเมิน 13 ข้อ
            </a>
            <a
              href="#part3"
              className="hover:text-teal-800 whitespace-nowrap shrink-0 py-0.5"
            >
              ส่วนที่ 3 ข้อเสนอแนะ
            </a>
          </>
        ) : (
          <>
            <a
              href="#datasource"
              className="hover:text-teal-800 whitespace-nowrap shrink-0 py-0.5"
            >
              รายงานและช่วงเวลา
            </a>
            <a
              href="#overview"
              className="hover:text-teal-800 whitespace-nowrap shrink-0 py-0.5"
            >
              ภาพรวมผลประเมิน
            </a>
            <a
              href="#topics"
              className="hover:text-teal-800 whitespace-nowrap shrink-0 py-0.5"
            >
              รายละเอียดรายหัวข้อ
            </a>
          </>
        )}
      </nav>
    </header>
  );
}
