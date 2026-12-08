import { ColumnMapping, SheetRow } from '../types/dashboard';
import {
  cleanTopicLabel,
  parseDateValue,
  parseNumericValue,
  splitMultiSelectValues,
} from './csvParser';

export type TopicType = 'category' | 'numeric' | 'date' | 'text';

export interface CategoryBucket {
  name: string;
  count: number;
  sum: number;
  percentageByCount: number;
  percentageBySum: number;
}

export interface NumericHistogramBin {
  rangeLabel: string;
  count: number;
  min: number;
  max: number;
}

export interface TopicSummary {
  header: string;
  displayLabel: string;
  type: TopicType;
  isMultiSelect?: boolean;
  totalRows: number;
  nonEmptyCount: number;
  emptyCount: number;
  uniqueCount: number;
  buckets?: CategoryBucket[];
  topBucketByCount?: CategoryBucket;
  topBucketBySum?: CategoryBucket;
  sum?: number;
  average?: number;
  median?: number;
  min?: number;
  max?: number;
  histogram?: NumericHistogramBin[];
  earliestLabel?: string;
  latestLabel?: string;
  activeDaysCount?: number;
  peakDateLabel?: string;
  peakDateValue?: number;
  dateTrend?: { label: string; value: number; count: number }[];
  sampleValues?: string[];
}

export interface GroupDetailSummary {
  name: string;
  count: number;
  sum: number;
  average: number;
  min: number;
  max: number;
  percentage: number;
}

export interface LikertLevelCount {
  score: 1 | 2 | 3 | 4 | 5;
  label: string;
  count: number;
  percentage: number;
}

export interface SurveyQuestionSummary {
  header: string;
  shortLabel: string;
  average: number;
  count: number;
  ratingLabel: string;
  distribution: LikertLevelCount[];
}

export interface FeedbackEntry {
  text: string;
  role: string;
  dateLabel: string;
  area: string;
}

export interface FeedbackTopicGroup {
  header: string;
  shortLabel: string;
  entries: FeedbackEntry[];
}

export interface SurveyAnalysis {
  isSurvey: boolean;
  totalResponses: number;
  overallAverage: number;
  overallRatingLabel: string;
  overallDistribution: LikertLevelCount[];
  questions: SurveyQuestionSummary[];
  highestQuestion: SurveyQuestionSummary | null;
  lowestQuestion: SurveyQuestionSummary | null;
  multiSelectTopics: TopicSummary[];
  feedbackGroups: FeedbackTopicGroup[];
}

const LIKERT_LEVEL_LABELS: Record<1 | 2 | 3 | 4 | 5, string> = {
  5: '5 = มากที่สุด',
  4: '4 = มาก',
  3: '3 = ปานกลาง',
  2: '2 = น้อย',
  1: '1 = น้อยที่สุด',
};

export function getRatingInterpretation(avg: number): string {
  if (avg >= 4.5) return 'ดีมาก (มากที่สุด)';
  if (avg >= 3.5) return 'ดี (มาก)';
  if (avg >= 2.5) return 'ปานกลาง';
  if (avg >= 1.5) return 'ควรปรับปรุง (น้อย)';
  return 'ต้องปรับปรุงเร่งด่วน (น้อยที่สุด)';
}

function isLikertValue(raw: string): number | null {
  const trimmed = raw.trim();
  const match = trimmed.match(/^([1-5])\s*=\s*[^\d\n]+$/);
  if (match) return Number(match[1]);
  return null;
}

function isLikelyMultiSelectColumn(header: string, rawValues: string[]): boolean {
  if (/เลือกได้มากกว่า\s*1|multiple/i.test(header)) return true;
  if (rawValues.length < 3) return false;

  let rowsWithMultipleParts = 0;
  const tokenFreq = new Map<string, number>();

  for (const val of rawValues) {
    const parts = splitMultiSelectValues(val);
    if (parts.length > 1) rowsWithMultipleParts++;
    for (const p of parts) {
      tokenFreq.set(p, (tokenFreq.get(p) ?? 0) + 1);
    }
  }

  const multiRatio = rowsWithMultipleParts / rawValues.length;
  const repeatedTokens = Array.from(tokenFreq.values()).filter((c) => c > 1).length;
  return multiRatio >= 0.25 && repeatedTokens >= 2;
}

function calculateMedian(sortedNums: number[]): number {
  if (sortedNums.length === 0) return 0;
  const mid = Math.floor(sortedNums.length / 2);
  if (sortedNums.length % 2 === 0) {
    return (sortedNums[mid - 1] + sortedNums[mid]) / 2;
  }
  return sortedNums[mid];
}

function buildHistogram(values: number[]): NumericHistogramBin[] {
  if (values.length === 0) return [];
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);

  if (minVal === maxVal) {
    return [
      {
        rangeLabel: new Intl.NumberFormat('th-TH', {
          maximumFractionDigits: 1,
        }).format(minVal),
        count: values.length,
        min: minVal,
        max: maxVal,
      },
    ];
  }

  const binCount = Math.min(6, Math.max(3, Math.ceil(Math.sqrt(values.length))));
  const step = (maxVal - minVal) / binCount;

  const formatShort = (n: number) => {
    if (Math.abs(n) >= 1_000_000) {
      return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
    }
    if (Math.abs(n) >= 1_000) {
      return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
    }
    return new Intl.NumberFormat('th-TH', { maximumFractionDigits: 1 }).format(
      n
    );
  };

  const bins: NumericHistogramBin[] = Array.from({ length: binCount }, (_, i) => {
    const start = minVal + i * step;
    const end = i === binCount - 1 ? maxVal : minVal + (i + 1) * step;
    return {
      rangeLabel: `${formatShort(start)}–${formatShort(end)}`,
      count: 0,
      min: start,
      max: end,
    };
  });

  for (const val of values) {
    let idx = Math.floor((val - minVal) / step);
    if (idx >= binCount) idx = binCount - 1;
    if (idx < 0) idx = 0;
    bins[idx].count += 1;
  }

  return bins;
}

/**
 * Analyzes whether the dataset is a Likert-scale Survey (like Google Forms)
 * and builds full question rankings, 5-level distributions, multi-select breakdowns,
 * and open-ended feedback lists.
 */
export function analyzeSurveyDataset(
  headers: string[],
  rows: SheetRow[],
  mapping: ColumnMapping
): SurveyAnalysis {
  const likertHeaders: string[] = [];
  const openFeedbackHeaders: string[] = [];

  for (const header of headers) {
    if (header === mapping.dateColumn) continue;
    let nonEmpty = 0;
    let likertHits = 0;
    let totalLen = 0;
    const uniqueVals = new Set<string>();

    for (const row of rows) {
      const val = (row[header] ?? '').trim();
      if (!val) continue;
      nonEmpty++;
      totalLen += val.length;
      uniqueVals.add(val);
      if (isLikertValue(val) !== null) {
        likertHits++;
      }
    }

    if (nonEmpty > 0 && likertHits / nonEmpty >= 0.6) {
      likertHeaders.push(header);
    } else if (
      nonEmpty > 0 &&
      (totalLen / nonEmpty > 28 ||
        /(ประทับใจ|คำชม|ข้อเสนอแนะ|ปรับปรุง|ความเห็น|หมายเหตุ|comment|feedback|suggestion)/i.test(
          header
        )) &&
      !isLikelyMultiSelectColumn(
        header,
        rows.map((r) => (r[header] ?? '').trim()).filter(Boolean)
      )
    ) {
      openFeedbackHeaders.push(header);
    }
  }

  if (likertHeaders.length < 2) {
    return {
      isSurvey: false,
      totalResponses: rows.length,
      overallAverage: 0,
      overallRatingLabel: '',
      overallDistribution: [],
      questions: [],
      highestQuestion: null,
      lowestQuestion: null,
      multiSelectTopics: [],
      feedbackGroups: [],
    };
  }

  const overallCounts: Record<1 | 2 | 3 | 4 | 5, number> = {
    5: 0,
    4: 0,
    3: 0,
    2: 0,
    1: 0,
  };
  let overallSum = 0;
  let overallCount = 0;

  const questions: SurveyQuestionSummary[] = likertHeaders.map((header) => {
    const counts: Record<1 | 2 | 3 | 4 | 5, number> = {
      5: 0,
      4: 0,
      3: 0,
      2: 0,
      1: 0,
    };
    let sum = 0;
    let count = 0;

    for (const row of rows) {
      const score = isLikertValue(row[header] ?? '');
      if (score && score >= 1 && score <= 5) {
        const s = score as 1 | 2 | 3 | 4 | 5;
        counts[s] += 1;
        overallCounts[s] += 1;
        sum += s;
        count += 1;
        overallSum += s;
        overallCount += 1;
      }
    }

    const average = count > 0 ? sum / count : 0;
    const distribution: LikertLevelCount[] = ([5, 4, 3, 2, 1] as const).map(
      (score) => ({
        score,
        label: LIKERT_LEVEL_LABELS[score],
        count: counts[score],
        percentage: count > 0 ? (counts[score] / count) * 100 : 0,
      })
    );

    return {
      header,
      shortLabel: cleanTopicLabel(header),
      average,
      count,
      ratingLabel: getRatingInterpretation(average),
      distribution,
    };
  });

  const overallAverage = overallCount > 0 ? overallSum / overallCount : 0;
  const overallDistribution: LikertLevelCount[] = (
    [5, 4, 3, 2, 1] as const
  ).map((score) => ({
    score,
    label: LIKERT_LEVEL_LABELS[score],
    count: overallCounts[score],
    percentage:
      overallCount > 0 ? (overallCounts[score] / overallCount) * 100 : 0,
  }));

  const sortedQuestions = [...questions].sort((a, b) => b.average - a.average);
  const highestQuestion = sortedQuestions[0] ?? null;
  const lowestQuestion = sortedQuestions[sortedQuestions.length - 1] ?? null;

  // Multi-select topics (e.g., areas and time slots — exclude date/numeric columns)
  const allTopics = analyzeAllTopics(headers, rows, mapping);
  const multiSelectTopics = allTopics.filter(
    (t) => t.type === 'category' && t.isMultiSelect
  );

  // Open-ended feedback groups
  const areaHeader = multiSelectTopics[0]?.header ?? '';
  const feedbackGroups: FeedbackTopicGroup[] = openFeedbackHeaders.map(
    (header) => {
      const entries: FeedbackEntry[] = [];
      for (const row of rows) {
        const text = (row[header] ?? '').trim();
        if (!text || text === '-' || text === 'ไม่มี') continue;
        const parsedDate = mapping.dateColumn
          ? parseDateValue(row[mapping.dateColumn])
          : null;
        entries.push({
          text,
          role: mapping.categoryColumn
            ? (row[mapping.categoryColumn] ?? '').trim() || 'ผู้ตอบแบบสอบถาม'
            : 'ผู้ตอบแบบสอบถาม',
          dateLabel: parsedDate?.label || (row[mapping.dateColumn] ?? ''),
          area: areaHeader ? (row[areaHeader] ?? '').trim() : '',
        });
      }

      return {
        header,
        shortLabel: cleanTopicLabel(header),
        entries,
      };
    }
  );

  return {
    isSurvey: true,
    totalResponses: rows.length,
    overallAverage,
    overallRatingLabel: getRatingInterpretation(overallAverage),
    overallDistribution,
    questions,
    highestQuestion,
    lowestQuestion,
    multiSelectTopics,
    feedbackGroups,
  };
}

/**
 * Analyzes every column header in the dataset and produces typed summaries & chart series.
 */
export function analyzeAllTopics(
  headers: string[],
  rows: SheetRow[],
  mapping: ColumnMapping
): TopicSummary[] {
  const totalRows = rows.length;
  const primaryNumeric = mapping.numericColumn;

  return headers.map((header) => {
    const rawValues: string[] = [];
    const uniqueSet = new Set<string>();
    const parsedNumbers: number[] = [];
    const parsedDates: {
      dateKey: string;
      label: string;
      timestamp: number;
      metricVal: number;
    }[] = [];

    let hasNewlines = false;
    let totalLength = 0;

    for (const row of rows) {
      const val = (row[header] ?? '').trim();
      if (!val) continue;
      rawValues.push(val);
      uniqueSet.add(val);
      totalLength += val.length;
      if (val.includes('\n')) hasNewlines = true;

      const num = parseNumericValue(val);
      if (num !== null) parsedNumbers.push(num);

      const dt = parseDateValue(val);
      if (dt) {
        const metricVal = primaryNumeric
          ? (parseNumericValue(row[primaryNumeric]) ?? 1)
          : 1;
        parsedDates.push({
          dateKey: dt.dateKey,
          label: dt.label,
          timestamp: dt.timestamp,
          metricVal,
        });
      }
    }

    const nonEmptyCount = rawValues.length;
    const emptyCount = totalRows - nonEmptyCount;
    const uniqueCount = uniqueSet.size;
    const denom = Math.max(nonEmptyCount, 1);
    const numericRatio = parsedNumbers.length / denom;
    const dateRatio = parsedDates.length / denom;
    const avgLength = totalLength / denom;
    const isMultiSelect = isLikelyMultiSelectColumn(header, rawValues);

    let type: TopicType = 'text';
    if (
      header === mapping.dateColumn ||
      (dateRatio >= 0.5 && parsedDates.length > 0)
    ) {
      type = 'date';
    } else if (
      header === mapping.numericColumn ||
      (numericRatio >= 0.6 && parsedNumbers.length > 0)
    ) {
      type = 'numeric';
    } else if (
      header === mapping.categoryColumn ||
      isMultiSelect ||
      (!hasNewlines &&
        avgLength <= 55 &&
        uniqueCount >= 1 &&
        (uniqueCount < nonEmptyCount || nonEmptyCount <= 8))
    ) {
      type = 'category';
    } else {
      type = 'text';
    }

    const base: TopicSummary = {
      header,
      displayLabel: cleanTopicLabel(header),
      type,
      isMultiSelect,
      totalRows,
      nonEmptyCount,
      emptyCount,
      uniqueCount,
    };

    if (type === 'numeric') {
      const sorted = [...parsedNumbers].sort((a, b) => a - b);
      const sum = parsedNumbers.reduce((acc, v) => acc + v, 0);
      const average = parsedNumbers.length > 0 ? sum / parsedNumbers.length : 0;
      const median = calculateMedian(sorted);
      const min = sorted[0] ?? 0;
      const max = sorted[sorted.length - 1] ?? 0;

      return {
        ...base,
        sum,
        average,
        median,
        min,
        max,
        histogram: buildHistogram(parsedNumbers),
      };
    }

    if (type === 'date') {
      const dateMap = new Map<
        string,
        { label: string; timestamp: number; value: number; count: number }
      >();
      for (const item of parsedDates) {
        const cur = dateMap.get(item.dateKey) ?? {
          label: item.label,
          timestamp: item.timestamp,
          value: 0,
          count: 0,
        };
        cur.count += 1;
        cur.value += item.metricVal;
        dateMap.set(item.dateKey, cur);
      }

      const timeline = Array.from(dateMap.values()).sort(
        (a, b) => a.timestamp - b.timestamp
      );

      let peak = timeline[0];
      for (const pt of timeline) {
        if (pt.value > (peak?.value ?? -Infinity)) {
          peak = pt;
        }
      }

      return {
        ...base,
        earliestLabel: timeline[0]?.label,
        latestLabel: timeline[timeline.length - 1]?.label,
        activeDaysCount: timeline.length,
        peakDateLabel: peak?.label,
        peakDateValue: peak?.value,
        dateTrend: timeline.map((t) => ({
          label: t.label,
          value: t.value,
          count: t.count,
        })),
      };
    }

    if (type === 'category') {
      const bucketMap = new Map<string, { count: number; sum: number }>();
      for (const row of rows) {
        const rawCell = (row[header] ?? '').trim();
        const tokens = isMultiSelect
          ? rawCell
            ? splitMultiSelectValues(rawCell)
            : ['ไม่ระบุ']
          : [rawCell || 'ไม่ระบุ'];
        const num = primaryNumeric
          ? (parseNumericValue(row[primaryNumeric]) ?? 0)
          : 0;

        for (const cat of tokens) {
          const cur = bucketMap.get(cat) ?? { count: 0, sum: 0 };
          cur.count += 1;
          cur.sum += num;
          bucketMap.set(cat, cur);
        }
      }

      const totalCountAll = isMultiSelect
        ? Math.max(nonEmptyCount, 1)
        : Array.from(bucketMap.values()).reduce((acc, b) => acc + b.count, 0);
      const totalPositiveSum = Array.from(bucketMap.values()).reduce(
        (acc, b) => acc + Math.max(0, b.sum),
        0
      );

      const buckets: CategoryBucket[] = Array.from(bucketMap.entries())
        .map(([name, info]) => ({
          name,
          count: info.count,
          sum: info.sum,
          percentageByCount:
            totalCountAll > 0 ? (info.count / totalCountAll) * 100 : 0,
          percentageBySum:
            totalPositiveSum > 0
              ? (Math.max(0, info.sum) / totalPositiveSum) * 100
              : 0,
        }))
        .sort((a, b) => b.count - a.count || b.sum - a.sum);

      const topByCount = [...buckets].sort((a, b) => b.count - a.count)[0];
      const topBySum = [...buckets].sort((a, b) => b.sum - a.sum)[0];

      return {
        ...base,
        uniqueCount: bucketMap.size,
        buckets,
        topBucketByCount: topByCount,
        topBucketBySum: topBySum,
      };
    }

    return {
      ...base,
      sampleValues: Array.from(uniqueSet)
        .slice(0, 3)
        .map((s) => s.replace(/\s+/g, ' ')),
    };
  });
}

/**
 * Builds detailed per-group summary stats (Count, Sum, Average, Min, Max, Share)
 * for the selected Category column.
 */
export function buildCategoryDetailSummaries(
  rows: SheetRow[],
  categoryColumn: string,
  numericColumn: string
): GroupDetailSummary[] {
  if (!categoryColumn) return [];

  const map = new Map<string, { count: number; nums: number[]; sum: number }>();

  for (const row of rows) {
    const name = (row[categoryColumn] ?? '').trim() || 'ไม่ระบุ';
    const num = numericColumn ? parseNumericValue(row[numericColumn]) : null;
    const cur = map.get(name) ?? { count: 0, nums: [], sum: 0 };
    cur.count += 1;
    if (num !== null) {
      cur.nums.push(num);
      cur.sum += num;
    }
    map.set(name, cur);
  }

  const totalPositive = Array.from(map.values()).reduce(
    (acc, g) => acc + Math.max(0, g.sum),
    0
  );

  return Array.from(map.entries())
    .map(([name, info]) => {
      const hasNums = info.nums.length > 0;
      const min = hasNums ? Math.min(...info.nums) : 0;
      const max = hasNums ? Math.max(...info.nums) : 0;
      const average = hasNums ? info.sum / info.nums.length : 0;
      return {
        name,
        count: info.count,
        sum: info.sum,
        average,
        min,
        max,
        percentage:
          totalPositive > 0
            ? (Math.max(0, info.sum) / totalPositive) * 100
            : 0,
      };
    })
    .sort((a, b) => b.sum - a.sum || b.count - a.count);
}
