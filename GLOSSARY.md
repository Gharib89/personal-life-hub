# Morrow

One application for the things a person checks every day (calendar, tasks, notes, weather, prayer times, rates), arranged on a configurable dashboard and synchronised with the person's own Microsoft or Google account.

## People and accounts

**Hub**:
The system itself: the apps a **User** or **Guest** uses and the servers behind them. Its brand name, Morrow (مورو), is only what the User reads on screen; a rebrand never renames the Hub.
_Avoid_: Platform, service, Morrow (in domain language)

**User**:
The one person a hub account belongs to. There is no sharing, delegation or family account.
_Avoid_: Customer, member

**Onboarding**:
The one screen a new **User** is offered once, on the device they signed up on, right after sign-up: set a **Saved Location** or skip. Skipping changes nothing else; a Module that needs a place shows its set-a-location card until one exists.
_Avoid_: Welcome flow, setup wizard, tutorial

**Guest**:
A person using the hub's mobile app on one device without signing up. Their data lives on that device only; they cannot connect an account or use AI features. Signing up carries everything they kept into the new account. A **Guest** has no **Export**, and has **Erase** in place of **Account Deletion**.
_Avoid_: Anonymous user, local-only user

**Connected Account**:
A Microsoft or Google account the User has linked to the hub through the provider's own consent flow. A User may hold several, including two from the same provider.
_Avoid_: Integration, linked login, external account

**Disconnect**:
Ending a Connected Account's link to the hub. Synchronisation stops and the hub stops holding any way to reach the account. If the User keeps its items, each of its Synced containers becomes a Local one with its Items intact; nothing is ever deleted in the account.
_Avoid_: Unlink, remove account

**Privacy View**:
The one screen that shows the **User** what the hub holds and shares: each kind of data and where it is kept (the device, the hub's servers, a **Connected Account**, an AI service), each **Connected Account** with its permissions in plain words, and which **Saved Location** each **Module** reads. A **Guest** sees only what is on their device.
_Avoid_: Privacy settings, data dashboard

**Export**:
A single downloadable copy of everything the hub holds for a **User**, including **Items** in Synced containers, completed **Tasks** and the **Bin**. It never contains a **Connected Account**'s credentials.
_Avoid_: Backup, download, data dump

**Account Deletion**:
Ending a **User**'s hub account and removing everything the hub holds for them, irreversibly and with no grace period; only an anonymous record that the deletion happened remains. Every **Connected Account** is **Disconnected** first, and nothing is ever changed in any of them.
_Avoid_: Close account, deactivate

**Erase**:
A **Guest** clearing all of their data from their device: the Guest's counterpart to **Account Deletion**.
_Avoid_: Reset, wipe

## Items and where they live

**Item**:
Any Event, Task or Note the User keeps in the hub.
_Avoid_: Record, entry, object

**Calendar**:
A named container of Events. Every Event belongs to exactly one Calendar.

**Task List**:
A named container of Tasks. Every Task belongs to exactly one Task List.
_Avoid_: List (alone), project

**Source**:
Where a Calendar or Task List is kept: in the hub only (a **Local** container), or in a Connected Account (a **Synced** container). An Item's Source is its container's Source; an Item never carries a Source of its own.
_Avoid_: Origin, provider (for an Item)

**Synced Calendar** / **Synced Task List**:
A Calendar or Task List of a Connected Account that the User has selected for synchronisation. Containers the User did not select are not in the hub at all. A Synced Task List offers only the **Task** fields its account can hold.
_Avoid_: External calendar, mirror, imported calendar

**Local Calendar** / **Local Task List**:
A Calendar or Task List kept in the hub only. Every User starts with one of each.

**Move**:
Changing an Item's container. Between Sources, the account sees a new item in the target and a deletion in the source, while the hub keeps it as the same Item.

## Time and recurrence

**Event**:
A commitment at a time on a Calendar, local or synced alike.
_Avoid_: Appointment, meeting (as the general term)

**Reminder**:
An alert set to fire a chosen time before an Event starts. An Event can carry several, except in a Microsoft Synced Calendar, which keeps one.
_Avoid_: Alarm, alert (as the stored thing)

**Series**:
A recurring Event: one recurrence rule from which its Occurrences follow. A Synced Series whose rule the hub cannot express is kept exactly as its account wrote it: its Occurrences can still be changed one by one, but its rule cannot be changed in the hub.
_Avoid_: Recurring event (as a noun), master

**Occurrence**:
One instance of a Series on one date, following from the rule rather than kept on its own.
_Avoid_: Instance

**Exception**:
An Occurrence that was changed or cancelled on its own, kept as a departure from its Series.
_Avoid_: Override, modified instance

**Task**:
A thing to do, on one Task List, with an optional due date. A completed Task stays a Task.
_Avoid_: To-do, action item (for a stored Task)

**Effort**:
An optional rough measure of the work a **Task** takes: small, medium or large.
_Avoid_: Estimate, size, story points

**Subtask**:
A checklist step inside one Task.
_Avoid_: Step, checklist item, child task

**Recurring Task**:
A Task with a recurrence rule. Completing it leaves it completed and creates a new Task for the next due date, with the same Subtasks uncompleted, so each occurrence is its own Task.

## Notes

**Note**:
A rich-text page the User writes, kept only in the hub.

**Folder**:
A single-level, named group of Notes. Folders do not nest.
_Avoid_: Notebook, directory

**Attachment**:
An image added to a Note. Notes hold no other kind of file.
_Avoid_: File, upload

**Tag**:
A label on a Note that groups it across Folders.

**Bin**:
Where deleted Notes, Tasks, Folders and Task Lists wait for 30 days before permanent removal, unless the User purges them sooner. Events never enter the Bin. A synced Task in the Bin is already deleted in its account, and restoring it creates it there anew.
_Avoid_: Trash, recycle bin, recoverable area

## Dashboard

**Preferences**:
The User's own settings that hold across every Module and device: language, time zone, first day of week, units, base currency, Default Location, the **Default Calendar** and **Default Task List** that **Capture** files into, hijri display with its **Hijri Adjustment**, AI on or off, **Quiet Hours**, and for each kind of **Notification** whether it is pushed and whether it is **Critical**, plus the time of day a **Task**'s due Notification is sent.
_Avoid_: Profile settings, user settings

**Module settings**:
Settings that belong to one Module only.

**Module**:
One self-contained capability of the hub (Calendar, Tasks, Notes, Weather, Prayer Times and so on). A Module is **enabled** or **disabled** once for the whole account, and its settings are shared by every device.
_Avoid_: Widget, app, card (for the capability)

**Layout**:
The arrangement of enabled Modules for one platform, web or mobile. A Layout shows or hides each enabled Module, at most once; hiding a Module on a Layout does not disable it. Each Module a Layout shows has the width and height the User gave it there. A Layout belongs to the platform, not to the screen: a phone's browser shows the web Layout, stacked in its order. Hiding a Module keeps its place and size on the Layout for when it is added back; removing it forgets them, so it comes back last at its default size. Neither disables it.
_Avoid_: Dashboard (for the arrangement), view

**Arrange mode**:
The dashboard's editing state, in which the User moves, resizes, hides, removes, adds back and resets the Modules on this platform's Layout. Outside it the Layout only shows.

**Destination**:
One of the app's top-level screens the navigation leads to: Home, Calendar, Tasks and Notes. One list of Destinations feeds the tab bar, the top bar's links and the Add chooser; a Destination whose Module is disabled hides from all three.
_Avoid_: Tab, page (for the screen)

**Saved Location**:
A named place the User keeps once and every Module that needs a place reads, found by place-name search (name, country, coordinates, time zone). Exactly one is the **Default Location**: the first one the User keeps, until they choose another. No Module follows the device's live position; when allowed, it only fills in a new Saved Location.
_Avoid_: City, place, address

## Weather

**Weather Notice**:
A warning the hub derives from the forecast for a **Saved Location** when it crosses a fixed severity threshold. It is never presented as an official warning.
_Avoid_: Weather alert, severe weather warning

## Prayer Times

**Calculation Method**:
The named convention of sun angles and offsets from which prayer times follow. The hub uses the one of the **Default Location**'s country, such as Umm al-Qura for Saudi Arabia, and offers no choice ([ADR 0021](docs/adr/0021-the-prayer-method-follows-the-default-locations-country-with-no-setting-or-school.md)), so it is not a **Module setting**. It is shown beside the **Default Location** wherever prayer times are.
_Avoid_: Prayer authority, calculation (alone)

**Juristic School**:
The convention, Shafi'i or Hanafi, that sets the time of Asr. The hub offers none and shows none: Asr is the standard time, when a shadow equals its object's length (ADR 0021).
_Avoid_: Madhab, Asr method

**Hijri Adjustment**:
A shift of minus two to plus two days the User applies to every hijri date the hub shows, to match local announcement.
_Avoid_: Moon-sighting offset, hijri correction

## AI assistance

**AI switch**:
The **Preference** that turns AI on or off for a **User**. It is off until the User turns it on, which first shows what is sent and to whom. With it off nothing goes to an AI service, and every **Module** still works.
_Avoid_: AI toggle, AI consent

**Daily Briefing**:
A written summary of one day, drawn from today's **Events**, the **Tasks** due or overdue, the weather and any **Weather Notice** for the **Default Location**, and the next prayer, from enabled **Modules** only. Every statement in it links to what it rests on. With AI off it is still shown, written from a fixed template.
_Avoid_: Digest, daily summary, morning report

**Capture**:
Turning one sentence the User types into one proposed **Event**, **Task** or **Note**, shown on a confirmation screen with every field editable. Nothing is saved until the User confirms.
_Avoid_: Smart input, AI entry, natural-language input

**Clarifying Question**:
The one question **Capture** asks when a sentence has more than one plausible reading, before the confirmation screen. **Capture** never asks a second.
_Avoid_: Follow-up, disambiguation prompt

**AI Interaction**:
The record of one request to the AI service, refused and unavailable ones included: the feature, what was sent, what came back, the **Items** it referred to, and whether the User confirmed it and when. The User can see and delete their own, and each lapses after 90 days.
_Avoid_: AI log entry, prompt history

**Note Answer**:
An answer to a question the **User** asks about their **Notes**, written only from the Notes it cites, with every statement linked to one. When no Note matches, the hub says so instead of answering.
_Avoid_: AI search, chat with notes

**Suggested Order**:
A proposed order for today's **Tasks**, each with a reason. Taking or rearranging it holds for that day and changes no field of any Task. With AI off, a fixed sort stands in.
_Avoid_: Smart prioritisation, AI ranking

## Scheduling

**Slot Suggestion**:
A free time the hub proposes for a new **Event** the **User** described in a sentence, with the reason it fits. It lies within **Working Hours**, outside **Quiet Hours**, and keeps a **Travel Allowance** clear around neighbouring Events. Choosing one opens the new-Event screen at that time; nothing is saved until the User confirms.
_Avoid_: Smart scheduling, free slot, time suggestion

**Working Hours**:
The days and hours of the week within which the **User** wants **Slot Suggestions**.
_Avoid_: Availability, office hours

**Travel Allowance**:
The gap a **Slot Suggestion** keeps clear before and after a neighbouring **Event**, the same for every Event (30 minutes unless the **User** changes it). It is never worked out from a route.
_Avoid_: Buffer, travel time

## Rates

**Watchlist**:
The currencies and metals the **User** follows, each shown in the User's base currency with the time it was retrieved.
_Avoid_: Portfolio, favourites

**Rate Snapshot**:
One day's exchange rates as the hub retrieved them, kept as the hub's own history and the same for every **User**. Each value it gives carries its retrieval time and is stale 26 hours after it.
_Avoid_: Quote, feed

**Rate Alert**:
A threshold the **User** sets on one **Watchlist** entry. Crossing it sends one **Notification**, worded as data and never as advice; crossing back re-arms it. Its Notification is never **Critical**.
_Avoid_: Price alert, trigger

## Habits and contacts

**Habit**:
Something the **User** means to do regularly, daily, on chosen weekdays or a number of times a week, and marks done day by day. It is kept in the hub only and never synchronised with a **Connected Account**. Unlike a **Recurring Task**, it has no due date and is never completed for good.
_Avoid_: Routine, goal

**Streak**:
The number of consecutive periods in which a **Habit**'s schedule was met. A missed period ends it; the best Streak and the Habit's history remain.
_Avoid_: Chain, run

**Quick Contact**:
A person the **User** picked from a **Connected Account**'s contacts to keep at hand in the hub, shown read-only. A **Guest** has none.
_Avoid_: Favourite, contact (alone)

## Synchronisation

**Sync Conflict**:
An Item changed on two sides since the version either change was made against: the hub and its **Connected Account**, or two of the **User**'s devices, one of them offline (an edit on each side, even to different fields, or an edit against a deletion). It is held with each side's version and its time until the User resolves it as keep one side's version or, between two edits, **Keep both**. On a **Series** it covers one **Exception** when both sides changed the same **Occurrence**, or the whole Series when either side changed its rule.
_Avoid_: Merge conflict, collision

**Sync Window**:
The span of time, from 90 days back to 365 days ahead of today, within which the hub holds a Synced Calendar's Events. Older and later Events stay in the account only. A Series is held whole when any of its Occurrences falls inside.
_Avoid_: Sync range, horizon

**Invitation**:
An Event in a Synced Calendar that someone else organises. The hub shows it, with its attendees, but never changes it or answers it.
_Avoid_: Meeting request, invite (as a noun)

**Rejected Change**:
A change made on a device that the hub refused because it breaks a rule, such as an edit to an **Item** whose container was deleted meanwhile. It stays on that device, with the reason, until the **User** fixes and resends it or discards it. Later changes to the same Item join it, so there is one per Item.
_Avoid_: Failed sync, dropped change, error item

**Read-only Connected Account**:
A **Connected Account** whose **User** granted the hub permission to read but not to change. Its Synced containers show in the hub and cannot be edited there.
_Avoid_: Partial account, view-only integration

## Notifications

**Notification**:
A message the hub sends the **User** about an **Item**, a **Module** or a **Connected Account**, such as a **Reminder** firing, a **Task** falling due, a prayer, a **Weather Notice**, the **Daily Briefing** or an account that needs reconnecting. Every Notification lands in the **Notification Centre**; it is also pushed to the User's phones unless **Quiet Hours** hold it back or the User switched push off for that kind.
_Avoid_: Alert, message (as the stored thing)

**Notification Centre**:
The one list of the User's **Notifications** from the last 30 days, read or unread, the same on every device.
_Avoid_: Inbox, activity feed

**Quiet Hours**:
One window, which may cross midnight, on chosen weekdays (a window counts under the day it starts) and in the User's time zone, during which only **Critical** **Notifications** are pushed; the rest land in the **Notification Centre** unread and are never pushed later.
_Avoid_: Do not disturb, silent mode

**Critical**:
A flag the **User** sets on a kind of **Notification** so that it is pushed during **Quiet Hours**. **Reminders** and prayer Notifications start out Critical.
_Avoid_: Urgent, priority
