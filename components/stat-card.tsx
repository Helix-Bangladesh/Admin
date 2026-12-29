import { Card, CardContent } from "@/components/ui/card";

type StatCardProps = {
  title: string;
  value: string;
  detail?: string;
};

export function StatCard({ title, value, detail }: StatCardProps) {
  return (
    <Card className="admin-hover-lift">
      <CardContent className="p-5 sm:p-6">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink-soft">
          {title}
        </p>
        <div className="mt-3 text-3xl font-semibold tracking-tight text-ink">{value}</div>
        {detail ? <p className="mt-2 text-sm text-muted-foreground">{detail}</p> : null}
      </CardContent>
    </Card>
  );
}
