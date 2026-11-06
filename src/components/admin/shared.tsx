import type { ReactNode } from "react";
import { FileSpreadsheet, FileText, Printer } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { exportCsv, exportXlsx, type ExportTable } from "@/lib/export";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  hint,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: "default" | "success" | "warning" | "muted";
}) {
  return (
    <div className="paper-card p-5">
      <p className="text-[0.65rem] uppercase tracking-[0.2em] text-muted-foreground">{label}</p>
      <p
        className={cn(
          "mt-2 font-display text-3xl",
          tone === "success" && "text-success",
          tone === "warning" && "text-warning",
          tone === "muted" && "text-muted-foreground",
          tone === "default" && "text-primary",
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function ExportButtons({ getTable, fileName }: { getTable: () => ExportTable; fileName: string }) {
  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      <Button variant="outline" size="sm" onClick={() => exportCsv(getTable(), fileName)}>
        <FileText /> CSV
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={async () => {
          try {
            await exportXlsx(getTable(), fileName);
          } catch {
            toast.error("Não foi possível gerar o Excel.");
          }
        }}
      >
        <FileSpreadsheet /> Excel
      </Button>
      <Button variant="outline" size="sm" onClick={() => window.print()}>
        <Printer /> Relatório
      </Button>
    </div>
  );
}

export function today() {
  return new Date().toISOString().slice(0, 10);
}
