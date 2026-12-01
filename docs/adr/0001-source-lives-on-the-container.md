# An Item's source lives on its container, not on the Item

The idea brief's suggested Event and Task tables put `source (local/external)` on each item and give local events no calendar at all. We instead put every Event in a Calendar and every Task in a Task List, local ones included, and let the container carry the Source (local, or a Synced container of one Connected Account). A synced Event is otherwise the same concept as a local one: no separate mirror type.

BR-07 already makes the user select calendars and task lists, so containers exist on the synced side whatever we do. Making the local side symmetric gives colour, show and hide, disconnect retention (BR-11), moving an Item between local and synced, and several Connected Accounts one shape instead of a special case per item. A reader comparing the schema with the brief will see the difference; it is deliberate.

## Considered Options

- **Source on each Item** (the brief's table): rejected, because local events would have no container, so BR-07 selection, colour and visibility would need a separate path for them.
- **Local items plus external mirrors**: rejected, because BR-08 makes synced items editable exactly like local ones, so every view would merge two kinds for no gain.
