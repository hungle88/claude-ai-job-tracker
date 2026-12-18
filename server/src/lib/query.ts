import { z } from "zod";

/**
 * A scalar query parameter. Express's query parser turns a repeated key into an array, which is
 * rejected rather than silently picking one value.
 */
export function single<T extends z.ZodType>(schema: T) {
  return z.preprocess((value, ctx) => {
    if (Array.isArray(value)) {
      ctx.addIssue({ code: "custom", message: "Provide this parameter only once" });
      return z.NEVER;
    }
    return value;
  }, schema);
}
