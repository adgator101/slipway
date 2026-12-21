# Slipway

CD console for the Advanced Fullstack course server. It wraps the same Laravel deploy pipeline as `deploy.sh`, with a browser UI for people who do not want to live in the terminal.

## Run

```bash
npm install
cp .env.example .env.local
npm run dev
```

Fill in `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env.local`, then run `supabase/schema.sql` in the Supabase SQL editor.

Open [http://localhost:3000](http://localhost:3000).

## Storage

Host, port, domain, deploy history, and health samples live in Supabase. Server username and GitHub repository are not stored, so the next person does not inherit the last student's account. Passwords are still entered per deploy and are not stored. The service role key stays on the server.

## Cloud hosting

Students only need a browser. The hosted Slipway server still SSHs to the college machine, and that machine pulls the selected branch from GitHub. Serverless hosts with short timeouts are a poor fit for a live deploy, because a deploy usually takes close to a minute.

On Vercel, add the same two Supabase environment variables to the project.

## First launch

1. Open **Settings** and enter your server username, GitHub repo, and host details.
2. Test SSH with your server password. The password is not stored.
3. Open **Launch**, pick workshop or coursework, and ship.

Workshop and coursework map to `~/apps/workshop` and `~/apps/coursework` on the college server, with databases named `{username}_workshop` and `{username}_coursework`.
