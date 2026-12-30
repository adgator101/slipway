import type { StageId } from "./types";

export type NodeId = "browser" | "slipway" | "source" | "app" | "database" | "site";
export type LinkId = "request" | "ssh" | "code" | "query" | "probe" | "visit";

export type WalkthroughStep = {
  title: string;
  body: string;
  /** What moves along the active link. */
  packet?: string;
  link?: LinkId;
  direction?: "forward" | "back" | "both";
  /** Nodes doing the work in this step. */
  nodes: NodeId[];
  sourceLabel?: string;
  /** True once the SSH connection is encrypted. */
  secure?: boolean;
  command: string;
  commandLabel: string;
  problem?: string;
  /** Matching steps in the deployment plan. */
  stages?: StageId[];
};

export const CHAPTERS: { title: string; steps: WalkthroughStep[] }[] = [
  {
    title: "Connect over SSH",
    steps: [
      {
        title: "You press Deploy",
        body: "Your browser sends the branch, your repository link and your server password to Slipway over HTTPS. Slipway uses the password for this deploy and does not save it.",
        nodes: ["browser", "slipway"],
        link: "request",
        packet: "Deploy details",
        commandLabel: "What your browser sends",
        command: "POST /api/deployments\ntarget: workshop\nbranch: main\nrepository: github.com/you/your-app\npassword: ••••••••",
      },
      {
        title: "Slipway calls the server",
        body: "SSH lets one computer control another from far away. Slipway opens a connection to the college server's SSH port, just as you would from a terminal.",
        nodes: ["slipway"],
        link: "ssh",
        packet: "Hello",
        commandLabel: "The same thing in a terminal",
        command: "ssh -p PORT your-username@college-server",
        problem: "A timeout here usually means the server is down or the address or port is wrong.",
        stages: ["connect"],
      },
      {
        title: "They agree on a secret key",
        body: "Each side makes a private number and shares only a public half. Combining the two gives both the same secret key, which is never sent. Slipway also checks the server's fingerprint to be sure it's really the college server. From here on, everything is encrypted.",
        nodes: ["slipway"],
        link: "ssh",
        direction: "both",
        packet: "Public half",
        secure: true,
        commandLabel: "What each side works out",
        command: "my private half + your public half\n= the same shared key on both sides",
        problem: "If the fingerprint doesn't match, Slipway stops before sending your password.",
        stages: ["connect"],
      },
      {
        title: "Slipway logs in as you",
        body: "Your username and password travel inside the encrypted connection. The server checks them and opens a session with your account's permissions, so Slipway can only change what you can.",
        nodes: ["slipway"],
        link: "ssh",
        packet: "Password",
        secure: true,
        commandLabel: "What someone watching the network sees",
        command: "9f 3a c1 07 e8 5b 22 d4 71 0c be 96\n(scrambled, not your password)",
        problem: "“Authentication failed” means the username or password is wrong.",
        stages: ["connect"],
      },
    ],
  },
  {
    title: "Update the app",
    steps: [
      {
        title: "The deploy script starts",
        body: "Slipway sends one script through the connection and the server runs it line by line. The first thing it does is open your app's folder. The output comes back as the log you see.",
        nodes: ["slipway", "app"],
        link: "ssh",
        direction: "both",
        packet: "Script and log",
        secure: true,
        commandLabel: "On the server",
        command: "cd ~/apps/workshop",
        problem: "The folder has to exist already. If it doesn't, the deploy stops here.",
        stages: ["inspect"],
      },
      {
        title: "Your code arrives from GitHub",
        body: "The server downloads your code straight from GitHub. The first deploy clones the whole repository. Later deploys only pull the new commits.",
        nodes: ["source", "app"],
        link: "code",
        packet: "Your code",
        secure: true,
        commandLabel: "On the server",
        command: "git fetch origin\ngit checkout main\ngit pull --ff-only origin main",
        problem: "Laravel must be at the top of the repository. The script looks for artisan and composer.json there.",
        stages: ["sync"],
      },
      {
        title: "Composer installs packages",
        body: "Your repository lists the PHP packages it needs but doesn't include them. Composer reads that list and downloads each one into the vendor folder.",
        nodes: ["source", "app"],
        link: "code",
        packet: "Packages",
        sourceLabel: "PHP packages",
        secure: true,
        commandLabel: "On the server",
        command: "composer install --no-interaction --prefer-dist",
        stages: ["composer"],
      },
      {
        title: "Settings and app key",
        body: "The .env file holds settings that differ on each computer, such as the database password. If it's missing, Slipway creates it from .env.example. Laravel also needs an app key to encrypt cookies, so one is made if there isn't one.",
        nodes: ["app"],
        secure: true,
        commandLabel: "On the server, first deploy only",
        command: "cp .env.example .env\nphp artisan key:generate --force",
        problem: "A wrong database password in .env shows up in the next step.",
        stages: ["env", "key"],
      },
      {
        title: "The database is updated",
        body: "Migrations are files that describe changes to your tables. Laravel runs only the ones that haven't run before. If you ticked the seeder option, it then adds your sample data.",
        nodes: ["app", "database"],
        link: "query",
        packet: "New tables",
        secure: true,
        commandLabel: "On the server",
        command: "php artisan migrate --force\nphp artisan db:seed --force   # only if ticked",
        problem: "“Access denied” means the database details in .env are wrong.",
        stages: ["migrate", "seed"],
      },
    ],
  },
  {
    title: "Go live",
    steps: [
      {
        title: "Old caches are cleared",
        body: "Laravel keeps ready-made copies of settings and pages to run faster. Clearing them makes the site use your new code. The script also makes sure Laravel can write to its storage folders.",
        nodes: ["app", "site"],
        secure: true,
        commandLabel: "On the server",
        command: "chmod -R ug+rwx storage bootstrap/cache\nphp artisan optimize:clear",
        stages: ["release"],
      },
      {
        title: "Slipway checks the site",
        body: "Slipway opens your public link like any visitor would. If the page loads, the deploy is marked successful. If not, it tries up to six times before marking it failed.",
        nodes: ["slipway", "site"],
        link: "probe",
        direction: "both",
        packet: "Is it up?",
        commandLabel: "What Slipway requests",
        command: "GET /~your-username/workshop/\n200 OK",
        problem: "“HTTP 500” means the app was deployed but has an error. Look in storage/logs/laravel.log.",
        stages: ["health"],
      },
      {
        title: "Your site is live",
        body: "Slipway closes the SSH connection. Visitors now reach your site directly on the college server, and Slipway isn't involved until you deploy again.",
        nodes: ["browser", "site"],
        link: "visit",
        direction: "both",
        packet: "Your page",
        commandLabel: "Open in a browser",
        command: "https://college-domain/~your-username/workshop/",
      },
    ],
  },
];

export const STEPS = CHAPTERS.flatMap((chapter) => chapter.steps);
