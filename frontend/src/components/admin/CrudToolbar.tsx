import { PlusOutlined, SearchOutlined } from "@ant-design/icons";
import { Button, Input, Space } from "antd";
import type { ReactNode } from "react";

interface CrudToolbarProps {
  placeholder?: string;
  onSearch: (value: string) => void;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  extra?: ReactNode;
  addLabel?: string;
  onAdd?: () => void;
  showAdd?: boolean;
}

export function CrudToolbar({
  placeholder = "Tìm kiếm...",
  onSearch,
  searchValue,
  onSearchChange,
  extra,
  addLabel = "Thêm mới",
  onAdd,
  showAdd = true,
}: CrudToolbarProps) {
  return (
    <div className="mb-5 flex flex-col gap-3 rounded-xl border border-slate-200/70 bg-white/60 px-3 py-3 backdrop-blur-sm sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
      <Space.Compact className="w-full max-w-full sm:max-w-md">
        <Input
          allowClear
          size="large"
          placeholder={placeholder}
          value={searchValue}
          onChange={(e) => onSearchChange?.(e.target.value)}
          onPressEnter={() => onSearch(searchValue?.trim() ?? "")}
          className="!rounded-l-lg !bg-white/80"
        />
        <Button
          type="primary"
          size="large"
          icon={<SearchOutlined />}
          onClick={() => onSearch(searchValue?.trim() ?? "")}
          className="!rounded-r-lg"
        >
          <span className="hidden xs:inline">Tìm</span>
        </Button>
      </Space.Compact>
      <Space wrap className="w-full sm:w-auto sm:justify-end">
        {extra}
        {showAdd && onAdd && (
          <Button type="primary" size="large" icon={<PlusOutlined />} onClick={onAdd}>
            {addLabel}
          </Button>
        )}
      </Space>
    </div>
  );
}
