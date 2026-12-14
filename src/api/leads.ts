export type LeadSubmission = {
  name: string;
  phone: string;
  email: string;
  company: string;
  industry: string;
  monthlyRevenue: number;
  goal: string;
};

export type LeadField = keyof LeadSubmission;
export type LeadFieldErrors = Partial<Record<LeadField, string>>;

type ErrorResponse = {
  error?: string;
  fields?: LeadFieldErrors & { body?: string };
};

export class LeadSubmissionError extends Error {
  readonly fieldErrors: LeadFieldErrors;

  constructor(message: string, fieldErrors: LeadFieldErrors = {}) {
    super(message);
    this.name = "LeadSubmissionError";
    this.fieldErrors = fieldErrors;
  }
}

export const submitLead = async (lead: LeadSubmission): Promise<void> => {
  const response = await fetch("/api/leads", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(lead),
  });

  if (response.ok) {
    return;
  }

  let result: ErrorResponse = {};
  try {
    result = await response.json() as ErrorResponse;
  } catch {
    // The fallback below handles non-JSON server and proxy errors.
  }

  if (response.status === 429) {
    throw new LeadSubmissionError(
      "Saņemts pārāk daudz pieteikumu. Lūdzu, mēģiniet vēlreiz vēlāk.",
    );
  }

  const { body: bodyError, ...fieldErrors } = result.fields ?? {};
  throw new LeadSubmissionError(
    bodyError ?? result.error ?? "Pieteikumu neizdevās nosūtīt. Lūdzu, mēģiniet vēlreiz.",
    fieldErrors,
  );
};
