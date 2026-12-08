import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { SheetRow } from '../types/dashboard';
import { formatNumber, parseNumericValue } from '../utils/csvParser';
import { SurveyAnalysis } from '../utils/topicAnalyzer';

interface SurveyInsightsProps {
  analysis: SurveyAnalysis;
  rows: SheetRow[];
  categoryColumn: string;
  isLoading: boolean;
}

const LIKERT_COLORS: Record<1 | 2 | 3 | 4 | 5, string> = {
  5: '#0F766E', // Deep Teal
  4: '#0D9488', // Teal
  3: '#94A3B8', // Slate
  2: '#D97706', // Amber
  1: '#DC2626', // Crimson
};

function getBarColorByScore(avg: number): string {
  if (avg >= 4.0) return '#0F766E';
  if (avg >= 3.5) return '#0284C7';
  return '#D97706';
}

interface RankTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: {
      shortLabel: string;
      average: number;
      count: number;
      ratingLabel: string;
    };
  }>;
}

function RankedTopicTooltip({ active, payload }: RankTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5 shadow-sm text-xs max-w-xs">
      <p className="font-display font-semibold text-slate-900 mb-1 leading-snug">
        {item.shortLabel}
      </p>
      <div className="space-y-0.5 text-slate-600 tabular-nums">
        <p>
          คะแนนเฉลี่ย:{' '}
          <span className="font-semibold text-teal-800">
            {item.average.toFixed(2)} / 5.00
          </span>
        </p>
        <p>ระดับความพึงพอใจ: {item.ratingLabel}</p>
        <p>จำนวนผู้ประเมิน: {item.count.toLocaleString('th-TH')} คน</p>
      </div>
    </div>
  );
}

interface LikertTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: {
      label: string;
      count: number;
      percentage: number;
    };
  }>;
}

function LikertDonutTooltip({ active, payload }: LikertTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="bg-white border border-slate-200 rounded-lg px-3 py-2 shadow-sm text-xs">
      <p className="font-display font-semibold text-slate-900 mb-0.5">
        {item.label}
      </p>
      <p className="text-slate-600 tabular-nums">
        {item.count.toLocaleString('th-TH')} คำตอบ ({item.percentage.toFixed(1)}%)
      </p>
    </div>
  );
}

interface MultiSelectTooltipProps {
  active?: boolean;
  payload?: Array<{
    payload?: {
      name: string;
      count: number;
      percentageByCount: number;
    };
  }>;
}

function MultiSelectTooltip({ active, payload }: MultiSelectTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="bg-white border border-slate-200 rounded-lg px-3 py-2 shadow-sm text-xs max-w-xs">
      <p className="font-display font-semibold text-slate-900 mb-0.5 leading-snug">
        {item.name}
      </p>
      <p className="text-slate-600 tabular-nums">
        ผู้เลือกตอบ {item.count.toLocaleString('th-TH')} คน (
        {item.percentageByCount.toFixed(1)}%)
      </p>
    </div>
  );
}

export function SurveyInsights({
  analysis,
  rows,
  categoryColumn,
  isLoading,
}: SurveyInsightsProps) {
  if (isLoading || !analysis.isSurvey) {
    return null;
  }

  const rankedQuestions = [...analysis.questions].sort(
    (a, b) => b.average - a.average
  );

  // Calculate overall satisfaction average across all survey questions for each group
  const roleSummaries = (() => {
    if (!categoryColumn) return [];
    const map = new Map<
      string,
      { count: number; scoreSum: number; scoreCount: number }
    >();

    for (const row of rows) {
      const name = (row[categoryColumn] ?? '').trim() || 'ไม่ระบุ';
      const cur = map.get(name) ?? { count: 0, scoreSum: 0, scoreCount: 0 };
      cur.count += 1;

      for (const q of analysis.questions) {
        const val = parseNumericValue(row[q.header]);
        if (val !== null && val >= 1 && val <= 5) {
          cur.scoreSum += val;
          cur.scoreCount += 1;
        }
      }
      map.set(name, cur);
    }

    return Array.from(map.entries())
      .map(([name, info]) => ({
        name,
        count: info.count,
        average: info.scoreCount > 0 ? info.scoreSum / info.scoreCount : 0,
      }))
      .sort((a, b) => b.count - a.count || b.average - a.average);
  })();

  const totalLikertAnswers = analysis.overallDistribution.reduce(
    (acc, d) => acc + d.count,
    0
  );

  const totalRoleCount = roleSummaries.reduce((acc, r) => acc + r.count, 0);

  return (
    <section
      id="topics"
      aria-label="รายงานผลแบบประเมินแยกตามส่วน"
      className="space-y-8"
    >
      {/* Empty state when date filter yields 0 responses */}
      {rows.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-sm font-medium text-slate-700">
            ไม่พบข้อมูลแบบประเมินในช่วงวันที่ที่เลือก
          </p>
          <p className="text-xs text-slate-500 mt-1">
            กรุณาปรับช่วงวันที่ด้านบน หรือกดล้างช่วงวันที่เพื่อดูข้อมูลทั้งหมด
          </p>
        </div>
      ) : (
        <>
          {/* ส่วนที่ 1: ข้อมูลทั่วไปและพฤติกรรมการใช้งาน */}
          <div id="part1" className="space-y-5 scroll-mt-28 lg:scroll-mt-20">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  ส่วนที่ 1: ข้อมูลทั่วไปและพฤติกรรมการใช้งาน
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5 tabular-nums">
                  สถานภาพผู้ตอบ บริเวณพื้นที่อาคาร และช่วงเวลาที่เข้ามาใช้งานเป็นประจำ (จากผู้ตอบ {rows.length.toLocaleString('th-TH')} ราย)
                </p>
              </div>
            </div>

            {/* 1. สถานภาพของท่าน */}
            {roleSummaries.length > 0 && (
              <article className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 mb-4">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    1.ผู้ประเมิน
                  </h3>
                  <span className="text-xs text-slate-500 tabular-nums">
                    ทั้งหมด {totalRoleCount.toLocaleString('th-TH')} คน
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                  {roleSummaries.map((role) => {
                    const sharePct =
                      totalRoleCount > 0 ? (role.count / totalRoleCount) * 100 : 0;
                    return (
                      <div
                        key={role.name}
                        className="p-4 bg-slate-50 border border-slate-200/80 rounded-lg flex flex-col justify-between gap-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-medium text-sm text-slate-900 leading-snug">
                            {role.name}
                          </span>
                          <span className="font-mono text-xs font-semibold text-teal-800 whitespace-nowrap tabular-nums shrink-0">
                            เฉลี่ย {role.average.toFixed(2)}
                          </span>
                        </div>

                        <div>
                          <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-teal-700 rounded-full"
                              style={{ width: `${Math.max(4, sharePct)}%` }}
                            />
                          </div>
                          <div className="mt-1.5 flex items-center justify-between text-xs text-slate-600 tabular-nums">
                            <span>{role.count.toLocaleString('th-TH')} คน</span>
                            <span>{sharePct.toFixed(1)}%</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </article>
            )}

            {/* 2. บริเวณพื้นที่อาคาร & 3. ช่วงเวลาที่เข้ามาใช้งาน */}
            {analysis.multiSelectTopics.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {analysis.multiSelectTopics.map((topic) => {
                  const chartData = (topic.buckets ?? []).slice(0, 8);
                  const maxCount = Math.max(1, ...chartData.map((d) => d.count));
                  return (
                    <article
                      key={topic.header}
                      className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6"
                    >
                      <div className="flex items-baseline justify-between gap-2 mb-1">
                        <h3 className="font-display text-base font-semibold text-slate-900 leading-snug">
                          {topic.displayLabel}
                        </h3>
                        <span className="text-xs text-slate-500 whitespace-nowrap shrink-0">
                          เลือกได้หลายข้อ
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mb-4 tabular-nums">
                        จำนวนผู้ตอบที่ใช้งานแต่ละรายการ (จาก {topic.nonEmptyCount.toLocaleString('th-TH')} ผู้ตอบ)
                      </p>

                      {/* Mobile clean stacked bars (no squished Y-axis) */}
                      <div className="sm:hidden space-y-3">
                        {chartData.map((item) => (
                          <div key={item.name} className="space-y-1">
                            <div className="flex items-baseline justify-between gap-3 text-xs">
                              <span className="text-slate-800 font-medium leading-snug">
                                {item.name}
                              </span>
                              <span className="font-mono text-slate-700 tabular-nums whitespace-nowrap shrink-0">
                                {item.count} คน ({item.percentageByCount.toFixed(0)}%)
                              </span>
                            </div>
                            <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-sky-600 rounded-full"
                                style={{
                                  width: `${Math.max(4, (item.count / maxCount) * 100)}%`,
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Desktop / Tablet Recharts horizontal bar chart */}
                      <div
                        style={{
                          height: `${Math.max(190, chartData.length * 36)}px`,
                        }}
                        className="hidden sm:block w-full"
                      >
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={chartData}
                            layout="vertical"
                            margin={{ top: 4, right: 20, left: 4, bottom: 4 }}
                          >
                            <CartesianGrid
                              strokeDasharray="3 3"
                              horizontal={false}
                              stroke="#E2E8F0"
                            />
                            <XAxis
                              type="number"
                              allowDecimals={false}
                              tick={{ fill: '#64748B', fontSize: 11 }}
                              axisLine={false}
                              tickLine={false}
                            />
                            <YAxis
                              type="category"
                              dataKey="name"
                              width={175}
                              tick={{ fill: '#334155', fontSize: 11 }}
                              axisLine={{ stroke: '#CBD5E1' }}
                              tickLine={false}
                              tickFormatter={(v: string) =>
                                v.length > 26 ? `${v.slice(0, 25)}…` : v
                              }
                            />
                            <Tooltip
                              cursor={{ fill: '#F8FAFC' }}
                              content={<MultiSelectTooltip />}
                            />
                            <Bar
                              dataKey="count"
                              fill="#0284C7"
                              radius={[0, 4, 4, 0]}
                              maxBarSize={22}
                            />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* ส่วนที่ 2: การประเมินความสะอาดและการปฏิบัติงานของแม่บ้าน */}
          <div id="part2" className="space-y-5 scroll-mt-28 lg:scroll-mt-20">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  ส่วนที่ 2: การประเมินความสะอาดและการปฏิบัติงานของแม่บ้าน
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5 tabular-nums">
                  คะแนนรายหัวข้อประเมินทั้ง {analysis.questions.length} ข้อ และการจัดอันดับคะแนนเฉลี่ย (เต็ม 5.00)
                </p>
              </div>
              <div className="text-xs text-slate-500 tabular-nums">
                ค่าเฉลี่ยรวมทั้งชุด{' '}
                <span className="font-semibold text-teal-800">
                  {analysis.overallAverage.toFixed(2)} / 5.00
                </span>{' '}
                · {analysis.overallRatingLabel}
              </div>
            </div>

            {/* รายละเอียดคะแนนรายหัวข้อประเมิน (ทั้ง 13 ข้อ) */}
            <article className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-4 sm:px-6 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    รายละเอียดคะแนนรายหัวข้อประเมิน (ทั้ง {analysis.questions.length} ข้อ)
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    แสดงสัดส่วนคะแนน 5 ระดับตั้งแต่ มากที่สุด (5) ถึง น้อยที่สุด (1)
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                  {([5, 4, 3, 2, 1] as const).map((lvl) => (
                    <span key={lvl} className="inline-flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-xs"
                        style={{ backgroundColor: LIKERT_COLORS[lvl] }}
                        aria-hidden="true"
                      />
                      <span>ระดับ {lvl}</span>
                    </span>
                  ))}
                </div>
              </div>

              {/* Mobile Card List (no horizontal table scrolling) */}
              <div className="sm:hidden divide-y divide-slate-100">
                {analysis.questions.map((q) => {
                  const highPct =
                    (q.distribution.find((d) => d.score === 5)?.percentage ?? 0) +
                    (q.distribution.find((d) => d.score === 4)?.percentage ?? 0);
                  const lowPct =
                    (q.distribution.find((d) => d.score === 2)?.percentage ?? 0) +
                    (q.distribution.find((d) => d.score === 1)?.percentage ?? 0);
                  return (
                    <div key={q.header} className="p-4 space-y-2.5">
                      <p className="text-sm font-medium text-slate-900 leading-snug">
                        {q.shortLabel}
                      </p>

                      <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-sm font-semibold text-teal-800">
                            {formatNumber(q.average, {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}
                          </span>
                          <span className="text-slate-400">/ 5.00</span>
                          <span aria-hidden="true" className="text-slate-300">
                            ·
                          </span>
                          <span className="text-slate-700">{q.ratingLabel}</span>
                        </div>
                        <span className="text-slate-500 shrink-0">
                          {q.count} คน
                        </span>
                      </div>

                      <div>
                        <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden flex">
                          {q.distribution.map((d) =>
                            d.percentage > 0 ? (
                              <div
                                key={d.score}
                                style={{
                                  width: `${d.percentage}%`,
                                  backgroundColor: LIKERT_COLORS[d.score],
                                }}
                                className="h-full"
                              />
                            ) : null
                          )}
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1 tabular-nums">
                          <span>ระดับ 4–5: {highPct.toFixed(0)}%</span>
                          <span>ระดับ 1–2: {lowPct.toFixed(0)}%</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop / Tablet Table */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4 sm:px-6 min-w-[260px]">
                        หัวข้อประเมิน
                      </th>
                      <th className="py-3 px-3 text-right whitespace-nowrap">
                        ผู้ประเมิน
                      </th>
                      <th className="py-3 px-3 text-right whitespace-nowrap">
                        ค่าเฉลี่ย
                      </th>
                      <th className="py-3 px-3 whitespace-nowrap">
                        ระดับผลประเมิน
                      </th>
                      <th className="py-3 px-4 sm:px-6 min-w-[220px]">
                        สัดส่วนคำตอบ (5 → 1)
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {analysis.questions.map((q) => (
                      <tr
                        key={q.header}
                        className="hover:bg-slate-50/70 transition-colors"
                      >
                        <td className="py-3 px-4 sm:px-6 text-slate-800 font-medium leading-snug">
                          {q.shortLabel}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                          {q.count}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums text-slate-900">
                          {formatNumber(q.average, {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </td>
                        <td className="py-3 px-3 text-xs whitespace-nowrap text-slate-700">
                          {q.ratingLabel}
                        </td>
                        <td className="py-3 px-4 sm:px-6">
                          <div
                            className="w-full h-3 bg-slate-100 rounded-full overflow-hidden flex"
                            title={q.distribution
                              .map(
                                (d) =>
                                  `${d.label}: ${d.count} (${d.percentage.toFixed(0)}%)`
                              )
                              .join(' | ')}
                          >
                            {q.distribution.map((d) =>
                              d.percentage > 0 ? (
                                <div
                                  key={d.score}
                                  style={{
                                    width: `${d.percentage}%`,
                                    backgroundColor: LIKERT_COLORS[d.score],
                                  }}
                                  className="h-full"
                                />
                              ) : null
                            )}
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-slate-500 mt-1 tabular-nums">
                            <span>
                              ระดับ 4–5:{' '}
                              {(
                                (q.distribution.find((d) => d.score === 5)
                                  ?.percentage ?? 0) +
                                (q.distribution.find((d) => d.score === 4)
                                  ?.percentage ?? 0)
                              ).toFixed(0)}
                              %
                            </span>
                            <span>
                              ระดับ 1–2:{' '}
                              {(
                                (q.distribution.find((d) => d.score === 2)
                                  ?.percentage ?? 0) +
                                (q.distribution.find((d) => d.score === 1)
                                  ?.percentage ?? 0)
                              ).toFixed(0)}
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

            {/* จัดอันดับคะแนนเฉลี่ย (มากไปน้อย) + สัดส่วนความพึงพอใจรวม */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <article className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-4 sm:p-6">
                <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 mb-4">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    จัดอันดับคะแนนเฉลี่ยรายหัวข้อประเมิน (เต็ม 5.00)
                  </h3>
                  <p className="text-xs text-slate-500">เรียงจากมากไปน้อย</p>
                </div>

                {/* Mobile Ranked Horizontal Progress List (full readable Thai labels) */}
                <div className="sm:hidden space-y-3">
                  {rankedQuestions.map((q, idx) => (
                    <div key={q.header} className="space-y-1">
                      <div className="flex items-start justify-between gap-3 text-xs">
                        <span className="text-slate-800 font-medium leading-snug">
                          <span className="text-slate-400 mr-1 tabular-nums">
                            #{idx + 1}
                          </span>
                          {q.shortLabel}
                        </span>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap shrink-0">
                          {q.average.toFixed(2)}
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${Math.min(100, (q.average / 5) * 100)}%`,
                            backgroundColor: getBarColorByScore(q.average),
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Desktop / Tablet Recharts horizontal bar chart */}
                <div
                  style={{
                    height: `${Math.max(300, rankedQuestions.length * 34)}px`,
                  }}
                  className="hidden sm:block w-full"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={rankedQuestions}
                      layout="vertical"
                      margin={{ top: 4, right: 24, left: 4, bottom: 4 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        horizontal={false}
                        stroke="#E2E8F0"
                      />
                      <XAxis
                        type="number"
                        domain={[0, 5]}
                        ticks={[0, 1, 2, 3, 4, 5]}
                        tick={{ fill: '#64748B', fontSize: 11 }}
                        axisLine={{ stroke: '#CBD5E1' }}
                        tickLine={false}
                      />
                      <YAxis
                        type="category"
                        dataKey="shortLabel"
                        width={210}
                        tick={{ fill: '#334155', fontSize: 11 }}
                        axisLine={{ stroke: '#CBD5E1' }}
                        tickLine={false}
                        tickFormatter={(val: string) =>
                          val.length > 30 ? `${val.slice(0, 29)}…` : val
                        }
                      />
                      <Tooltip
                        cursor={{ fill: '#F8FAFC' }}
                        content={<RankedTopicTooltip />}
                      />
                      <Bar dataKey="average" radius={[0, 4, 4, 0]} maxBarSize={20}>
                        {rankedQuestions.map((q) => (
                          <Cell
                            key={q.header}
                            fill={getBarColorByScore(q.average)}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </article>

              <article className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-4 sm:p-6 flex flex-col">
                <div className="flex items-baseline justify-between gap-2 mb-3">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    สัดส่วนระดับความพึงพอใจรวม
                  </h3>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {totalLikertAnswers.toLocaleString('th-TH')} คำตอบ
                  </span>
                </div>

                <div className="flex-1 flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center justify-center gap-6">
                  <div className="w-full sm:w-1/2 lg:w-full xl:w-1/2 h-[210px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={analysis.overallDistribution.filter(
                            (d) => d.count > 0
                          )}
                          dataKey="count"
                          nameKey="label"
                          cx="50%"
                          cy="50%"
                          innerRadius="55%"
                          outerRadius="84%"
                          paddingAngle={2}
                          stroke="none"
                        >
                          {analysis.overallDistribution
                            .filter((d) => d.count > 0)
                            .map((entry) => (
                              <Cell
                                key={entry.score}
                                fill={LIKERT_COLORS[entry.score]}
                              />
                            ))}
                        </Pie>
                        <Tooltip content={<LikertDonutTooltip />} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <ul className="w-full sm:w-1/2 lg:w-full xl:w-1/2 space-y-2.5 text-xs">
                    {analysis.overallDistribution.map((lvl) => (
                      <li
                        key={lvl.score}
                        className="flex items-center justify-between gap-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-xs shrink-0"
                            style={{ backgroundColor: LIKERT_COLORS[lvl.score] }}
                            aria-hidden="true"
                          />
                          <span className="text-slate-700 truncate">
                            {lvl.label}
                          </span>
                        </div>
                        <span className="font-mono text-slate-900 tabular-nums shrink-0">
                          {lvl.count} ({lvl.percentage.toFixed(1)}%)
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </article>
            </div>
          </div>

          {/* ส่วนที่ 3: ข้อเสนอแนะเพิ่มเติมและคำชมเชย */}
          {analysis.feedbackGroups.length > 0 && (
            <div id="part3" className="space-y-5 scroll-mt-28 lg:scroll-mt-20">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900">
                  ส่วนที่ 3: ข้อเสนอแนะเพิ่มเติมและคำชมเชย
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  ความคิดเห็น คำชมเชย และข้อเสนอแนะเพื่อการปรับปรุงจากผู้ใช้งานจริง
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {analysis.feedbackGroups.map((group) => (
                  <article
                    key={group.header}
                    className="bg-white border border-slate-200 rounded-xl p-4 sm:p-6 flex flex-col"
                  >
                    <div className="flex items-baseline justify-between gap-2 mb-4">
                      <h3 className="font-display text-base font-semibold text-slate-900 leading-snug">
                        {group.shortLabel}
                      </h3>
                      <span className="text-xs text-slate-500 tabular-nums shrink-0">
                        {group.entries.length} ความคิดเห็น
                      </span>
                    </div>

                    {group.entries.length === 0 ? (
                      <p className="text-sm text-slate-400 py-6 text-center">
                        ยังไม่มีความคิดเห็นเพิ่มเติมในหัวข้อนี้
                      </p>
                    ) : (
                      <div className="divide-y divide-slate-100 max-h-[380px] overflow-y-auto pr-1">
                        {group.entries.map((entry, idx) => (
                          <div key={idx} className="py-3.5 first:pt-0 last:pb-0">
                            <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                              {entry.text}
                            </p>
                            <p className="text-xs text-slate-500 mt-1.5 tabular-nums">
                              {entry.role}
                              {entry.dateLabel ? ` · ${entry.dateLabel}` : ''}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
