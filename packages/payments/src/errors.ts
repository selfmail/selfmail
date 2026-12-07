import { Data } from "effect";

export class DatabaseError extends Data.TaggedError("DatabaseError")<{
  cause: unknown;
  message: string;
}> {}

export class NotFoundError extends Data.TaggedError("NotFoundError")<{
  message: string;
}> {}
