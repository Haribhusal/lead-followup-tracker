export type SourceType = "csv" | "excel" | "json" | "api" | "url" | "manual";

export interface SourceColumnMapping {
  uploadedColumn: string;
  systemField: string;
}
