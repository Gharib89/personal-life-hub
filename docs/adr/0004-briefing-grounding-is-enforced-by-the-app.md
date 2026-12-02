# The app grounds the Daily Briefing; the model only writes cited statements

BR-18 requires every statement in the **Daily Briefing** to link to a real record. The app builds the day's facts as a list with ids (Items, a weather snapshot, a prayer time). The model only writes short statements that each cite fact ids. The app then drops any statement that cites nothing or cites an id that was not in the list, and links each one that is left. We chose this because it holds in code whatever the provider. Claude's native citations cannot be combined with structured output, and a provider's promise to stay grounded is not something we can test.

## Considered Options

- **Free prose, with links matched to records afterwards**: rejected. It reads more naturally, but nothing stops a statement about an Event that does not exist.
- **A fixed template with one AI-written greeting**: rejected as an AI feature in name only. It survives as the fallback below.

## Consequences

- The same fact list renders through a fixed template when AI is off, refused or unavailable, so the briefing never disappears (BR-22).
- Weather and the next prayer are citable facts, so their statements link to their Modules the way Item statements link to Items.
- Swapping provider changes the adapter, not the guarantee.
