export class AppError extends Error {
  public readonly statusCode: number;
  public readonly logDetail: string | null;

  constructor(message: string, statusCode: number, logDetail: string | null = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.logDetail = logDetail;
  }
}
