import { AppError } from './app-error';

export interface UpstreamRequest {
  service: string;
  url: URL;
  label: string;
  timeoutMs: number;
  init?: Omit<RequestInit, 'signal'>;
}

export async function fetchUpstream(request: UpstreamRequest): Promise<Response> {
  try {
    return await fetch(request.url, {
      ...request.init,
      signal: AbortSignal.timeout(request.timeoutMs),
    });
  } catch (err) {
    if (!isTransportError(err)) throw err;
    throw upstreamFailure(request, describeTransportError(err, request.timeoutMs));
  }
}

export async function readUpstreamJson(request: UpstreamRequest, response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch (err) {
    if (err instanceof SyntaxError) throw upstreamFailure(request, 'answered with a body that is not JSON');
    if (!isTransportError(err)) throw err;
    throw upstreamFailure(request, describeTransportError(err, request.timeoutMs));
  }
}

export async function fetchUpstreamJson(
  request: UpstreamRequest,
  notFoundMessage?: string,
): Promise<unknown> {
  const response = await fetchUpstream(request);
  if (response.status === 404 && notFoundMessage !== undefined) {
    throw new AppError(notFoundMessage, 404);
  }
  if (!response.ok) {
    throw upstreamFailure(request, `answered ${response.status} ${response.statusText}`);
  }
  return readUpstreamJson(request, response);
}

function isTransportError(err: unknown): err is TypeError | DOMException {
  return err instanceof TypeError || err instanceof DOMException;
}

function describeTransportError(err: TypeError | DOMException, timeoutMs: number): string {
  if (err instanceof DOMException && err.name === 'TimeoutError') {
    return `timed out after ${timeoutMs} ms`;
  }
  const reason = transportFailureReason(err.cause);
  return reason === null ? err.message : `${err.message} (${reason})`;
}

function transportFailureReason(cause: unknown): string | null {
  if (!(cause instanceof Error)) return null;
  return 'code' in cause && typeof cause.code === 'string' ? cause.code : cause.message;
}

function upstreamFailure(request: UpstreamRequest, what: string): AppError {
  return new AppError(
    `${request.service} is unavailable right now. Try again in a moment.`,
    502,
    `${request.service} ${request.label}: ${what}`,
  );
}
