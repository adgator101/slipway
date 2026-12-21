export type LocalAccount = {
  username: string;
  repoUrl: string;
};

const EMPTY: LocalAccount = { username: "", repoUrl: "" };

let account: LocalAccount = { ...EMPTY };

export function readLocalAccount(): LocalAccount {
  return { ...account };
}

export function writeLocalAccount(next: LocalAccount): void {
  account = {
    username: next.username.trim(),
    repoUrl: next.repoUrl.trim(),
  };
  if (typeof window !== "undefined") {
    window.localStorage.removeItem("slipway-account");
    window.sessionStorage.removeItem("slipway-account");
  }
}

export function clearLocalAccount(): void {
  account = { ...EMPTY };
  if (typeof window !== "undefined") {
    window.localStorage.removeItem("slipway-account");
    window.sessionStorage.removeItem("slipway-account");
  }
}
