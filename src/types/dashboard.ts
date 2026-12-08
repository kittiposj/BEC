export type SheetRow = Record<string, string>;

export interface ColumnMapping {
  categoryColumn: string;
  dateColumn: string;
  numericColumn: string;
}

export type SortDirection = 'asc' | 'desc';

export interface SortConfig {
  column: string;
  direction: SortDirection;
}

export interface KpiSummary {
  total: number;
  average: number;
  count: number;
  topCategory: {
    name: string;
    value: number;
    percentage: number;
  } | null;
}

export interface CategoryAggregate {
  name: string;
  value: number;
  count: number;
  percentage: number;
}

export interface TimeSeriesPoint {
  dateKey: string;
  label: string;
  timestamp: number;
  value: number;
  count: number;
}

export type DataSourceMode = 'mock' | 'google-sheet';
