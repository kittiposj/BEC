import { ColumnMapping, SheetRow } from '../types/dashboard';

/**
 * Parses a CSV string into headers and row objects.
 * Supports UTF-8 BOM, Thai characters, quoted fields with commas,
 * escaped quotes (""), and multiline newlines (\n / \r\n) inside cells.
 */
export function parseCsvToJson(csvText: string): {
  headers: string[];
  rows: SheetRow[];
} {
  const cleaned = csvText.replace(/^\uFEFF/, '');
  const matrix: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const char = cleaned[i];
    const nextChar = cleaned[i + 1];

    if (inQuotes) {
      if (char === '"') {
        if (nextChar === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        currentRow.push(currentField);
        currentField = '';
      } else if (char === '\r') {
        if (nextChar === '\n') {
          i++;
        }
        currentRow.push(currentField);
        matrix.push(currentRow);
        currentRow = [];
        currentField = '';
      } else if (char === '\n') {
        currentRow.push(currentField);
        matrix.push(currentRow);
        currentRow = [];
        currentField = '';
      } else {
        currentField += char;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    matrix.push(currentRow);
  }

  // Filter completely blank trailing rows
  const nonEmptyMatrix = matrix.filter((row) =>
    row.some((cell) => cell.trim() !== '')
  );

  if (nonEmptyMatrix.length === 0) {
    return { headers: [], rows: [] };
  }

  const rawHeaders = nonEmptyMatrix[0];
  const seenHeaders = new Map<string, number>();
  const headers = rawHeaders.map((h, idx) => {
    const base = h.trim() || `คอลัมน์_${idx + 1}`;
    const count = seenHeaders.get(base) || 0;
    seenHeaders.set(base, count + 1);
    return count === 0 ? base : `${base} (${count + 1})`;
  });

  const rows: SheetRow[] = [];
  for (let r = 1; r < nonEmptyMatrix.length; r++) {
    const rawRow = nonEmptyMatrix[r];
    const rowObj: SheetRow = {};
    let hasContent = false;

    for (let c = 0; c < headers.length; c++) {
      const val = (rawRow[c] ?? '').trim();
      if (val !== '') hasContent = true;
      rowObj[headers[c]] = val;
    }

    if (hasContent) {
      rows.push(rowObj);
    }
  }

  return { headers, rows };
}

/**
 * Parses numeric strings supporting Thai currency symbols, commas, spaces,
 * percentages, and accounting negative parentheses e.g. "(1,250.50)".
 */
export function parseNumericValue(raw: string | undefined | null): number | null {
  if (raw === undefined || raw === null) return null;
  let str = String(raw).trim();
  if (!str || str === '-' || str === '—' || str.toLowerCase() === 'n/a') {
    return null;
  }

  // Support Google Forms Likert scale values like "5 = มากที่สุด", "4 = มาก"
  const likertMatch = str.match(/^([1-5])\s*=\s*[^\d\n]+$/);
  if (likertMatch) {
    return Number(likertMatch[1]);
  }

  let isNegative = false;
  if (str.startsWith('(') && str.endsWith(')')) {
    isNegative = true;
    str = str.slice(1, -1).trim();
  }

  // Strip common currency labels, commas, percent sign, and spaces
  str = str
    .replace(/[฿$€£¥,\s%]/g, '')
    .replace(/(บาท|THB|USD)/gi, '')
    .trim();

  if (!/^[+-]?\d+(\.\d+)?$/.test(str)) {
    return null;
  }

  const parsed = Number(str);
  if (!Number.isFinite(parsed)) return null;
  return isNegative ? -Math.abs(parsed) : parsed;
}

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

export interface ParsedDate {
  timestamp: number;
  dateKey: string;
  label: string;
}

/**
 * Parses date strings across ISO (YYYY-MM-DD), slash/dash (DD/MM/YYYY),
 * and Thai Buddhist Era years (e.g., 2569 -> 2026).
 */
export function parseDateValue(raw: string | undefined | null): ParsedDate | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Reject pure numbers (avoid treating "1200" as a timestamp/year)
  if (/^\d+(\.\d+)?$/.test(trimmed)) return null;

  let year: number | null = null;
  let month: number | null = null;
  let day: number | null = null;

  // Match YYYY-MM-DD or YYYY/MM/DD (with optional time)
  const isoMatch = trimmed.match(
    /^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s].*)?$/
  );
  if (isoMatch) {
    year = Number(isoMatch[1]);
    month = Number(isoMatch[2]);
    day = Number(isoMatch[3]);
  } else {
    // Match DD/MM/YYYY or DD-MM-YYYY (with optional ", HH:mm:ss" or space/T time)
    const dmyMatch = trimmed.match(
      /^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:[,\sT].*)?$/
    );
    if (dmyMatch) {
      const first = Number(dmyMatch[1]);
      const second = Number(dmyMatch[2]);
      year = Number(dmyMatch[3]);

      if (first > 12) {
        day = first;
        month = second;
      } else if (second > 12) {
        month = first;
        day = second;
      } else {
        // Default DD/MM/YYYY for Thai & standard Google Sheets locale
        day = first;
        month = second;
      }
    }
  }

  if (year !== null && month !== null && day !== null) {
    // Convert Buddhist Era (พ.ศ.) to Gregorian if year >= 2400
    if (year >= 2400) {
      year -= 543;
    }
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      const date = new Date(year, month - 1, day);
      if (
        !Number.isNaN(date.getTime()) &&
        date.getFullYear() === year &&
        date.getMonth() === month - 1
      ) {
        const yyyy = String(year);
        const mm = String(month).padStart(2, '0');
        const dd = String(day).padStart(2, '0');
        const buddhistShortYear = String((year + 543) % 100).padStart(2, '0');
        return {
          timestamp: date.getTime(),
          dateKey: `${yyyy}-${mm}-${dd}`,
          label: `${day} ${THAI_MONTHS_SHORT[month - 1]} ${buddhistShortYear}`,
        };
      }
    }
  }

  // Fallback native Date.parse for RFC/English month strings like "Jan 15, 2026"
  if (/[a-zA-Z]/.test(trimmed)) {
    const parsed = Date.parse(trimmed);
    if (!Number.isNaN(parsed)) {
      const date = new Date(parsed);
      const y = date.getFullYear();
      const m = date.getMonth() + 1;
      const d = date.getDate();
      const mm = String(m).padStart(2, '0');
      const dd = String(d).padStart(2, '0');
      const buddhistShortYear = String((y + 543) % 100).padStart(2, '0');
      return {
        timestamp: new Date(y, m - 1, d).getTime(),
        dateKey: `${y}-${mm}-${dd}`,
        label: `${d} ${THAI_MONTHS_SHORT[m - 1]} ${buddhistShortYear}`,
      };
    }
  }

  return null;
}

/**
 * Resolves a Google Sheets URL (either Publish to Web CSV, pubhtml, or normal shared URL)
 * into candidate CSV download URLs.
 */
export function resolveGoogleSheetCsvUrls(inputUrl: string): string[] {
  const trimmed = inputUrl.trim();
  if (!trimmed) return [];

  let urlObj: URL;
  try {
    urlObj = new URL(trimmed);
  } catch {
    throw new Error('รูปแบบ URL ไม่ถูกต้อง กรุณาตรวจสอบลิงก์อีกครั้ง');
  }

  const isGoogleSheets =
    urlObj.hostname.includes('docs.google.com') &&
    urlObj.pathname.includes('/spreadsheets/');

  if (!isGoogleSheets) {
    // Allow direct CSV URLs from any host
    return [trimmed];
  }

  // Extract gid from query params or hash (#gid=12345)
  const searchGid = urlObj.searchParams.get('gid');
  const hashMatch = urlObj.hash.match(/gid=(\d+)/);
  const gid = searchGid || (hashMatch ? hashMatch[1] : null);

  // Case 1: Published to Web URL (/spreadsheets/d/e/2PACX-.../pub or /pubhtml)
  const pubMatch = urlObj.pathname.match(/\/spreadsheets\/d\/e\/([^/]+)/);
  if (pubMatch) {
    const pubId = pubMatch[1];
    const base = `https://docs.google.com/spreadsheets/d/e/${pubId}/pub`;
    const params = new URLSearchParams();
    params.set('output', 'csv');
    if (gid) {
      params.set('gid', gid);
      params.set('single', 'true');
    }
    return [`${base}?${params.toString()}`];
  }

  // Case 2: Already an explicit CSV export/gviz URL
  if (
    urlObj.searchParams.get('output') === 'csv' ||
    urlObj.searchParams.get('format') === 'csv' ||
    urlObj.searchParams.get('tqx')?.includes('out:csv')
  ) {
    return [trimmed];
  }

  // Case 3: Standard Google Sheet URL (/spreadsheets/d/{ID}/edit...)
  const sheetMatch = urlObj.pathname.match(/\/spreadsheets\/d\/([^/]+)/);
  if (sheetMatch) {
    const sheetId = sheetMatch[1];
    const gidParam = gid ? `&gid=${gid}` : '';
    const gvizUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv${gidParam}`;
    const exportUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv${gid ? `&gid=${gid}` : ''}`;
    return [gvizUrl, exportUrl];
  }

  return [trimmed];
}

/**
 * Fetches CSV data from a Google Sheet URL (supporting fallback endpoints).
 */
export async function fetchGoogleSheetCsv(inputUrl: string): Promise<{
  headers: string[];
  rows: SheetRow[];
}> {
  const candidates = resolveGoogleSheetCsvUrls(inputUrl);
  if (candidates.length === 0) {
    throw new Error('กรุณาระบุ URL ของ Google Sheet');
  }

  let lastError: string | null = null;

  for (const candidateUrl of candidates) {
    try {
      const separator = candidateUrl.includes('?') ? '&' : '?';
      const bustUrl = `${candidateUrl}${separator}_ts=${Date.now()}`;
      const response = await fetch(bustUrl, {
        method: 'GET',
        mode: 'cors',
        cache: 'no-store',
      });

      if (!response.ok) {
        lastError = `เซิร์ฟเวอร์ตอบกลับสถานะ ${response.status}`;
        continue;
      }

      const text = await response.text();
      const trimmedLower = text.trim().slice(0, 200).toLowerCase();

      if (
        trimmedLower.startsWith('<!doctype html') ||
        trimmedLower.startsWith('<html')
      ) {
        lastError =
          'ไม่สามารถเข้าถึงข้อมูลได้ กรุณาตรวจสอบว่าเปิดแชร์ชีตเป็น "ทุกคนที่มีลิงก์" (Anyone with the link) หรือใช้ลิงก์ Publish to Web แบบ CSV';
        continue;
      }

      const parsed = parseCsvToJson(text);
      if (parsed.headers.length === 0) {
        lastError = 'ไม่พบหัวข้อคอลัมน์ในแถวแรกของชีต';
        continue;
      }

      return parsed;
    } catch (err) {
      lastError =
        err instanceof Error
          ? err.message
          : 'เกิดข้อผิดพลาดในการเชื่อมต่อกับ Google Sheets';
    }
  }

  throw new Error(
    lastError ||
      'ไม่สามารถโหลดข้อมูลจากลิงก์นี้ได้ กรุณาตรวจสอบสิทธิ์การแชร์แบบสาธารณะหรือลิงก์ Publish to Web (CSV)'
  );
}

/**
 * Automatically detects the best Category, Date, and Numeric columns
 * from the first 50 rows of the dataset.
 */
export function detectColumnMapping(
  headers: string[],
  rows: SheetRow[]
): ColumnMapping {
  if (headers.length === 0) {
    return { categoryColumn: '', dateColumn: '', numericColumn: '' };
  }

  const sample = rows.slice(0, 50);
  const sampleSize = Math.max(sample.length, 1);

  interface ColStats {
    header: string;
    numericRatio: number;
    dateRatio: number;
    uniqueCount: number;
    nonEmptyCount: number;
  }

  const stats: ColStats[] = headers.map((header) => {
    let numericHits = 0;
    let dateHits = 0;
    let nonEmptyCount = 0;
    const uniqueValues = new Set<string>();

    for (const row of sample) {
      const val = (row[header] ?? '').trim();
      if (!val) continue;
      nonEmptyCount++;
      uniqueValues.add(val);
      if (parseNumericValue(val) !== null) numericHits++;
      if (parseDateValue(val) !== null) dateHits++;
    }

    const denom = Math.max(nonEmptyCount, 1);
    return {
      header,
      numericRatio: numericHits / denom,
      dateRatio: dateHits / denom,
      uniqueCount: uniqueValues.size,
      nonEmptyCount,
    };
  });

  // 1. Detect Date Column
  const dateHintRegex = /(วันที่|date|time|วัน|เดือน|created|updated|period)/i;
  const dateCandidates = stats
    .filter((s) => s.dateRatio >= 0.5)
    .sort((a, b) => {
      const aHint = dateHintRegex.test(a.header) ? 1 : 0;
      const bHint = dateHintRegex.test(b.header) ? 1 : 0;
      if (aHint !== bHint) return bHint - aHint;
      return b.dateRatio - a.dateRatio;
    });
  const dateColumn =
    dateCandidates[0]?.header ||
    stats.find((s) => dateHintRegex.test(s.header))?.header ||
    '';

  // 2. Detect Numeric Column
  const numericHintRegex =
    /(ยอด|จำนวนเงิน|ราคา|มูลค่า|รายได้|ค่าใช้จ่าย|กำไร|amount|total|price|sales|revenue|value|cost|qty|score|count)/i;
  const idHintRegex = /^(id|no|รหัส|ลำดับ|code|#)$/i;

  const numericCandidates = stats
    .filter((s) => s.header !== dateColumn && s.numericRatio >= 0.5)
    .sort((a, b) => {
      const aIsId = idHintRegex.test(a.header.trim()) ? -1 : 0;
      const bIsId = idHintRegex.test(b.header.trim()) ? -1 : 0;
      if (aIsId !== bIsId) return bIsId - aIsId;

      const aHint = numericHintRegex.test(a.header) ? 1 : 0;
      const bHint = numericHintRegex.test(b.header) ? 1 : 0;
      if (aHint !== bHint) return bHint - aHint;

      return b.numericRatio - a.numericRatio;
    });
  const numericColumn =
    numericCandidates[0]?.header ||
    headers.find((h) => h !== dateColumn) ||
    headers[0];

  // 3. Detect Category Column
  const categoryHintRegex =
    /(สถานภาพ|หมวด|ประเภท|กลุ่ม|สาขา|แผนก|ช่องทาง|สินค้า|ภูมิภาค|สถานะ|category|group|type|branch|channel|region|status|department|product|role)/i;
  const multiSelectHintRegex = /(เลือกได้มากกว่า|multiple)/i;
  const textCandidates = stats
    .filter(
      (s) =>
        s.header !== dateColumn &&
        s.header !== numericColumn &&
        s.numericRatio < 0.5 &&
        s.dateRatio < 0.5
    )
    .sort((a, b) => {
      const aMultiPenalty = multiSelectHintRegex.test(a.header) ? -2 : 0;
      const bMultiPenalty = multiSelectHintRegex.test(b.header) ? -2 : 0;
      const aHint = (categoryHintRegex.test(a.header) ? 3 : 0) + aMultiPenalty;
      const bHint = (categoryHintRegex.test(b.header) ? 3 : 0) + bMultiPenalty;
      if (aHint !== bHint) return bHint - aHint;

      // Prefer moderate cardinality (repeated categories rather than unique IDs or multiline notes)
      const aRepeats = a.nonEmptyCount > a.uniqueCount ? 1 : 0;
      const bRepeats = b.nonEmptyCount > b.uniqueCount ? 1 : 0;
      if (aRepeats !== bRepeats) return bRepeats - aRepeats;

      const aScore = a.uniqueCount / sampleSize;
      const bScore = b.uniqueCount / sampleSize;
      return aScore - bScore;
    });

  const categoryColumn =
    textCandidates[0]?.header ||
    headers.find((h) => h !== dateColumn && h !== numericColumn) ||
    headers[0];

  return {
    categoryColumn,
    dateColumn,
    numericColumn,
  };
}

/**
 * Extracts a concise readable label from verbose Google Form headers
 * e.g. "(โปรดทำเครื่องหมาย...) [1ความสะอาดของห้องเรียน...]" -> "1. ความสะอาดของห้องเรียน..."
 */
export function cleanTopicLabel(header: string): string {
  const bracketMatch = header.match(/\[([^\]]+)\]\s*$/);
  if (bracketMatch) {
    const inner = bracketMatch[1].trim();
    return inner.replace(/^(\d+)([^\d.\s])/, '$1. $2');
  }
  return header
    .replace(/\s*\(เลือกได้มากกว่า\s*1\s*ข้อ\)\s*/g, '')
    .replace(/:$/, '')
    .trim();
}

/**
 * Splits Google Forms checkbox multi-select values by comma outside parentheses.
 */
export function splitMultiSelectValues(raw: string): string[] {
  const parts: string[] = [];
  let current = '';
  let depth = 0;

  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '(') depth++;
    else if (ch === ')' && depth > 0) depth--;

    if (ch === ',' && depth === 0) {
      const trimmed = current.trim();
      if (trimmed) parts.push(trimmed);
      current = '';
    } else {
      current += ch;
    }
  }
  const last = current.trim();
  if (last) parts.push(last);
  return parts;
}

/**
 * Formats numbers cleanly in Thai locale.
 */
export function formatNumber(
  value: number,
  options?: { maximumFractionDigits?: number; minimumFractionDigits?: number }
): string {
  return new Intl.NumberFormat('th-TH', {
    maximumFractionDigits: options?.maximumFractionDigits ?? 2,
    minimumFractionDigits: options?.minimumFractionDigits ?? 0,
  }).format(value);
}

/**
 * Exports current headers and rows to a UTF-8 BOM CSV file.
 */
export function exportToCsv(
  filename: string,
  headers: string[],
  rows: SheetRow[]
): void {
  const escapeCell = (val: string) => {
    const str = val ?? '';
    if (/[",\r\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => headers.map((h) => escapeCell(row[h] ?? '')).join(',')),
  ];

  const csvContent = '\uFEFF' + lines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
