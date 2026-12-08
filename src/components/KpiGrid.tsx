import { ColumnMapping, KpiSummary } from '../types/dashboard';
import { formatNumber } from '../utils/csvParser';
import { SurveyAnalysis } from '../utils/topicAnalyzer';

interface KpiGridProps {
  kpi: KpiSummary;
  mapping: ColumnMapping;
  isLoading: boolean;
  uniqueCategoriesCount: number;
  surveyAnalysis?: SurveyAnalysis;
}

export function KpiGrid({
  kpi,
  mapping,
  isLoading,
  uniqueCategoriesCount,
  surveyAnalysis,
}: KpiGridProps) {
  if (isLoading) {
    return (
      <section
        id="overview"
        aria-label="สรุปตัวเลขสำคัญ"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="bg-white border border-slate-200 rounded-xl p-5 animate-pulse"
          >
            <div className="h-4 w-28 bg-slate-200 rounded mb-3" />
            <div className="h-8 w-36 bg-slate-200 rounded mb-2" />
            <div className="h-3.5 w-24 bg-slate-100 rounded" />
          </div>
        ))}
      </section>
    );
  }

  if (surveyAnalysis?.isSurvey) {
    const high = surveyAnalysis.highestQuestion;
    const low = surveyAnalysis.lowestQuestion;

    return (
      <section
        id="overview"
        aria-label="สรุปผลแบบประเมินสำคัญ"
        className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
      >
        {/* Survey Card 1: Total Responses */}
        <article className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">
              ผู้ตอบแบบประเมินทั้งหมด
            </p>
            <p className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 mt-1.5 tabular-nums tracking-tight">
              {surveyAnalysis.totalResponses.toLocaleString('th-TH')}{' '}
              <span className="text-base font-normal text-slate-500">คน</span>
            </p>
          </div>
          <p className="text-xs text-slate-500 mt-3 tabular-nums">
            แบ่งตาม {uniqueCategoriesCount.toLocaleString('th-TH')} กลุ่ม ·{' '}
            {surveyAnalysis.questions.length} หัวข้อประเมิน
          </p>
        </article>

        {/* Survey Card 2: Overall Average Score */}
        <article className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">
              คะแนนความพึงพอใจเฉลี่ยรวม
            </p>
            <p className="font-display text-2xl sm:text-3xl font-semibold text-teal-800 mt-1.5 tabular-nums tracking-tight">
              {surveyAnalysis.overallAverage.toFixed(2)}{' '}
              <span className="text-base font-normal text-slate-400">
                / 5.00
              </span>
            </p>
          </div>
          <p className="text-xs text-slate-500 mt-3">
            ระดับผลประเมิน: {surveyAnalysis.overallRatingLabel}
          </p>
        </article>

        {/* Survey Card 3: Highest-Scoring Question */}
        <article className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">
              หัวข้อที่ได้คะแนนสูงสุด
            </p>
            <p
              className="font-display text-base sm:text-lg font-semibold text-slate-900 mt-1.5 line-clamp-2 leading-snug"
              title={high?.shortLabel || '-'}
            >
              {high ? high.shortLabel : '-'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-3 tabular-nums">
            {high ? (
              <>
                <span className="font-semibold text-teal-800">
                  เฉลี่ย {high.average.toFixed(2)} / 5.00
                </span>
                <span aria-hidden="true">·</span>
                <span>{high.count} คน</span>
              </>
            ) : (
              <span>-</span>
            )}
          </div>
        </article>

        {/* Survey Card 4: Lowest-Scoring Question */}
        <article className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">
              หัวข้อที่ควรปรับปรุงเพิ่มเติม
            </p>
            <p
              className="font-display text-base sm:text-lg font-semibold text-slate-900 mt-1.5 line-clamp-2 leading-snug"
              title={low?.shortLabel || '-'}
            >
              {low ? low.shortLabel : '-'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-3 tabular-nums">
            {low ? (
              <>
                <span className="font-semibold text-amber-700">
                  เฉลี่ย {low.average.toFixed(2)} / 5.00
                </span>
                <span aria-hidden="true">·</span>
                <span>{low.count} คน</span>
              </>
            ) : (
              <span>-</span>
            )}
          </div>
        </article>
      </section>
    );
  }

  return (
    <section
      id="overview"
      aria-label="สรุปตัวเลขสำคัญ"
      className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
    >
      {/* Card 1: Total */}
      <article className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">ยอดรวมทั้งหมด</p>
          <p className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 mt-1.5 tabular-nums tracking-tight">
            {formatNumber(kpi.total)}
          </p>
        </div>
        <p className="text-xs text-slate-500 mt-3 truncate">
          อ้างอิงคอลัมน์ {mapping.numericColumn || '-'}
        </p>
      </article>

      {/* Card 2: Average */}
      <article className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">ค่าเฉลี่ยต่อรายการ</p>
          <p className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 mt-1.5 tabular-nums tracking-tight">
            {formatNumber(kpi.average, { maximumFractionDigits: 2 })}
          </p>
        </div>
        <p className="text-xs text-slate-500 mt-3 tabular-nums">
          คำนวณจากรายการที่มีค่าตัวเลข
        </p>
      </article>

      {/* Card 3: Total Records */}
      <article className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
        <div>
          <p className="text-xs font-medium text-slate-500">จำนวนรายการทั้งหมด</p>
          <p className="font-display text-2xl sm:text-3xl font-semibold text-slate-900 mt-1.5 tabular-nums tracking-tight">
            {kpi.count.toLocaleString('th-TH')}
          </p>
        </div>
        <p className="text-xs text-slate-500 mt-3 tabular-nums">
          ครอบคลุม {uniqueCategoriesCount.toLocaleString('th-TH')} หมวดหมู่
        </p>
      </article>

      {/* Card 4: Top Category */}
      <article className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">หมวดหมู่ที่มียอดสูงสุด</p>
          <p
            className="font-display text-xl sm:text-2xl font-semibold text-teal-800 mt-1.5 truncate"
            title={kpi.topCategory?.name || '-'}
          >
            {kpi.topCategory ? kpi.topCategory.name : '-'}
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-3 tabular-nums">
          {kpi.topCategory ? (
            <>
              <span className="font-medium text-slate-700">
                {formatNumber(kpi.topCategory.value)}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                คิดเป็น{' '}
                {formatNumber(kpi.topCategory.percentage, {
                  maximumFractionDigits: 1,
                })}
                %
              </span>
            </>
          ) : (
            <span>ไม่มีข้อมูลหมวดหมู่</span>
          )}
        </div>
      </article>
    </section>
  );
}
