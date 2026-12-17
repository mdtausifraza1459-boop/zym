import React from 'react';

interface MonthlySeriesItem {
  month: string;
  revenue: number;
  expense: number;
}

export const RevenueExpenseChart: React.FC<{
  data: MonthlySeriesItem[];
  currency: string;
}> = ({ data, currency }) => {
  const maxVal = Math.max(
    1000,
    ...data.flatMap((d) => [d.revenue, d.expense])
  );

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-base font-semibold text-[#F2F5F3]">Monthly Revenue vs Expenses</h3>
          <p className="text-xs text-[#A1ABA6] mt-0.5">6-month cashflow comparison</p>
        </div>
        <div className="flex items-center gap-4 text-xs text-[#A1ABA6]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#39FF14]" />
            Revenue
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#5B6862]" />
            Expenses
          </span>
        </div>
      </div>

      <div className="grid grid-cols-6 gap-3 items-end h-52 pt-4 pb-2 border-b border-[#222B27]">
        {data.map((item) => {
          const revPct = Math.max(4, Math.round((item.revenue / maxVal) * 100));
          const expPct = Math.max(4, Math.round((item.expense / maxVal) * 100));
          return (
            <div key={item.month} className="flex flex-col items-center h-full justify-end group">
              <div className="w-full flex items-end justify-center gap-1.5 h-full">
                <div className="relative flex-1 max-w-[22px] h-full flex items-end">
                  <div
                    className="w-full rounded-t bg-[#39FF14]/85 group-hover:bg-[#39FF14] transition-colors"
                    style={{ height: `${revPct}%` }}
                    title={`Revenue ${item.month}: ${currency}${item.revenue.toLocaleString()}`}
                  />
                </div>
                <div className="relative flex-1 max-w-[22px] h-full flex items-end">
                  <div
                    className="w-full rounded-t bg-[#5B6862]/80 group-hover:bg-[#7A8781] transition-colors"
                    style={{ height: `${expPct}%` }}
                    title={`Expense ${item.month}: ${currency}${item.expense.toLocaleString()}`}
                  />
                </div>
              </div>
              <div className="mt-2 text-[11px] font-mono-num text-[#A1ABA6] whitespace-nowrap">
                {item.month.slice(5)}/{item.month.slice(2, 4)}
              </div>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-3 gap-4 pt-3 text-xs">
        <div>
          <span className="text-[#A1ABA6]">Latest Revenue</span>
          <p className="font-mono-num font-semibold text-[#39FF14] mt-0.5">
            {currency}
            {(data[data.length - 1]?.revenue || 0).toLocaleString()}
          </p>
        </div>
        <div>
          <span className="text-[#A1ABA6]">Latest Expenses</span>
          <p className="font-mono-num font-semibold text-[#F2F5F3] mt-0.5">
            {currency}
            {(data[data.length - 1]?.expense || 0).toLocaleString()}
          </p>
        </div>
        <div>
          <span className="text-[#A1ABA6]">Period Peak</span>
          <p className="font-mono-num font-semibold text-[#F2F5F3] mt-0.5">
            {currency}
            {Math.max(...data.map((d) => d.revenue)).toLocaleString()}
          </p>
        </div>
      </div>
    </div>
  );
};

export const PlanBreakdownChart: React.FC<{
  data: { planName: string; count: number }[];
}> = ({ data }) => {
  const total = Math.max(
    1,
    data.reduce((s, d) => s + d.count, 0)
  );
  return (
    <div className="w-full">
      <div className="mb-4">
        <h3 className="text-base font-semibold text-[#F2F5F3]">Membership Plan Distribution</h3>
        <p className="text-xs text-[#A1ABA6] mt-0.5">Active roster split by package</p>
      </div>
      <div className="space-y-3">
        {data.map((item) => {
          const pct = Math.round((item.count / total) * 100);
          return (
            <div key={item.planName}>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-[#F2F5F3] font-medium truncate pr-2">{item.planName}</span>
                <span className="font-mono-num text-[#A1ABA6] shrink-0">
                  {item.count} ({pct}%)
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#080B0A] overflow-hidden border border-[#222B27]">
                <div
                  className="h-full bg-[#39FF14] rounded-full transition-all"
                  style={{ width: `${Math.max(6, pct)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
