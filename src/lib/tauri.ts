import { invoke } from "@tauri-apps/api/core";

export interface DashboardSummary {
  artworks_total: number;
  published_last_30_days: number;
  prepared_total: number;
  queued_total: number;
  favorite_total: number;
  optimal_activity_reference: number;
}

export async function getDashboardSummary(): Promise<DashboardSummary> {
  return invoke<DashboardSummary>("get_dashboard_summary");
}

export async function getDatabaseStatus(): Promise<{ ready: boolean }> {
  return invoke<{ ready: boolean }>("get_database_status");
}
