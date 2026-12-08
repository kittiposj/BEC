import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CategoryAggregate,
  ColumnMapping,
  TimeSeriesPoint,
} from '../types/dashboard';
import { cleanTopicLabel, formatNumber } from '../utils/csvParser';

interface DashboardChartsProps {
  categoryData: CategoryAggregate[];
  timeSeriesData: TimeSeriesPoint[];
  mapping: ColumnMapping;
  isLoading: boolean;
  isSurvey?: boolean;
}

const CHART_COLORS = [
  '#0F766E', // Deep Teal (Primary)
  '#0284C7', // Sky Blue
  '#334155', // Slate
  '#D97706', // Amber
  '#059669', // Emerald
  '#E11D48', // Rose
  '#6366F1', // Indigo
];

function formatCompactAxis(value: number): string {
  if (Math.abs(value) >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
  }
  if (Math.abs(value) >= 1_000) {
    return `${(value / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return String(value);
}

interface CustomTooltipPayloadItem {
  name?: string;
  value?: number;
  payload?: {
    name?: string;
    label?: string;
    value?: number;
    count?: number;
    percentage?: number;
    avgScore?: number;
  };
}

function CategoryTooltip({
  active,
  payload,
  isSurvey,
}: {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  isSurvey?: boolean;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5 shadow-sm text-xs">
      <p className="font-display font-semibold text-slate-900 mb-1">
        {item.name}
      </p>
      <div className="space-y-0.5 text-slate-600 tabular-nums">
        {isSurvey ? (
          <>
            {typeof item.avgScore === 'number' && (
              <p>
                คะแนนเฉลี่ย:{' '}
                <span className="font-semibold text-teal-800">
                  {item.avgScore.toFixed(2)} / 5.00
                </span>
              </p>
            )}
            {typeof item.count === 'number' && (
              <p>
                จำนวนผู้ตอบ:{' '}
                <span className="font-semibold text-slate-900">
                  {item.count.toLocaleString('th-TH')} คน
                </span>
              </p>
            )}
            {typeof item.percentage === 'number' && (
              <p>
                สัดส่วน:{' '}
                <span className="font-medium text-teal-700">
                  {formatNumber(item.percentage, { maximumFractionDigits: 1 })}%
                </span>
              </p>
            )}
          </>
        ) : (
          <>
            <p>
              ยอดรวม:{' '}
              <span className="font-semibold text-slate-900">
                {formatNumber(item.value ?? 0)}
              </span>
            </p>
            {typeof item.percentage === 'number' && (
              <p>
                สัดส่วน:{' '}
                <span className="font-medium text-teal-700">
                  {formatNumber(item.percentage, { maximumFractionDigits: 1 })}%
                </span>
              </p>
            )}
            {typeof item.count === 'number' && (
              <p>จำนวนรายการ: {item.count.toLocaleString('th-TH')}</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function TimeTooltip({
  active,
  payload,
  isSurvey,
}: {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
  isSurvey?: boolean;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;

  return (
    <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2.5 shadow-sm text-xs">
      <p className="font-display font-semibold text-slate-900 mb-1">
        {item.label}
      </p>
      <div className="space-y-0.5 text-slate-600 tabular-nums">
        {isSurvey ? (
          <>
            <p>
              ผู้ตอบแบบประเมิน:{' '}
              <span className="font-semibold text-slate-900">
                {(item.count ?? 0).toLocaleString('th-TH')} คน
              </span>
            </p>
            {typeof item.avgScore === 'number' && (
              <p>
                คะแนนเฉลี่ย:{' '}
                <span className="font-semibold text-teal-800">
                  {item.avgScore.toFixed(2)} / 5.00
                </span>
              </p>
            )}
          </>
        ) : (
          <>
            <p>
              ยอดรวม:{' '}
              <span className="font-semibold text-slate-900">
                {formatNumber(item.value ?? 0)}
              </span>
            </p>
            {typeof item.count === 'number' && (
              <p>จำนวนรายการ: {item.count.toLocaleString('th-TH')}</p>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export function DashboardCharts({
  categoryData,
  timeSeriesData,
  mapping,
  isLoading,
  isSurvey = false,
}: DashboardChartsProps) {
  if (isLoading) {
    return (
      <section
        id="charts"
        aria-label="กราฟวิเคราะห์ข้อมูล"
        className="space-y-5"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 h-[380px] animate-pulse">
            <div className="h-5 w-48 bg-slate-200 rounded mb-6" />
            <div className="h-[270px] bg-slate-100 rounded-lg" />
          </div>
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 h-[380px] animate-pulse">
            <div className="h-5 w-40 bg-slate-200 rounded mb-6" />
            <div className="h-[270px] bg-slate-100 rounded-lg" />
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-6 h-[340px] animate-pulse">
          <div className="h-5 w-44 bg-slate-200 rounded mb-6" />
          <div className="h-[230px] bg-slate-100 rounded-lg" />
        </div>
      </section>
    );
  }

  // Enrich survey metrics (average score & count percentage)
  const totalRespondents = categoryData.reduce((acc, d) => acc + d.count, 0);
  const enrichedCategoryData = categoryData.map((d) => ({
    ...d,
    avgScore: d.count > 0 ? d.value / d.count : 0,
    percentage: isSurvey
      ? totalRespondents > 0
        ? (d.count / totalRespondents) * 100
        : 0
      : d.percentage,
  }));

  const barData = enrichedCategoryData.slice(0, 10);

  // Group categories > 6 into "อื่นๆ" for crisp Donut chart legibility
  const donutData = (() => {
    const source = isSurvey
      ? enrichedCategoryData.filter((d) => d.count > 0)
      : enrichedCategoryData.filter((d) => d.value > 0);
    if (source.length <= 6) return source;
    const topSix = source.slice(0, 6);
    const rest = source.slice(6);
    const otherValue = rest.reduce((acc, cur) => acc + cur.value, 0);
    const otherCount = rest.reduce((acc, cur) => acc + cur.count, 0);
    const denom = isSurvey
      ? source.reduce((acc, cur) => acc + cur.count, 0)
      : source.reduce((acc, cur) => acc + cur.value, 0);
    const numer = isSurvey ? otherCount : otherValue;
    return [
      ...topSix,
      {
        name: 'อื่นๆ',
        value: otherValue,
        count: otherCount,
        avgScore: otherCount > 0 ? otherValue / otherCount : 0,
        percentage: denom > 0 ? (numer / denom) * 100 : 0,
      },
    ];
  })();

  const donutTotal = isSurvey
    ? donutData.reduce((acc, item) => acc + item.count, 0)
    : donutData.reduce((acc, item) => acc + item.value, 0);

  const enrichedTimeData = timeSeriesData.map((pt) => ({
    ...pt,
    avgScore: pt.count > 0 ? pt.value / pt.count : 0,
  }));

  const cleanCategoryName = cleanTopicLabel(mapping.categoryColumn || 'หมวดหมู่');
  const cleanNumericName = cleanTopicLabel(mapping.numericColumn || 'ค่าตัวเลข');

  return (
    <section
      id="charts"
      aria-label="กราฟวิเคราะห์ข้อมูล"
      className="space-y-5"
    >
      {/* Row 1: Bar Chart + Donut Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Bar Chart */}
        <article className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 mb-5">
            <h2 className="font-display text-base font-semibold text-slate-900">
              {isSurvey
                ? `เปรียบเทียบคะแนนเฉลี่ยตาม${cleanCategoryName}`
                : 'เปรียบเทียบตามหมวดหมู่'}
            </h2>
            <p className="text-xs text-slate-500 truncate max-w-md">
              {cleanCategoryName} · {cleanNumericName}
            </p>
          </div>

          {barData.length === 0 ? (
            <div className="h-[300px] flex items-center justify-center text-sm text-slate-400">
              ไม่มีข้อมูลสำหรับสร้างกราฟแท่ง
            </div>
          ) : (
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={barData}
                  margin={{ top: 8, right: 12, left: 0, bottom: 24 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#E2E8F0"
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: '#475569', fontSize: 12 }}
                    axisLine={{ stroke: '#CBD5E1' }}
                    tickLine={false}
                    interval={0}
                    tickFormatter={(val: string) =>
                      val.length > 18 ? `${val.slice(0, 17)}…` : val
                    }
                  />
                  <YAxis
                    tick={{ fill: '#64748B', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    domain={isSurvey ? [0, 5] : undefined}
                    ticks={isSurvey ? [0, 1, 2, 3, 4, 5] : undefined}
                    tickFormatter={isSurvey ? undefined : formatCompactAxis}
                    width={46}
                  />
                  <Tooltip
                    content={<CategoryTooltip isSurvey={isSurvey} />}
                    cursor={{ fill: '#F1F5F9' }}
                  />
                  <Bar
                    dataKey={isSurvey ? 'avgScore' : 'value'}
                    fill="#0F766E"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={56}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </article>

        {/* Donut Chart */}
        <article className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              {isSurvey
                ? `สัดส่วนผู้ตอบตาม${cleanCategoryName}`
                : 'สัดส่วนตามหมวดหมู่'}
            </h2>
            <p className="text-xs text-slate-500 tabular-nums">
              รวม {formatNumber(donutTotal)} {isSurvey ? 'คน' : ''}
            </p>
          </div>

          {donutData.length === 0 ? (
            <div className="h-[300px] flex items-center justify-center text-sm text-slate-400">
              ไม่มีข้อมูลสำหรับแสดงสัดส่วน
            </div>
          ) : (
            <div className="flex-1 flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-4">
              <div className="w-full sm:w-1/2 lg:w-full xl:w-1/2 h-[230px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={donutData}
                      dataKey={isSurvey ? 'count' : 'value'}
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius="56%"
                      outerRadius="85%"
                      paddingAngle={2}
                      stroke="none"
                    >
                      {donutData.map((entry, index) => (
                        <Cell
                          key={entry.name}
                          fill={CHART_COLORS[index % CHART_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<CategoryTooltip isSurvey={isSurvey} />} />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <ul className="w-full sm:w-1/2 lg:w-full xl:w-1/2 space-y-2.5 text-xs">
                {donutData.map((item, idx) => (
                  <li
                    key={item.name}
                    className="flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{
                          backgroundColor:
                            CHART_COLORS[idx % CHART_COLORS.length],
                        }}
                        aria-hidden="true"
                      />
                      <span
                        className="text-slate-700 truncate"
                        title={item.name}
                      >
                        {item.name}
                      </span>
                    </div>
                    <span className="font-mono font-medium text-slate-900 tabular-nums shrink-0">
                      {isSurvey ? `${item.count} คน · ` : ''}
                      {formatNumber(item.percentage, {
                        maximumFractionDigits: 1,
                      })}
                      %
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </article>
      </div>

      {/* Row 2: Line Chart (Time Series) */}
      <article className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 mb-5">
          <h2 className="font-display text-base font-semibold text-slate-900">
            {isSurvey
              ? 'แนวโน้มจำนวนผู้ตอบแบบประเมินรายวัน'
              : 'แนวโน้มตามเวลา'}
          </h2>
          <p className="text-xs text-slate-500">
            {mapping.dateColumn
              ? `เรียงตามวันที่ (${cleanTopicLabel(mapping.dateColumn)})${
                  isSurvey ? '' : ` · ${cleanNumericName}`
                }`
              : 'ยังไม่ได้เลือกคอลัมน์วันที่'}
          </p>
        </div>

        {!mapping.dateColumn || enrichedTimeData.length === 0 ? (
          <div className="h-[240px] flex flex-col items-center justify-center text-center px-4 border border-dashed border-slate-200 rounded-lg bg-slate-50/50">
            <p className="text-sm font-medium text-slate-700">
              {!mapping.dateColumn
                ? 'ไม่ได้เลือกคอลัมน์วันที่ในตัวตั้งค่า'
                : `ไม่พบข้อมูลรูปแบบวันที่ที่อ่านได้ในคอลัมน์ "${mapping.dateColumn}"`}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              เลือกคอลัมน์วันที่ที่ถูกต้องจากเมนู "แกนวันที่ (Date)" ด้านบนเพื่อแสดงแนวโน้มรายวัน
            </p>
          </div>
        ) : (
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={enrichedTimeData}
                margin={{ top: 10, right: 16, left: 0, bottom: 8 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#E2E8F0"
                />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#475569', fontSize: 12 }}
                  axisLine={{ stroke: '#CBD5E1' }}
                  tickLine={false}
                  minTickGap={24}
                />
                <YAxis
                  allowDecimals={!isSurvey}
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={isSurvey ? undefined : formatCompactAxis}
                  width={46}
                />
                <Tooltip content={<TimeTooltip isSurvey={isSurvey} />} />
                <Line
                  type="monotone"
                  dataKey={isSurvey ? 'count' : 'value'}
                  stroke="#0F766E"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: '#0F766E', strokeWidth: 2, stroke: '#FFFFFF' }}
                  activeDot={{ r: 5.5, fill: '#0F766E', stroke: '#CCFBF1', strokeWidth: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </article>
    </section>
  );
}
