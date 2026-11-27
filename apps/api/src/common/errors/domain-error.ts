import { HttpStatus } from "@nestjs/common";

export interface ErrorDetail {
  field?: string;
  code?: string;
  message: string;
}

export class DomainError extends Error {
  constructor(
    public readonly code: string,
    public readonly httpStatus: number = HttpStatus.BAD_REQUEST,
    message: string,
    public readonly details?: ErrorDetail[],
    public readonly retryAfter?: number,
  ) {
    super(message);
    this.name = "DomainError";
    Object.setPrototypeOf(this, DomainError.prototype);
  }
}
