# Recurrence uses one pattern set both providers share; other rules are kept untouched

The hub stores a Series' rule in one pattern set that Microsoft's `patternedRecurrence` and Google's RRULE can both express: daily, weekly on chosen days, monthly by date or by nth weekday, yearly, each ending by date, by count or never. Every Series the hub creates or edits uses only this set. A Synced Series whose account rule falls outside it keeps the account's rule as written: the hub computes and shows its Occurrences and lets the User change single Occurrences, but never rewrites the rule.

We chose this because BR-08 requires a rule and its Exceptions to survive a round trip unchanged, and a rule the hub never rewrites cannot be damaged by translation. The everyday rules fit the shared set, so read-only rules should be rare. A reader will wonder why some Series cannot have their pattern edited; this is why.

## Considered Options

- **Store each provider's native rule format**: rejected, since every editor, the Occurrence expansion and the conflict check would handle two rule models.
- **Store only the expanded Occurrences**: rejected, since an edit to the whole Series could not be sent back as a rule, which breaks BR-08, and the glossary's Series is a rule.
