import { readFileSync } from "node:fs";
import path from "node:path";
import { bashQuote } from "./validate";

export type RemoteDeployInput = {
  username: string;
  target: string;
  appDir: string;
  dbName: string;
  appUrl: string;
  branch: string;
  repoUrl: string;
  runSeed: boolean;
  updateEnv: boolean;
  dbUser: string;
  dbPass: string;
};

function envWriterPayload(): string {
  const file = path.join(process.cwd(), "src/lib/env-writer.php");
  return readFileSync(file, "utf8");
}

export function buildInspectScript(): string {
  return `set -euo pipefail
echo "WHOAMI=$(whoami)"
echo "HOME=$HOME"
for target in workshop coursework; do
  dir="$HOME/apps/$target"
  if [[ -d "$dir" ]]; then
    echo "DIR_$target=yes"
    if [[ -d "$dir/.git" ]]; then
      echo "GIT_$target=yes"
      echo "BRANCH_$target=$(git -C "$dir" branch --show-current 2>/dev/null || true)"
      echo "COMMIT_$target=$(git -C "$dir" rev-parse --short HEAD 2>/dev/null || true)"
    else
      echo "GIT_$target=no"
    fi
  else
    echo "DIR_$target=no"
    echo "GIT_$target=no"
  fi
done
`;
}

export function buildRemoteDeployScript(input: RemoteDeployInput): string {
  const phpPayload = Buffer.from(envWriterPayload(), "utf8").toString("base64");

  return `set -euo pipefail

USERNAME=${bashQuote(input.username)}
TARGET=${bashQuote(input.target)}
APP_DIR=${bashQuote(input.appDir)}
DB_NAME=${bashQuote(input.dbName)}
APP_URL=${bashQuote(input.appUrl)}
BRANCH=${bashQuote(input.branch)}
REPO_URL=${bashQuote(input.repoUrl)}
RUN_SEED=${bashQuote(input.runSeed ? "1" : "0")}
UPDATE_ENV=${bashQuote(input.updateEnv ? "1" : "0")}
DB_USER=${bashQuote(input.dbUser)}
DB_PASS=${bashQuote(input.dbPass)}
PHP_PAYLOAD=${bashQuote(phpPayload)}

stage() { echo "::slipway:stage:$1"; }

stage inspect
if [[ ! -d "\${HOME}/\${APP_DIR}" ]]; then
  echo "Error: Directory '\${HOME}/\${APP_DIR}' does not exist on the server." >&2
  exit 1
fi

cd "\${HOME}/\${APP_DIR}"
echo "==> Working in: $(pwd)"

stage sync
if [[ ! -d ".git" ]]; then
  if [[ -n "$(ls -A .)" ]]; then
    echo "Error: '\${APP_DIR}' is not empty and has no .git repository." >&2
    echo "Check with 'ls -la' and remove leftover files before cloning." >&2
    exit 1
  fi
  echo "==> First-time setup: cloning \${REPO_URL} (branch: \${BRANCH}) into ./"
  git clone --branch "\${BRANCH}" "\${REPO_URL}" ./
else
  CURRENT_REMOTE="$(git remote get-url origin 2>/dev/null || true)"
  if [[ -n "\${CURRENT_REMOTE}" && "\${CURRENT_REMOTE}" != "\${REPO_URL}" ]]; then
    echo "==> Updating origin remote URL to: \${REPO_URL}"
    git remote set-url origin "\${REPO_URL}"
  fi
  echo "==> Existing deployment found: pulling latest from \${BRANCH}"
  git fetch origin
  git checkout "\${BRANCH}"
  git pull --ff-only origin "\${BRANCH}"
fi

echo "COMMIT=$(git rev-parse --short HEAD)"
echo "BRANCH_NOW=$(git branch --show-current)"

if [[ ! -f "artisan" || ! -f "composer.json" ]]; then
  echo "Error: Laravel root (artisan / composer.json) not found directly inside \${APP_DIR}." >&2
  exit 1
fi

stage composer
echo "==> Installing Composer dependencies"
composer install --no-interaction --prefer-dist

stage env
CONFIGURE_ENV=0
if [[ ! -f ".env" ]]; then
  if [[ ! -f ".env.example" ]]; then
    echo "Error: .env.example not found." >&2
    exit 1
  fi
  echo "==> Creating .env from .env.example"
  cp .env.example .env
  CONFIGURE_ENV=1
elif [[ "\${UPDATE_ENV}" == "1" ]]; then
  echo "==> Updating DB credentials and APP_URL in existing .env"
  CONFIGURE_ENV=1
else
  echo "==> Keeping existing .env"
fi

if [[ "\${CONFIGURE_ENV}" == "1" ]]; then
  if [[ -z "\${DB_PASS}" ]]; then
    echo "Error: Database password is required to write .env." >&2
    exit 1
  fi
  APP_URL_ENV="\${APP_URL}" DB_NAME_ENV="\${DB_NAME}" DB_USER_ENV="\${DB_USER}" DB_PASS_ENV="\${DB_PASS}" PHP_PAYLOAD="\${PHP_PAYLOAD}" \\
    php -r 'eval(base64_decode(getenv("PHP_PAYLOAD") ?: ""));' 
fi

stage key
if ! grep -qE '^APP_KEY=base64:' .env; then
  echo "==> Generating application key"
  php artisan key:generate --force
else
  echo "==> Application key already present"
fi

stage migrate
echo "==> Running database migrations"
php artisan migrate --force

if [[ "\${RUN_SEED}" == "1" ]]; then
  stage seed
  echo "==> Running database seeders"
  php artisan db:seed --force
else
  echo "::slipway:skip:seed"
fi

stage release
echo "==> Preparing writable Laravel directories"
mkdir -p storage/framework/cache storage/framework/sessions storage/framework/views storage/logs bootstrap/cache
chmod -R ug+rwx storage bootstrap/cache || true
echo "==> Clearing Laravel caches"
php artisan optimize:clear || php artisan config:clear
echo "==> Warming \${APP_URL}/"
if command -v curl >/dev/null 2>&1; then
  for attempt in 1 2 3 4 5; do
    code="$(curl -k -sS -o /dev/null -w "%{http_code}" -L --max-time 10 "\${APP_URL}/" || true)"
    echo "Warmup attempt \${attempt}: HTTP \${code:-000}"
    if [[ "\${code}" =~ ^[23][0-9][0-9]$ ]]; then
      break
    fi
    sleep 2
  done
else
  echo "curl is not available on the server; skipping warmup"
fi

echo
echo "=== Deployment complete! ==="
echo "Open in browser: \${APP_URL}/"
`;
}
