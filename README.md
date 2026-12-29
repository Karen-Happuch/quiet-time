# Meno

A daily devotional web app. People sign in with their email, see today's focus and three cards, and mark each one done. The admin email also gets an Admin page to write each day's content and see everyone's progress.

It is a plain static site (no build step), so GitHub Pages can host it. Sign-in and data live in Supabase.

## Set up once

1. **Supabase project.** Create a project at supabase.com.
2. **Database.** Paste `schema.sql` into the Supabase SQL editor, replace `ADMIN_EMAIL_HERE` with the admin's email there, and run it. Do not save the real email into this repo: it is public.
3. **Sign-in code.** In Supabase, go to Authentication, then Email Templates, then Magic Link, and make sure the email shows the code: add `{{ .Token }}` to the template. The app asks for that code, which is what makes sign-in work from the Home Screen on iPhone.
4. **Site URL.** In Authentication, then URL Configuration, set the Site URL to the address where the app is hosted.
5. **Config.** Put the project URL and the publishable (anon) key in `config.js`.
6. **Hosting.** Push to GitHub, then in the repo's Settings, then Pages, deploy from the `main` branch. Free GitHub Pages needs a public repo.

## Updating

Push to `main`. The app loads the newest version the next time it is opened.

Daily content does not need a push: sign in as the admin, tap the date, then Admin.

## Who sees what

- Everyone signed in: the content, and their own progress.
- The admin email only: the Admin page, everyone's progress, and the content editor. The database rules in `schema.sql` enforce this, not just the app.

## Files

- `app.js`: the app. The plan (dates, focus titles, cards) is the block at the top.
- `index.html`: page and styles.
- `config.js`: Supabase project URL and publishable key.
- `sw.js`: lets the app install to the Home Screen and work offline; also receives reminders.
- `schema.sql`: tables and access rules.

## Not built yet

- **Reminders.** Push notifications need a scheduled server function. The receiving side is already in `sw.js`.
- **The chosen voice.** Listen currently uses the phone's built-in voice. A chosen voice from a text-to-speech service replaces it later.
