import React, { useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Database,
  Link2,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { ColumnMapping, DataSourceMode } from '../types/dashboard';
import { cleanTopicLabel } from '../utils/csvParser';
import { DateRangePicker } from './DateRangePicker';

interface DataSourceBarProps {
  urlInput: string;
  onUrlInputChange: (val: string) => void;
  onLoadSheet: (e?: React.FormEvent) => void;
  onUseMockData: () => void;
  onRefresh: () => void;
  isLoading: boolean;
  error: string | null;
  sourceMode: DataSourceMode;
  lastUpdated: Date | null;
  totalRows: number;
  totalColumns: number;
  headers: string[];
  mapping: ColumnMapping;
  onMappingChange: (next: ColumnMapping) => void;
  autoRefreshSec: number;
  onAutoRefreshChange: (sec: number) => void;
  startDate: string;
  endDate: string;
  minDateKey: string;
  maxDateKey: string;
  dateCounts: Record<string, number>;
  filteredRowsCount: number;
  onDateRangeChange: (start: string, end: string) => void;
  isSurvey?: boolean;
  isMappingLocked?: boolean;
}

export function DataSourceBar({
  urlInput,
  onUrlInputChange,
  onLoadSheet,
  onUseMockData,
  onRefresh,
  isLoading,
  error,
  sourceMode,
  lastUpdated,
  totalRows,
  totalColumns,
  headers,
  mapping,
  onMappingChange,
  autoRefreshSec,
  onAutoRefreshChange,
  startDate,
  endDate,
  minDateKey,
  maxDateKey,
  dateCounts,
  filteredRowsCount,
  onDateRangeChange,
  isSurvey = false,
  isMappingLocked = false,
}: DataSourceBarProps) {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const formattedTime = lastUpdated
    ? lastUpdated.toLocaleTimeString('th-TH', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : '-';

  return (
    <section
      id="datasource"
      aria-label="รายงานผลและช่วงเวลาประเมิน"
      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 scroll-mt-28 lg:scroll-mt-20"
    >
      {/* Executive Report Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <ClipboardCheck
              className="w-5 h-5 text-teal-700 shrink-0"
              aria-hidden="true"
            />
            <h1 className="font-display text-lg sm:text-xl font-semibold text-slate-900 tracking-tight">
              {isSurvey
                ? 'รายงานผลการประเมินความพึงพอใจ'
                : 'รายงานสรุปผลข้อมูลแบบเรียลไทม์'}
            </h1>
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 tabular-nums">
            <span className="font-medium text-slate-700">
              {sourceMode === 'mock'
                ? 'ชุดข้อมูลตัวอย่าง'
                : 'ซิงค์ข้อมูลจาก Google Sheets'}
            </span>
            <span aria-hidden="true">·</span>
            <span>ทั้งหมด {totalRows.toLocaleString('th-TH')} รายการ</span>
            {!isSurvey && (
              <>
                <span aria-hidden="true">·</span>
                <span>{totalColumns} คอลัมน์</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>อัปเดตล่าสุด {formattedTime}</span>
            {autoRefreshSec > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-teal-700 font-medium">
                  ซิงค์อัตโนมัติทุก{' '}
                  {autoRefreshSec >= 60
                    ? `${autoRefreshSec / 60} นาที`
                    : `${autoRefreshSec} วินาที`}
                </span>
              </>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsSettingsOpen((prev) => !prev)}
          aria-expanded={isSettingsOpen}
          aria-controls="datasource-settings-panel"
          className="inline-flex items-center justify-center gap-1.5 h-9 px-3 text-xs font-medium text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-center"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
          <span>{isSettingsOpen ? 'ซ่อนการตั้งค่า' : 'ตั้งค่าแหล่งข้อมูล'}</span>
          {isSettingsOpen ? (
            <ChevronUp className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Collapsible Google Sheets Connection & Settings */}
      {isSettingsOpen && (
        <div
          id="datasource-settings-panel"
          className="mt-4 p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
            <div className="flex items-center gap-2">
              <Link2 className="w-4 h-4 text-teal-700 shrink-0" aria-hidden="true" />
              <h2 className="font-display text-sm font-semibold text-slate-800">
                เชื่อมต่อข้อมูล Google Sheets
              </h2>
            </div>
            <p className="text-xs text-slate-500">
              วางลิงก์ Publish to Web (CSV) หรือลิงก์ Google Sheets ที่เปิดสาธารณะ
            </p>
          </div>

          <form
            onSubmit={onLoadSheet}
            className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5"
          >
            <div className="relative flex-1 min-w-0">
              <label htmlFor="sheet-url-input" className="sr-only">
                URL ของ Google Sheet
              </label>
              <input
                id="sheet-url-input"
                type="url"
                value={urlInput}
                onChange={(e) => onUrlInputChange(e.target.value)}
                placeholder="วางลิงก์ Google Sheet (Publish to Web CSV หรือลิงก์แชร์สาธารณะ เช่น https://docs.google.com/spreadsheets/d/...)"
                className="w-full h-10 px-3.5 text-sm text-slate-900 placeholder:text-slate-400 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 transition-colors"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="submit"
                disabled={isLoading || !urlInput.trim()}
                className="inline-flex items-center justify-center gap-2 h-10 px-4 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Database className="w-4 h-4" aria-hidden="true" />
                <span>ดึงข้อมูลจากลิงก์</span>
              </button>

              <button
                type="button"
                onClick={onRefresh}
                disabled={isLoading}
                className="inline-flex items-center justify-center gap-2 h-10 px-3.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <RefreshCw
                  className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>รีเฟรช</span>
              </button>

              <div className="flex items-center gap-2 h-10 px-3 bg-white border border-slate-200 rounded-lg">
                <label
                  htmlFor="auto-refresh-select"
                  className="text-xs text-slate-500 whitespace-nowrap"
                >
                  ซิงค์อัตโนมัติ
                </label>
                <select
                  id="auto-refresh-select"
                  value={autoRefreshSec}
                  onChange={(e) => onAutoRefreshChange(Number(e.target.value))}
                  className="text-xs font-medium text-slate-800 bg-transparent focus:outline-none cursor-pointer"
                >
                  <option value={0}>ปิด</option>
                  <option value={30}>ทุก 30 วินาที</option>
                  <option value={60}>ทุก 1 นาที</option>
                  <option value={300}>ทุก 5 นาที</option>
                </select>
              </div>

              {sourceMode === 'google-sheet' && (
                <button
                  type="button"
                  onClick={onUseMockData}
                  className="inline-flex items-center justify-center gap-1.5 h-10 px-3 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ใช้ข้อมูลตัวอย่าง</span>
                </button>
              )}
            </div>
          </form>

          {/* Dynamic Column Mapping (hidden when mapping is locked for this sheet) */}
          {headers.length > 0 && !isMappingLocked && (
            <div className="pt-4 border-t border-slate-200">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 mb-3">
                <h3 className="font-display text-xs font-semibold text-slate-800">
                  ตั้งค่าคอลัมน์สำหรับแสดงผลกราฟ (Dynamic Mapping)
                </h3>
                <p className="text-xs text-slate-500">
                  ตรวจจับหัวข้อคอลัมน์อัตโนมัติจากแถวแรก สามารถปรับเปลี่ยนแกนได้ทันที
                </p>
              </div>

              <div
                className={`grid grid-cols-1 gap-3.5 ${
                  isSurvey ? 'sm:grid-cols-2' : 'sm:grid-cols-3'
                }`}
              >
                <div>
                  <label
                    htmlFor="map-category"
                    className="block text-xs font-medium text-slate-600 mb-1.5"
                  >
                    แกนหมวดหมู่ (Category / Group)
                  </label>
                  <select
                    id="map-category"
                    value={mapping.categoryColumn}
                    onChange={(e) =>
                      onMappingChange({
                        ...mapping,
                        categoryColumn: e.target.value,
                      })
                    }
                    className="w-full h-10 px-3 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 cursor-pointer"
                  >
                    {headers.map((header) => (
                      <option key={header} value={header}>
                        {cleanTopicLabel(header)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="map-date"
                    className="block text-xs font-medium text-slate-600 mb-1.5"
                  >
                    แกนวันที่ (Date)
                  </label>
                  <select
                    id="map-date"
                    value={mapping.dateColumn}
                    onChange={(e) =>
                      onMappingChange({ ...mapping, dateColumn: e.target.value })
                    }
                    className="w-full h-10 px-3 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 cursor-pointer"
                  >
                    <option value="">ไม่ระบุคอลัมน์วันที่</option>
                    {headers.map((header) => (
                      <option key={header} value={header}>
                        {cleanTopicLabel(header)}
                      </option>
                    ))}
                  </select>
                </div>

                {!isSurvey && (
                  <div>
                    <label
                      htmlFor="map-numeric"
                      className="block text-xs font-medium text-slate-600 mb-1.5"
                    >
                      ค่าตัวเลข (Numeric Value)
                    </label>
                    <select
                      id="map-numeric"
                      value={mapping.numericColumn}
                      onChange={(e) =>
                        onMappingChange({
                          ...mapping,
                          numericColumn: e.target.value,
                        })
                      }
                      className="w-full h-10 px-3 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/15 cursor-pointer"
                    >
                      {headers.map((header) => (
                        <option key={header} value={header}>
                          {cleanTopicLabel(header)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Error Message (always visible if loading fails) */}
      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 p-3.5 text-sm text-rose-800 bg-rose-50 border border-rose-200 rounded-lg"
        >
          <AlertCircle className="w-4 h-4 text-rose-600 mt-0.5 shrink-0" aria-hidden="true" />
          <div className="leading-relaxed">{error}</div>
        </div>
      )}

      {/* Date Range Filter Row (always visible) */}
      {mapping.dateColumn && minDateKey && maxDateKey && (
        <DateRangePicker
          startDate={startDate}
          endDate={endDate}
          minDateKey={minDateKey}
          maxDateKey={maxDateKey}
          dateCounts={dateCounts}
          totalRows={totalRows}
          filteredRowsCount={filteredRowsCount}
          dateColumnLabel={cleanTopicLabel(mapping.dateColumn)}
          onRangeChange={onDateRangeChange}
        />
      )}
    </section>
  );
}
