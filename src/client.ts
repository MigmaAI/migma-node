import { version } from '../package.json';
import { detectAgentId } from './agent-identity';
import { MigmaError, MigmaErrorCode } from './errors';
import type { ApiResponse, MigmaResult } from './types/common';

export interface ClientConfig {
  baseUrl: string;
  maxRetries: number;
  retryDelay: number;
  agentId?: string;
}

type HttpMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';

interface RequestOptions {
  method: HttpMethod;
  path: string;
  body?: Record<string, unknown> | FormData;
  query?: Record<string, string | number | boolean | undefined>;
  headers?: Record<string, string>;
  maxRetries?: number;
}

function errorData(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

/** Per-call options for write methods (POST/PUT/PATCH/DELETE). */
export interface CallOptions {
  /** Override automatic retries for this call. Use 0 for unsafe writes. */
  maxRetries?: number;
  /**
   * Optional Idempotency-Key (max 100 chars). The same key, operation and body
   * within 24h replay the original response; another operation or body returns
   * 409 IDEMPOTENCY_CONFLICT. Reused across this call's automatic retries.
   */
  idempotencyKey?: string;
}

export class MigmaClient {
  private readonly apiKey: string;
  private readonly config: ClientConfig;
  private readonly headers: Record<string, string>;

  constructor(apiKey: string, config: ClientConfig) {
    this.apiKey = apiKey;
    this.config = config;

    this.headers = {
      Authorization: `Bearer ${this.apiKey}`,
      'Content-Type': 'application/json',
      'User-Agent': `migma-node/${version}`,
    };
    const agentId = detectAgentId(config.agentId);
    if (agentId) {
      this.headers['X-Agent-Id'] = agentId;
    }
  }

  async request<T>(options: RequestOptions): Promise<MigmaResult<T>> {
    const url = this.buildUrl(options.path, options.query);
    const attempts = (options.maxRetries ?? this.config.maxRetries) + 1;

    let lastError: MigmaError | null = null;

    for (let attempt = 0; attempt < attempts; attempt++) {
      try {
        const response = await fetch(url, {
          method: options.method,
          ...this.encode(options),
        });

        const json = await readJson<T>(response);

        if (!response.ok || !json?.success) {
          const error = new MigmaError(
            failureMessage(response, json),
            response.status,
            undefined,
            json?.code,
            errorData(json?.data)
          );

          if (response.status >= 500 || response.status === 429) {
            lastError = error;
            if (attempt < attempts - 1) {
              const delay =
                response.status === 429
                  ? (this.parseRetryAfter(response) ??
                    this.config.retryDelay * (attempt + 1))
                  : this.config.retryDelay * Math.pow(2, attempt);
              await this.sleep(delay);
              continue;
            }
          }

          return { data: null, error };
        }

        return { data: json.data as T, error: null };
      } catch (err: unknown) {
        lastError = new MigmaError(
          err instanceof Error ? err.message : 'Network error',
          0,
          MigmaErrorCode.NETWORK_ERROR
        );

        if (attempt < attempts - 1) {
          await this.sleep(this.config.retryDelay * Math.pow(2, attempt));
          continue;
        }
      }
    }

    return { data: null, error: lastError! };
  }

  /**
   * For endpoints where the API returns `{ success, data, count }` and we want
   * both the data array and the count together.
   */
  async requestWithCount<T>(
    options: RequestOptions
  ): Promise<MigmaResult<{ data: T; count: number }>> {
    const url = this.buildUrl(options.path, options.query);

    try {
      const response = await fetch(url, {
        method: options.method,
        headers: { ...this.headers, ...options.headers },
        body: options.body ? JSON.stringify(options.body) : undefined,
      });

      const json = await readJson<T>(response);

      if (!response.ok || !json?.success) {
        return {
          data: null,
          error: new MigmaError(
            failureMessage(response, json),
            response.status,
            undefined,
            json?.code,
            errorData(json?.data)
          ),
        };
      }

      return {
        data: { data: json.data as T, count: json.count ?? 0 },
        error: null,
      };
    } catch (err: unknown) {
      return {
        data: null,
        error: new MigmaError(
          err instanceof Error ? err.message : 'Network error',
          0,
          MigmaErrorCode.NETWORK_ERROR
        ),
      };
    }
  }

  async get<T>(
    path: string,
    query?: Record<string, string | number | boolean | undefined>
  ) {
    return this.request<T>({ method: 'GET', path, query });
  }

  async getWithCount<T>(
    path: string,
    query?: Record<string, string | number | boolean | undefined>
  ) {
    return this.requestWithCount<T>({ method: 'GET', path, query });
  }

  async post<T>(path: string, body?: Record<string, unknown>, options?: CallOptions) {
    return this.request<T>({ method: 'POST', path, body, headers: this.callHeaders(options), maxRetries: options?.maxRetries });
  }

  async postForm<T>(path: string, body: FormData, options?: CallOptions) {
    return this.request<T>({ method: 'POST', path, body, headers: this.callHeaders(options), maxRetries: options?.maxRetries });
  }

  async patch<T>(path: string, body?: Record<string, unknown>, options?: CallOptions) {
    return this.request<T>({ method: 'PATCH', path, body, headers: this.callHeaders(options), maxRetries: options?.maxRetries });
  }

  async put<T>(path: string, body?: Record<string, unknown>, options?: CallOptions) {
    return this.request<T>({ method: 'PUT', path, body, headers: this.callHeaders(options), maxRetries: options?.maxRetries });
  }

  async delete<T>(
    path: string,
    query?: Record<string, string | number | boolean | undefined>,
    options?: CallOptions
  ) {
    return this.request<T>({ method: 'DELETE', path, query, headers: this.callHeaders(options), maxRetries: options?.maxRetries });
  }

  /** JSON by default. A form body drops the JSON header so fetch sets the multipart one with its boundary. */
  private encode(options: RequestOptions): Pick<RequestInit, 'headers' | 'body'> {
    const headers: Record<string, string> = { ...this.headers, ...options.headers };
    if (options.body instanceof FormData) {
      delete headers['Content-Type'];
      return { headers, body: options.body };
    }
    return { headers, body: options.body ? JSON.stringify(options.body) : undefined };
  }

  private callHeaders(options?: CallOptions): Record<string, string> | undefined {
    if (options?.idempotencyKey) {
      return { 'Idempotency-Key': options.idempotencyKey };
    }
    return undefined;
  }

  private buildUrl(
    path: string,
    query?: Record<string, string | number | boolean | undefined>
  ): string {
    const url = new URL(`${this.config.baseUrl}${path}`);
    if (query) {
      for (const [key, value] of Object.entries(query)) {
        if (value !== undefined && value !== null) {
          url.searchParams.set(key, String(value));
        }
      }
    }
    return url.toString();
  }

  private parseRetryAfter(response: Response): number | null {
    const retryAfter = response.headers.get('Retry-After');
    if (retryAfter) {
      const seconds = parseInt(retryAfter, 10);
      if (!isNaN(seconds)) return seconds * 1000;
    }
    return null;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}

/** A gateway or proxy can answer with an HTML page; report its status instead of a JSON parse error. */
async function readJson<T>(response: Response): Promise<ApiResponse<T> | null> {
  const text = await response.text();
  try {
    return JSON.parse(text) as ApiResponse<T>;
  } catch {
    return null;
  }
}

function failureMessage(response: Response, json: ApiResponse<unknown> | null): string {
  if (json?.error) return json.error;
  return json
    ? `Request failed with status ${response.status}`
    : `Request failed with status ${response.status}: the server did not return JSON`;
}
