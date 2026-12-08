# A Note is Markdown text, and its images sit in private Storage behind the backend

A Note's body is plain text in a small Markdown subset: `#` and `##` headings, `-` bullets, `- [ ]` and `- [x]` checklist items, `**bold**` and `*italic*` inside a line, and `![alt](attachment:<id>)` lines that place an Attachment's image. The app edits it in a text field with a toolbar that inserts the markers, and renders it with its own small renderer, where a checklist item is ticked with one tap. The same code runs on web and Android.

An Attachment's image is kept in a private Supabase Storage bucket, `attachments`, at `<user_id>/<attachment_id>`, and only the backend touches the bucket, through an Attachment store port with the project's secret key. A device sends the image's bytes to `PUT /v1/notes/:noteId/attachments/:id`, once the Note has reached the backend. The backend checks the Note is the User's, stores the bytes, then creates the Attachment's row, which syncs to every device. To show the image, a device asks `GET /v1/attachments/:id/url` for a link signed for an hour.

We chose Markdown text because one editor has to work on web and Android with no WebView, because Search and the later Note Answers read words, not a document tree, and because plain text keeps a Sync Conflict readable. We chose a backend-owned bucket because the backend owns business rules: what counts as an image, the 10 MB limit, and that the Note is the User's own. It also keeps Storage keys and policies out of the app, which signs in only to Supabase Auth.

## Considered Options

- **A rich-text editor in a WebView (a DOM component), storing HTML or a document tree**: rejected, since it adds a WebView and an editor dependency on Android, and search would have to parse the stored tree.
- **The app uploads straight to Storage, guarded by Storage row-level-security policies**: rejected, since the image rules would live in SQL policies and the app, and the app would import Supabase outside `core/auth`.
- **Image bytes in Postgres**: rejected, since every device syncs every row eagerly, and the free plan's database is small.

## Consequences

- The backend needs `SUPABASE_SECRET_KEY`. Without it the Attachment routes answer 503, and Notes still work without images.
- Adding an image needs a connection, and the Note must have uploaded first. The device waits for its queue, then retries a `not_found` answer a few times.
- Showing an image needs a connection too: a device keeps no image bytes and asks for a signed link each time it shows one. Offline, a Note's text works in full, and its images show the error placeholder.
- Formatting is per line. There is no table, colour or nested list, and a marker typed by hand is formatting.
- An image line whose Attachment never arrived shows an error placeholder, not broken text.
