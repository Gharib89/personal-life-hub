// The Clock port: every rule that depends on the User's date or time of day
// asks it for "now" (ADR 0012). Only the adapters in ./adapters read system time.
export interface Clock {
  now(): Date;
}
