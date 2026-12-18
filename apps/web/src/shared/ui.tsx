import { createLink } from "@tanstack/react-router";
import { Link as AstryxLink } from "@astryxdesign/core/Link";
import { Badge } from "@astryxdesign/core/Badge";
import { Button } from "@astryxdesign/core/Button";
import { Heading } from "@astryxdesign/core/Heading";
import { TextInput } from "@astryxdesign/core/TextInput";
export { Button, Badge, Heading, TextInput };
export { AlertDialog } from "@astryxdesign/core/AlertDialog";
export { Card } from "@astryxdesign/core/Card";
export { Selector } from "@astryxdesign/core/Selector";
export { Table } from "@astryxdesign/core/Table";
export { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
export const Link = createLink(AstryxLink);
export function ApprovalBadge({ at }: { at: string | null }) {
  return (
    <Badge
      variant={at ? "success" : "warning"}
      label={at ? "承認済み" : "未承認"}
    />
  );
}
export function ListHeader({
  title,
  action,
  add,
  placeholder,
  query,
  search,
  summary,
}: {
  title: string;
  action: string;
  add: () => void;
  placeholder: string;
  query: string;
  search: (v: string) => void;
  summary: string;
}) {
  return (
    <div className="mb-5 grid gap-6">
      <div className="flex items-center justify-between gap-3">
        <Heading level={1} type="display-3">
          {title}
        </Heading>
        <Button label={action} variant="primary" onClick={add} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="w-full max-w-sm">
          <TextInput
            label={placeholder}
            isLabelHidden
            type="search"
            placeholder={placeholder}
            value={query}
            onChange={search}
            hasClear
          />
        </div>
        <span className="text-sm text-slate-600 tabular-nums">{summary}</span>
      </div>
    </div>
  );
}
