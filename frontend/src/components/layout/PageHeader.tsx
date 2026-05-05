import { Typography } from "antd";
import type { ReactNode } from "react";

interface PageHeaderProps {
  title: string;
  description?: string;
  extra?: ReactNode;
}

export function PageHeader({ title, description, extra }: PageHeaderProps) {
  return (
    <div className="mb-6 flex flex-col gap-3 rounded-xl border border-slate-200/70 bg-white/60 p-4 backdrop-blur-sm sm:flex-row sm:items-start sm:justify-between">
      <div>
        <Typography.Title level={3} className="!mb-1 !text-slate-900">
          {title}
        </Typography.Title>
        {description && (
          <Typography.Text type="secondary" className="text-[15px] leading-relaxed">
            {description}
          </Typography.Text>
        )}
      </div>
      {extra && <div className="flex flex-wrap items-center gap-2">{extra}</div>}
    </div>
  );
}
