# Date and time pickers are drawn by the kit, not the platform

The Tasks editor and later screens pick dates and times with one picker component in `core/ui`, drawn by the kit on web and Android alike, rather than the Android system dialog and the browser's date input. We chose this because the approved design starts the week on the User's first day of week Preference (Saturday in the design), mirrors in right-to-left and shows Arabic-Indic digits in Arabic, and the browser's date input can be neither styled to the design nor told which day starts the week. The editor is the same screen on both platforms, so one component keeps it one design.

## Considered Options

- **Platform pickers everywhere**: free to build, but the web and Android pickers look and behave differently and ignore the design.
- **The platform picker on Android, a kit picker on web**: two code paths and two designs for one field.

## Consequences

- The picker's keyboard and screen-reader behaviour is the kit's to build and test, which the platform pickers would have given for free.
