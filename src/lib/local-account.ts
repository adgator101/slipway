export type LocalAccount = {
  username: string;
  repoUrl: string;
};

const KEY = "slipway-account";
const EMPTY: LocalAccount = { username: "", repoUrl: "" };

let account: LocalAccount = { ...EMPTY };
let hydrated = false;

function hydrate(): void {
  if (hydrated || typeof window === "undefined") {
    return;
  }
  hydrated = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) {
      return;
    }
    const parsed = JSON.parse(raw) as Partial<LocalAccount>;
    account = {
      username: String(parsed.username ?? "").trim(),
      repoUrl: String(parsed.repoUrl ?? "").trim(),
    };
  } catch {
    account = { ...EMPTY };
  }
}

export function readLocalAccount(): LocalAccount {
  hydrate();
  return { ...account };
}

export function writeLocalAccount(next: LocalAccount): void {
  hydrate();
  account = {
    username: next.username.trim(),
    repoUrl: next.repoUrl.trim(),
  };
  if (typeof window !== "undefined") {
    window.localStorage.setItem(KEY, JSON.stringify(account));
    window.sessionStorage.removeItem(KEY);
  }
}

export function clearLocalAccount(): void {
  account = { ...EMPTY };
  hydrated = true;
  if (typeof window !== "undefined") {
    window.localStorage.removeItem(KEY);
    window.sessionStorage.removeItem(KEY);
  }
}
