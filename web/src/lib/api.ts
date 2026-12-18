import { getInitData } from "./telegram";
import type { HtmlSelectors, JobDetail, JobSummary, Me, SelectorTestResult, SourcesResponse, Subscription } from "./types";

export class ApiError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

/** In a normal browser during development there is no Telegram login, so we send a fake id (the server must allow it). */
function buildAuthHeaders(): Record<string, string> {
  const initData = getInitData();
  if (initData) return { Authorization: `tma ${initData}` };
  return import.meta.env.DEV ? { "x-dev-telegram-id": "1" } : {};
}

async function request<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const response = await fetch(path, {
    method: init.method ?? "GET",
    headers: { "Content-Type": "application/json", ...buildAuthHeaders() },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });

  if (!response.ok) {
    const { message } = (await response.json().catch(() => ({}))) as { message?: string };
    throw new ApiError(response.status, message ?? "Something went wrong. Please try again.");
  }
  return response.status === 204 ? (undefined as T) : ((await response.json()) as T);
}

/** Every call the app makes to the server, in one place. */
export const api = {
  getMe: () => request<Me>("/api/me"),
  updateSubscription: (patch: Partial<Subscription>) => request<Subscription>("/api/me/subscription", { method: "PUT", body: patch }),
  listJobs: (view: "new" | "saved") => request<JobSummary[]>(`/api/jobs?view=${view}`),
  getJob: (jobId: number) => request<JobDetail>(`/api/jobs/${jobId}`),
  setJobSaved: (jobId: number, isSaved: boolean) => request<void>(`/api/jobs/${jobId}/saved`, { method: isSaved ? "PUT" : "DELETE" }),
  listSources: () => request<SourcesResponse>("/api/sources"),
  addSource: (url: string) => request<{ id: number }>("/api/sources", { method: "POST", body: { url } }),
  updateSourceSelectors: (sourceId: number, selectors: HtmlSelectors) => request<void>(`/api/sources/${sourceId}`, { method: "PATCH", body: { selectors } }),
  testSourceSelectors: (sourceId: number, selectors: HtmlSelectors) => request<SelectorTestResult>(`/api/sources/${sourceId}/test-selectors`, { method: "POST", body: selectors }),
  removeSource: (sourceId: number) => request<void>(`/api/sources/${sourceId}`, { method: "DELETE" }),
  setSourceEnabled: (sourceId: number, enabled: boolean) => request<void>(`/api/sources/${sourceId}/enabled`, { method: "PUT", body: { enabled } }),
};
