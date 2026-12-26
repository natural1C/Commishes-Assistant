import { invoke } from "@tauri-apps/api/core";
import { open } from "@tauri-apps/plugin-dialog";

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

export async function getArtworkFolder(): Promise<string | null> {
  return invoke<string | null>("get_artwork_folder");
}

export async function saveArtworkFolder(folderPath: string): Promise<void> {
  return invoke<void>("save_artwork_folder", { folderPath });
}

export async function selectArtworkFolder(): Promise<string | null> {
  const selected = await open({
    directory: true,
    multiple: false,
    title: "Выберите папку с артами"
  });

  if (typeof selected === "string") {
    return selected;
  }

  return null;
}