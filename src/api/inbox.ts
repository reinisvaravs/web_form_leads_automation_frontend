import type { LeadSubmission } from "./leads";

export const leadStatuses = ["new", "called", "meeting_scheduled", "not_relevant"] as const;
export type LeadStatus = (typeof leadStatuses)[number];
export type AiTemperature = "cold" | "warm" | "hot";
export type AiReviewStatus = "pending" | "completed" | "failed";

export type InboxLead = {
  id: string;
  name: string;
  phone: string;
  email: string;
  company: string;
  industry: string;
  monthlyRevenue: number;
  goal: string;
  status: LeadStatus;
  aiTemperature: AiTemperature | null;
  aiReason: string | null;
  aiCallOpener: string | null;
  aiReviewStatus: AiReviewStatus;
  aiReviewedAt: string | null;
  createdAt: string;
};

export type NotificationDestination = {
  id: string;
  channel: "telegram";
  destination: string;
  label: string | null;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
};

export type TelegramBotProfile = {
  username: string;
  displayName: string;
};

type ApiErrorResponse = {
  error?: string;
};

export class InboxApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "InboxApiError";
    this.status = status;
  }
}

const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(`/api/inbox${path}`, {
    ...init,
    credentials: "include",
  });

  if (!response.ok) {
    let result: ApiErrorResponse = {};
    try {
      result = (await response.json()) as ApiErrorResponse;
    } catch {
      // Use the fallback message when a proxy or server returns non-JSON.
    }

    throw new InboxApiError(result.error ?? "Inbox request failed.", response.status);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
};

export const getInboxSession = async (): Promise<boolean> => {
  const result = await request<{ authenticated: boolean }>("/session");
  return result.authenticated;
};

export const loginToInbox = async (pin: string): Promise<void> => {
  await request<{ message: string }>("/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pin }),
  });
};

export const logoutFromInbox = async (): Promise<void> => {
  await request<void>("/logout", { method: "POST" });
};

export const getInboxLeads = async (): Promise<InboxLead[]> => {
  const result = await request<{ leads: InboxLead[] }>("/leads");
  return result.leads;
};

export const changeLeadStatus = async (leadId: string, status: LeadStatus): Promise<InboxLead> => {
  const result = await request<{ lead: InboxLead }>(`/leads/${leadId}/status`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  return result.lead;
};

export const createInboxLead = async (lead: LeadSubmission): Promise<InboxLead> => {
  const result = await request<{ lead: InboxLead }>("/leads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(lead),
  });
  return result.lead;
};

export const updateInboxLead = async (leadId: string, lead: LeadSubmission): Promise<InboxLead> => {
  const result = await request<{ lead: InboxLead }>(`/leads/${leadId}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(lead),
  });
  return result.lead;
};

export const deleteInboxLead = async (leadId: string): Promise<void> => {
  await request<void>(`/leads/${leadId}`, { method: "DELETE" });
};

export const getNotificationDestinations = async (): Promise<NotificationDestination[]> => {
  const result = await request<{ destinations: NotificationDestination[] }>(
    "/notification-destinations",
  );
  return result.destinations;
};

export const getTelegramBotProfile = async (): Promise<TelegramBotProfile> => {
  const result = await request<{ bot: TelegramBotProfile }>("/telegram-bot");
  return result.bot;
};

export const addNotificationDestination = async (
  destination: string,
  label: string,
): Promise<NotificationDestination> => {
  const result = await request<{ destination: NotificationDestination }>(
    "/notification-destinations",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ destination, label: label || null }),
    },
  );
  return result.destination;
};

export const setNotificationDestinationEnabled = async (
  destinationId: string,
  enabled: boolean,
): Promise<NotificationDestination> => {
  const result = await request<{ destination: NotificationDestination }>(
    `/notification-destinations/${destinationId}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled }),
    },
  );
  return result.destination;
};

export const removeNotificationDestination = async (destinationId: string): Promise<void> => {
  await request<void>(`/notification-destinations/${destinationId}`, { method: "DELETE" });
};
