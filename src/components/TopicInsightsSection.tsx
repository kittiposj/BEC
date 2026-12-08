import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ColumnMapping, SheetRow } from '../types/dashboard';
import { formatNumber } from '../utils/csvParser';
import {
  analyzeAllTopics,
  buildCategoryDetailSummaries,
  TopicSummary,
} from '../utils/topicAnalyzer';

interface TopicInsightsSectionProps {
  headers: string[];
  rows: SheetRow[];
  mapping: ColumnMapping;
  isLoading: boolean;
}

const TOPIC_TYPE_LABEL: Record<TopicSummary['type'], string> = {
  category: 'หัวข้อหมวดหมู่',
  numeric: 'หัวข้อเชิงตัวเลข',
  date: 'หัวข้อวันที่และเวลา',
  text: 'ข้อความและรหัสอ้างอิง',
};

function formatCompact(val: number): string {
  if (Math.abs(val) >= 1_000_000) {
    return `${(val / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (Math.abs(val) >= 1_000) {
    return `${(val / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return String(val);
}

interface SimpleTooltipProps {
  active?: boolean;
  payload?: Array<{
    value?: number;
    payload?: {
      name?: string;
      rangeLabel?: string;
      label?: string;
      count?: number;
      sum?: number;
      value?: number;
    };
  }>;
  unitLabel?: string;
}

function MiniChartTooltip({ active, payload, unitLabel }: SimpleTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  const val = payload[0]?.value ?? 0;
  const title = item?.name || item?.rangeLabel || item?.label || '';

  return (
    <div className="bg-white border border-slate-200 rounded-lg px-3 py-2 shadow-sm text-xs">
      <p className="font-display font-semibold text-slate-900 mb-0.5">{title}</p>
      <p className="text-slate-600 tabular-nums">
        {unitLabel ? `${unitLabel}: ` : ''}
        <span className="font-semibold text-slate-900">{formatNumber(val)}</span>
      </p>
      {typeof item?.count === 'number' && unitLabel !== 'จำนวนรายการ' && (
        <p className="text-slate-500 tabular-nums">
          จำนวน {item.count.toLocaleString('th-TH')} รายการ
        </p>
      )}
    </div>
  );
}

export function TopicInsightsSection({
  headers,
  rows,
  mapping,
  isLoading,
}: TopicInsightsSectionProps) {
  const [categoryMetricMode, setCategoryMetricMode] = useState<'sum' | 'count'>(
    'sum'
  );

  const topics = useMemo(
    () => analyzeAllTopics(headers, rows, mapping),
    [headers, rows, mapping]
  );

  const groupDetails = useMemo(
    () =>
      buildCategoryDetailSummaries(
        rows,
        mapping.categoryColumn,
        mapping.numericColumn
      ),
    [rows, mapping.categoryColumn, mapping.numericColumn]
  );

  const chartableTopics = useMemo(
    () => topics.filter((t) => t.type !== 'text'),
    [topics]
  );

  const textTopics = useMemo(
    () => topics.filter((t) => t.type === 'text'),
    [topics]
  );

  if (isLoading) {
    return (
      <section
        id="topics"
        aria-label="สรุปข้อมูลและกราฟแยกตามแต่ละหัวข้อ"
        className="space-y-5"
      >
        <div className="bg-white border border-slate-200 rounded-xl p-6 animate-pulse">
          <div className="h-5 w-56 bg-slate-200 rounded mb-4" />
          <div className="h-44 bg-slate-100 rounded-lg" />
        </div>
      </section>
    );
  }

  if (headers.length === 0 || rows.length === 0) {
    return null;
  }

  return (
    <section
      id="topics"
      aria-label="สรุปข้อมูลและกราฟแยกตามแต่ละหัวข้อ"
      className="space-y-5"
    >
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900">
            สรุปข้อมูลและกราฟแยกตามแต่ละหัวข้อ
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            วิเคราะห์อัตโนมัติครบทั้ง {headers.length} หัวข้อคอลัมน์ในชีต พร้อมตารางสรุปรายหมวดหมู่
          </p>
        </div>

        {/* Interactive Segmented Control for Category Topic Metric */}
        {mapping.numericColumn && (
          <div
            role="group"
            aria-label="รูปแบบการแสดงค่าในหัวข้อหมวดหมู่"
            className="inline-flex items-center p-1 bg-slate-200/70 rounded-lg self-start sm:self-auto"
          >
            <button
              type="button"
              onClick={() => setCategoryMetricMode('sum')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                categoryMetricMode === 'sum'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              เทียบตามยอด ({mapping.numericColumn})
            </button>
            <button
              type="button"
              onClick={() => setCategoryMetricMode('count')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                categoryMetricMode === 'count'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              เทียบตามจำนวนรายการ
            </button>
          </div>
        )}
      </div>

      {/* Part 1: Category Breakdown Summary Table */}
      {groupDetails.length > 0 && (
        <article className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 sm:px-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1">
            <h3 className="font-display text-base font-semibold text-slate-900">
              ตารางสรุปภาพรวมแยกตาม{mapping.categoryColumn}
            </h3>
            <span className="text-xs text-slate-500 tabular-nums">
              ทั้งหมด {groupDetails.length} กลุ่ม · อ้างอิงค่าตัวเลข{' '}
              {mapping.numericColumn}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4 sm:px-6 whitespace-nowrap">
                    {mapping.categoryColumn}
                  </th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">
                    จำนวนรายการ
                  </th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">
                    ยอดรวม
                  </th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">
                    ค่าเฉลี่ย
                  </th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">
                    ต่ำสุด
                  </th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">
                    สูงสุด
                  </th>
                  <th className="py-3 px-4 sm:px-6 text-right whitespace-nowrap min-w-[140px]">
                    สัดส่วน
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {groupDetails.map((item) => (
                  <tr
                    key={item.name}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="py-3 px-4 sm:px-6 font-medium text-slate-900 whitespace-nowrap">
                      {item.name}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {item.count.toLocaleString('th-TH')}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {formatNumber(item.sum)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                      {formatNumber(item.average, { maximumFractionDigits: 2 })}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                      {formatNumber(item.min)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                      {formatNumber(item.max)}
                    </td>
                    <td className="py-3 px-4 sm:px-6 text-right">
                      <div className="inline-flex items-center justify-end gap-2.5 w-full">
                        <div className="w-16 h-1.5 bg-slate-100 rounded-full overflow-hidden shrink-0">
                          <div
                            className="h-full bg-teal-700 rounded-full"
                            style={{
                              width: `${Math.min(100, Math.max(2, item.percentage))}%`,
                            }}
                          />
                        </div>
                        <span className="font-mono text-xs font-medium text-slate-700 tabular-nums w-12 text-right">
                          {formatNumber(item.percentage, {
                            maximumFractionDigits: 1,
                          })}
                          %
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      )}

      {/* Part 2: Per-Column Topic Charts & Summaries */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {chartableTopics.map((topic) => (
          <article
            key={topic.header}
            className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col justify-between"
          >
            {/* Topic Header & Unboxed Metadata */}
            <div>
              <div className="flex items-baseline justify-between gap-2 mb-1">
                <h3
                  className="font-display text-base font-semibold text-slate-900 truncate"
                  title={topic.header}
                >
                  {topic.displayLabel}
                </h3>
                <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
                  {TOPIC_TYPE_LABEL[topic.type]}
                </span>
              </div>
              <p className="text-xs text-slate-500 tabular-nums mb-4">
                ข้อมูลครบ {topic.nonEmptyCount.toLocaleString('th-TH')}/
                {topic.totalRows.toLocaleString('th-TH')} รายการ ·{' '}
                {topic.uniqueCount.toLocaleString('th-TH')} ค่าที่ไม่ซ้ำ
              </p>

              {/* CATEGORY TOPIC CHART */}
              {topic.type === 'category' && topic.buckets && (
                <>
                  <div className="h-[210px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={topic.buckets.slice(0, 7)}
                        layout="vertical"
                        margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          horizontal={false}
                          stroke="#E2E8F0"
                        />
                        <XAxis
                          type="number"
                          tick={{ fill: '#64748B', fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={formatCompact}
                        />
                        <YAxis
                          type="category"
                          dataKey="name"
                          width={108}
                          tick={{ fill: '#334155', fontSize: 11 }}
                          axisLine={{ stroke: '#CBD5E1' }}
                          tickLine={false}
                          tickFormatter={(v: string) =>
                            v.length > 15 ? `${v.slice(0, 14)}…` : v
                          }
                        />
                        <Tooltip
                          cursor={{ fill: '#F8FAFC' }}
                          content={
                            <MiniChartTooltip
                              unitLabel={
                                categoryMetricMode === 'sum' &&
                                mapping.numericColumn
                                  ? mapping.numericColumn
                                  : 'จำนวนรายการ'
                              }
                            />
                          }
                        />
                        <Bar
                          dataKey={
                            categoryMetricMode === 'sum' && mapping.numericColumn
                              ? 'sum'
                              : 'count'
                          }
                          fill="#0F766E"
                          radius={[0, 4, 4, 0]}
                          maxBarSize={22}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Summary Strip */}
                  <div className="mt-4 pt-3.5 border-t border-slate-100 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <span className="text-slate-500 block">
                        รายการเด่นที่สุด
                      </span>
                      <span className="font-semibold text-slate-900 truncate block mt-0.5">
                        {categoryMetricMode === 'sum' && mapping.numericColumn
                          ? topic.topBucketBySum?.name
                          : topic.topBucketByCount?.name}
                      </span>
                    </div>
                    <div className="text-right tabular-nums">
                      <span className="text-slate-500 block">
                        {categoryMetricMode === 'sum' && mapping.numericColumn
                          ? 'ยอดรวมสูงสุด'
                          : 'จำนวนรายการสูงสุด'}
                      </span>
                      <span className="font-mono font-semibold text-teal-800 block mt-0.5">
                        {categoryMetricMode === 'sum' && mapping.numericColumn
                          ? `${formatNumber(topic.topBucketBySum?.sum ?? 0)} (${formatNumber(
                              topic.topBucketBySum?.percentageBySum ?? 0,
                              { maximumFractionDigits: 1 }
                            )}%)`
                          : `${(topic.topBucketByCount?.count ?? 0).toLocaleString(
                              'th-TH'
                            )} รายการ (${formatNumber(
                              topic.topBucketByCount?.percentageByCount ?? 0,
                              { maximumFractionDigits: 1 }
                            )}%)`}
                      </span>
                    </div>
                  </div>
                </>
              )}

              {/* NUMERIC TOPIC HISTOGRAM CHART */}
              {topic.type === 'numeric' && topic.histogram && (
                <>
                  <div className="h-[210px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={topic.histogram}
                        margin={{ top: 6, right: 8, left: -12, bottom: 8 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="#E2E8F0"
                        />
                        <XAxis
                          dataKey="rangeLabel"
                          tick={{ fill: '#475569', fontSize: 11 }}
                          axisLine={{ stroke: '#CBD5E1' }}
                          tickLine={false}
                        />
                        <YAxis
                          allowDecimals={false}
                          tick={{ fill: '#64748B', fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: '#F8FAFC' }}
                          content={<MiniChartTooltip unitLabel="จำนวนรายการ" />}
                        />
                        <Bar
                          dataKey="count"
                          fill="#0284C7"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={42}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Numeric Key Stats Grid */}
                  <dl className="mt-4 pt-3.5 border-t border-slate-100 grid grid-cols-4 gap-2 text-xs tabular-nums">
                    <div>
                      <dt className="text-slate-500">ผลรวม</dt>
                      <dd className="font-mono font-semibold text-slate-900 mt-0.5">
                        {formatNumber(topic.sum ?? 0, {
                          maximumFractionDigits: 1,
                        })}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">เฉลี่ย</dt>
                      <dd className="font-mono font-semibold text-slate-900 mt-0.5">
                        {formatNumber(topic.average ?? 0, {
                          maximumFractionDigits: 1,
                        })}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">ต่ำสุด</dt>
                      <dd className="font-mono text-slate-700 mt-0.5">
                        {formatNumber(topic.min ?? 0)}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">สูงสุด</dt>
                      <dd className="font-mono text-slate-700 mt-0.5">
                        {formatNumber(topic.max ?? 0)}
                      </dd>
                    </div>
                  </dl>
                </>
              )}

              {/* DATE TOPIC TIMELINE CHART */}
              {topic.type === 'date' && topic.dateTrend && (
                <>
                  <div className="h-[210px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={topic.dateTrend}
                        margin={{ top: 6, right: 8, left: -8, bottom: 8 }}
                      >
                        <CartesianGrid
                          strokeDasharray="3 3"
                          vertical={false}
                          stroke="#E2E8F0"
                        />
                        <XAxis
                          dataKey="label"
                          tick={{ fill: '#475569', fontSize: 11 }}
                          axisLine={{ stroke: '#CBD5E1' }}
                          tickLine={false}
                          minTickGap={24}
                        />
                        <YAxis
                          tick={{ fill: '#64748B', fontSize: 11 }}
                          axisLine={false}
                          tickLine={false}
                          tickFormatter={formatCompact}
                        />
                        <Tooltip
                          content={
                            <MiniChartTooltip
                              unitLabel={
                                mapping.numericColumn || 'จำนวนรายการ'
                              }
                            />
                          }
                        />
                        <Area
                          type="monotone"
                          dataKey="value"
                          stroke="#0F766E"
                          strokeWidth={2}
                          fill="#0F766E"
                          fillOpacity={0.12}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Date Summary Strip */}
                  <dl className="mt-4 pt-3.5 border-t border-slate-100 grid grid-cols-3 gap-2 text-xs tabular-nums">
                    <div>
                      <dt className="text-slate-500">ช่วงเวลา</dt>
                      <dd className="font-medium text-slate-900 mt-0.5 truncate">
                        {topic.earliestLabel} – {topic.latestLabel}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">จำนวนวันที่มีข้อมูล</dt>
                      <dd className="font-mono font-semibold text-slate-900 mt-0.5">
                        {topic.activeDaysCount?.toLocaleString('th-TH')} วัน
                      </dd>
                    </div>
                    <div className="text-right">
                      <dt className="text-slate-500">วันที่ยอดสูงสุด</dt>
                      <dd className="font-medium text-teal-800 mt-0.5">
                        {topic.peakDateLabel || '-'}
                      </dd>
                    </div>
                  </dl>
                </>
              )}
            </div>
          </article>
        ))}
      </div>

      {/* Part 3: Text & Identifier Topics Summary List */}
      {textTopics.length > 0 && (
        <article className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <h3 className="font-display text-sm font-semibold text-slate-900 mb-3">
            สรุปหัวข้อข้อความและรหัสอ้างอิงอื่น ๆ
          </h3>
          <div className="divide-y divide-slate-100">
            {textTopics.map((topic) => (
              <div
                key={topic.header}
                className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-medium text-slate-900 shrink-0">
                    {topic.header}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="text-slate-500 tabular-nums shrink-0">
                    มีข้อมูล {topic.nonEmptyCount.toLocaleString('th-TH')} รายการ ·{' '}
                    ไม่ซ้ำกัน {topic.uniqueCount.toLocaleString('th-TH')} ค่า
                  </span>
                </div>

                {topic.sampleValues && topic.sampleValues.length > 0 && (
                  <p className="text-slate-500 truncate max-w-xl">
                    ตัวอย่าง: {topic.sampleValues.join(' · ')}
                  </p>
                )}
              </div>
            ))}
          </div>
        </article>
      )}
    </section>
  );
}
