import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from "@nestjs/common";
import { Observable } from "rxjs";
import { map } from "rxjs/operators";

export interface EnvelopeResponse<T> {
  data: T;
  meta?: unknown;
}

@Injectable()
export class ResponseEnvelopeInterceptor<T> implements NestInterceptor<
  T,
  EnvelopeResponse<T>
> {
  intercept(
    _context: ExecutionContext,
    next: CallHandler,
  ): Observable<EnvelopeResponse<T>> {
    return next.handle().pipe(
      map((res) => {
        // Jika response bernilai kosong (204 No Content)
        if (res === null || res === undefined) {
          return { data: null as any };
        }

        // Jika response sudah memuat data dan meta
        if (typeof res === "object" && "data" in res) {
          return res;
        }

        return { data: res };
      }),
    );
  }
}
