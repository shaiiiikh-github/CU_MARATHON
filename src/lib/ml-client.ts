export function getMlBackendUrl(): string {
  return (
    process.env.ML_BACKEND_URL ||
    process.env.NEXT_PUBLIC_API_URL ||
    "http://127.0.0.1:7860"
  ).replace(/\/+$/, "");
}

export async function readUpstreamError(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as { error?: string; message?: string };
    return data.error || data.message || `ML backend returned ${res.status}`;
  } catch {
    return `ML backend returned ${res.status}`;
  }
}
