import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { DashboardCharts } from './components/DashboardCharts';
import { DataSourceBar } from './components/DataSourceBar';
import { KpiGrid } from './components/KpiGrid';
import { SurveyInsights } from './components/SurveyInsights';
import { TopicInsightsSection } from './components/TopicInsightsSection';
import { TopBar } from './components/TopBar';
import { getMockSheetData } from './data/mockData';
import {
  CategoryAggregate,
  ColumnMapping,
  DataSourceMode,
  KpiSummary,
  SheetRow,
  TimeSeriesPoint,
} from './types/dashboard';
import {
  detectColumnMapping,
  fetchGoogleSheetCsv,
  parseDateValue,
  parseNumericValue,
} from './utils/csvParser';
import { analyzeSurveyDataset } from './utils/topicAnalyzer';

const STORAGE_URL_KEY = 'sheetpulse_last_url';
const STORAGE_MAPPING_KEY = 'sheetpulse_last_mapping';
const DEFAULT_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vQYquuiTAP9gny7YqlvHXPbtDcj0cBiF9ZrkQ2G-X4n0pyDgRi5pkWbWtWTWdqrGtTEjszxnCnjNLMw/pub?output=csv';
const FIXED_SURVEY_CATEGORY = '1.สถานภาพของท่าน';
const FIXED_SURVEY_DATE = 'ประทับเวลา';

export default function App() {
  const initialMock = useMemo(() => getMockSheetData(), []);
  const initialSavedUrl = useMemo(() => {
    try {
      const saved = localStorage.getItem(STORAGE_URL_KEY);
      if (saved === null) return DEFAULT_SHEET_URL;
      return saved;
    } catch {
      return DEFAULT_SHEET_URL;
    }
  }, []);

  const [urlInput, setUrlInput] = useState<string>(initialSavedUrl);
  const [activeUrl, setActiveUrl] = useState<string>(initialSavedUrl);
  const [sourceMode, setSourceMode] = useState<DataSourceMode>('mock');

  const [headers, setHeaders] = useState<string[]>(initialMock.headers);
  const [rows, setRows] = useState<SheetRow[]>(initialMock.rows);
  const [mapping, setMapping] = useState<ColumnMapping>(() =>
    detectColumnMapping(initialMock.headers, initialMock.rows)
  );

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(() => new Date());
  const [autoRefreshSec, setAutoRefreshSec] = useState<number>(0);
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  const applyNewDataset = useCallback(
    (
      nextHeaders: string[],
      nextRows: SheetRow[],
      preserveExistingMapping: boolean
    ) => {
      setHeaders(nextHeaders);
      setRows(nextRows);
      setLastUpdated(new Date());

      setMapping((prev) => {
        const hasFixedSurveyHeaders =
          nextHeaders.includes(FIXED_SURVEY_CATEGORY) &&
          nextHeaders.includes(FIXED_SURVEY_DATE);

        if (hasFixedSurveyHeaders) {
          const detected = detectColumnMapping(nextHeaders, nextRows);
          return {
            categoryColumn: FIXED_SURVEY_CATEGORY,
            dateColumn: FIXED_SURVEY_DATE,
            numericColumn:
              preserveExistingMapping &&
              prev.numericColumn &&
              nextHeaders.includes(prev.numericColumn)
                ? prev.numericColumn
                : detected.numericColumn,
          };
        }

        if (
          preserveExistingMapping &&
          prev.numericColumn &&
          nextHeaders.includes(prev.numericColumn) &&
          nextHeaders.includes(prev.categoryColumn) &&
          (prev.dateColumn === '' || nextHeaders.includes(prev.dateColumn))
        ) {
          return prev;
        }

        // Check if saved mapping from localStorage matches these headers
        if (!preserveExistingMapping) {
          try {
            const rawSaved = localStorage.getItem(STORAGE_MAPPING_KEY);
            if (rawSaved) {
              const saved = JSON.parse(rawSaved) as ColumnMapping;
              if (
                saved.numericColumn &&
                saved.categoryColumn &&
                saved.categoryColumn !== saved.dateColumn &&
                nextHeaders.includes(saved.numericColumn) &&
                nextHeaders.includes(saved.categoryColumn) &&
                (saved.dateColumn === '' ||
                  nextHeaders.includes(saved.dateColumn))
              ) {
                return saved;
              }
            }
          } catch {
            // Ignore malformed localStorage
          }
        }

        return detectColumnMapping(nextHeaders, nextRows);
      });
    },
    []
  );

  const loadFromGoogleSheet = useCallback(
    async (targetUrl: string, preserveMapping = false) => {
      const trimmed = targetUrl.trim();
      if (!trimmed) {
        setError('กรุณาวาง URL ของ Google Sheet ก่อนกดโหลดข้อมูล');
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        const result = await fetchGoogleSheetCsv(trimmed);
        try {
          localStorage.setItem(STORAGE_URL_KEY, trimmed);
        } catch {
          // Ignore storage quota errors
        }

        setActiveUrl(trimmed);
        setSourceMode('google-sheet');
        if (!preserveMapping) {
          setStartDate('');
          setEndDate('');
        }
        applyNewDataset(result.headers, result.rows, preserveMapping);
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'ไม่สามารถโหลดข้อมูลจาก Google Sheet ได้';
        setError(message);
      } finally {
        setIsLoading(false);
      }
    },
    [applyNewDataset]
  );

  // Auto-load saved Google Sheet URL on initial visit if present
  useEffect(() => {
    if (initialSavedUrl) {
      void loadFromGoogleSheet(initialSavedUrl, false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isMappingLocked =
    headers.includes(FIXED_SURVEY_CATEGORY) &&
    headers.includes(FIXED_SURVEY_DATE);

  // Save user-selected column mapping when in Google Sheet mode
  const handleMappingChange = useCallback(
    (next: ColumnMapping) => {
      if (isMappingLocked) return;
      setMapping((prev) => {
        if (prev.dateColumn !== next.dateColumn) {
          setStartDate('');
          setEndDate('');
        }
        return next;
      });
      if (sourceMode === 'google-sheet') {
        try {
          localStorage.setItem(STORAGE_MAPPING_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage quota errors
        }
      }
    },
    [isMappingLocked, sourceMode]
  );

  const handleLoadSubmit = useCallback(
    (e?: React.FormEvent) => {
      if (e) e.preventDefault();
      void loadFromGoogleSheet(urlInput, false);
    },
    [loadFromGoogleSheet, urlInput]
  );

  const handleRefresh = useCallback(() => {
    if (sourceMode === 'google-sheet' && activeUrl) {
      void loadFromGoogleSheet(activeUrl, true);
      return;
    }
    if (urlInput.trim() && urlInput.trim() !== activeUrl) {
      void loadFromGoogleSheet(urlInput, false);
      return;
    }
    // Refresh mock data timestamp cleanly
    const mock = getMockSheetData();
    applyNewDataset(mock.headers, mock.rows, true);
    setError(null);
  }, [activeUrl, applyNewDataset, loadFromGoogleSheet, sourceMode, urlInput]);

  const handleUseMockData = useCallback(() => {
    try {
      localStorage.setItem(STORAGE_URL_KEY, '');
      localStorage.removeItem(STORAGE_MAPPING_KEY);
    } catch {
      // Ignore storage errors
    }
    setActiveUrl('');
    setUrlInput('');
    setSourceMode('mock');
    setError(null);
    setStartDate('');
    setEndDate('');
    const mock = getMockSheetData();
    applyNewDataset(mock.headers, mock.rows, false);
  }, [applyNewDataset]);

  // Real-time auto-refresh interval
  useEffect(() => {
    if (autoRefreshSec <= 0 || sourceMode !== 'google-sheet' || !activeUrl) {
      return;
    }
    const timerId = window.setInterval(() => {
      void loadFromGoogleSheet(activeUrl, true);
    }, autoRefreshSec * 1000);

    return () => window.clearInterval(timerId);
  }, [activeUrl, autoRefreshSec, loadFromGoogleSheet, sourceMode]);

  // Date bounds & per-day counts from all rows for Thai calendar picker
  const dateBounds = useMemo(() => {
    const counts: Record<string, number> = {};
    if (!mapping.dateColumn) {
      return { minDateKey: '', maxDateKey: '', dateCounts: counts };
    }
    let minKey = '';
    let maxKey = '';
    for (const row of rows) {
      const parsed = parseDateValue(row[mapping.dateColumn]);
      if (!parsed) continue;
      counts[parsed.dateKey] = (counts[parsed.dateKey] ?? 0) + 1;
      if (!minKey || parsed.dateKey < minKey) minKey = parsed.dateKey;
      if (!maxKey || parsed.dateKey > maxKey) maxKey = parsed.dateKey;
    }
    return { minDateKey: minKey, maxDateKey: maxKey, dateCounts: counts };
  }, [rows, mapping.dateColumn]);

  // Filter rows by selected date range
  const filteredRows = useMemo(() => {
    if (!mapping.dateColumn || (!startDate && !endDate)) {
      return rows;
    }
    return rows.filter((row) => {
      const parsed = parseDateValue(row[mapping.dateColumn]);
      if (!parsed) return false;
      if (startDate && parsed.dateKey < startDate) return false;
      if (endDate && parsed.dateKey > endDate) return false;
      return true;
    });
  }, [rows, mapping.dateColumn, startDate, endDate]);

  // Category Aggregates
  const categoryAggregates: CategoryAggregate[] = useMemo(() => {
    if (!mapping.categoryColumn || !mapping.numericColumn) return [];
    const map = new Map<string, { value: number; count: number }>();

    for (const row of filteredRows) {
      const cat = (row[mapping.categoryColumn] ?? '').trim() || 'ไม่ระบุ';
      const num = parseNumericValue(row[mapping.numericColumn]);
      const current = map.get(cat) ?? { value: 0, count: 0 };
      current.count += 1;
      if (num !== null) {
        current.value += num;
      }
      map.set(cat, current);
    }

    const totalPositive = Array.from(map.values()).reduce(
      (sum, item) => sum + Math.max(0, item.value),
      0
    );

    return Array.from(map.entries())
      .map(([name, info]) => ({
        name,
        value: info.value,
        count: info.count,
        percentage:
          totalPositive > 0
            ? (Math.max(0, info.value) / totalPositive) * 100
            : 0,
      }))
      .sort((a, b) => b.value - a.value);
  }, [filteredRows, mapping.categoryColumn, mapping.numericColumn]);

  // Time Series Aggregates
  const timeSeriesData: TimeSeriesPoint[] = useMemo(() => {
    if (!mapping.dateColumn || !mapping.numericColumn) return [];
    const map = new Map<
      string,
      { timestamp: number; label: string; value: number; count: number }
    >();

    for (const row of filteredRows) {
      const parsedDate = parseDateValue(row[mapping.dateColumn]);
      if (!parsedDate) continue;
      const num = parseNumericValue(row[mapping.numericColumn]);

      const current = map.get(parsedDate.dateKey) ?? {
        timestamp: parsedDate.timestamp,
        label: parsedDate.label,
        value: 0,
        count: 0,
      };
      current.count += 1;
      if (num !== null) {
        current.value += num;
      }
      map.set(parsedDate.dateKey, current);
    }

    return Array.from(map.entries())
      .map(([dateKey, info]) => ({
        dateKey,
        label: info.label,
        timestamp: info.timestamp,
        value: info.value,
        count: info.count,
      }))
      .sort((a, b) => a.timestamp - b.timestamp);
  }, [filteredRows, mapping.dateColumn, mapping.numericColumn]);

  // KPI Summary
  const kpiSummary: KpiSummary = useMemo(() => {
    let total = 0;
    let validNumericCount = 0;

    for (const row of filteredRows) {
      const num = parseNumericValue(row[mapping.numericColumn]);
      if (num !== null) {
        total += num;
        validNumericCount += 1;
      }
    }

    const average = validNumericCount > 0 ? total / validNumericCount : 0;
    const top = categoryAggregates[0];

    return {
      total,
      average,
      count: filteredRows.length,
      topCategory: top
        ? {
            name: top.name,
            value: top.value,
            percentage: top.percentage,
          }
        : null,
    };
  }, [filteredRows, mapping.numericColumn, categoryAggregates]);

  // Survey analysis (activates automatically for Likert-scale evaluation sheets)
  const surveyAnalysis = useMemo(
    () => analyzeSurveyDataset(headers, filteredRows, mapping),
    [headers, filteredRows, mapping]
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <TopBar
        onRefresh={handleRefresh}
        isLoading={isLoading}
        isSurvey={surveyAnalysis.isSurvey}
      />

      <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        <DataSourceBar
          urlInput={urlInput}
          onUrlInputChange={setUrlInput}
          onLoadSheet={handleLoadSubmit}
          onUseMockData={handleUseMockData}
          onRefresh={handleRefresh}
          isLoading={isLoading}
          error={error}
          sourceMode={sourceMode}
          lastUpdated={lastUpdated}
          totalRows={rows.length}
          totalColumns={headers.length}
          headers={headers}
          mapping={mapping}
          onMappingChange={handleMappingChange}
          autoRefreshSec={autoRefreshSec}
          onAutoRefreshChange={setAutoRefreshSec}
          startDate={startDate}
          endDate={endDate}
          minDateKey={dateBounds.minDateKey}
          maxDateKey={dateBounds.maxDateKey}
          dateCounts={dateBounds.dateCounts}
          filteredRowsCount={filteredRows.length}
          onDateRangeChange={(nextStart, nextEnd) => {
            setStartDate(nextStart);
            setEndDate(nextEnd);
          }}
          isSurvey={surveyAnalysis.isSurvey}
          isMappingLocked={isMappingLocked}
        />

        <KpiGrid
          kpi={kpiSummary}
          mapping={mapping}
          isLoading={isLoading}
          uniqueCategoriesCount={categoryAggregates.length}
          surveyAnalysis={surveyAnalysis}
        />

        {surveyAnalysis.isSurvey ? (
          <SurveyInsights
            analysis={surveyAnalysis}
            rows={filteredRows}
            categoryColumn={mapping.categoryColumn}
            isLoading={isLoading}
          />
        ) : (
          <>
            <DashboardCharts
              categoryData={categoryAggregates}
              timeSeriesData={timeSeriesData}
              mapping={mapping}
              isLoading={isLoading}
              isSurvey={false}
            />
            <TopicInsightsSection
              headers={headers}
              rows={filteredRows}
              mapping={mapping}
              isLoading={isLoading}
            />
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>SheetPulse · Google Sheets Real-time Dashboard</span>
          <span>รองรับไฟล์ CSV ภาษาไทย ตัวเลขที่มีลูกน้ำ และข้อความหลายบรรทัด</span>
        </div>
      </footer>
    </div>
  );
}
