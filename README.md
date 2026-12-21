# Slipway

Local CD console for the Advanced Fullstack course server. It wraps the same Laravel deploy pipeline as `deploy.sh`, with a browser UI for people who do not want to live in the terminal.

## Run

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Cloud hosting

Students only need a browser. The hosted Slipway server still SSHs to the college machine, and that machine pulls the selected branch from GitHub. Host it on a persistent Node.js service such as a VPS, Railway, or Render. Serverless hosts with short timeouts are a poor fit because a deploy usually takes close to a minute. Set `SLIPWAY_DATA_DIR` if the data folder should live on a mounted disk.

## First launch

1. Open **Settings** and enter your server username, GitHub repo, and host details. You can import values already saved by `deploy.sh`.
2. Test SSH with your server password. The password is not stored.
3. Open **Launch**, pick workshop or coursework, and ship.

Workshop and coursework map to `~/apps/workshop` and `~/apps/coursework` on the college server, with databases named `{username}_workshop` and `{username}_coursework`.
