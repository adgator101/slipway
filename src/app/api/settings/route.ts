import { DEFAULT_SETTINGS } from "@/lib/defaults";
import { storeErrorResponse } from "@/lib/http";
import { getSettings, saveSettings } from "@/lib/store";
import { validateRepoUrl, validateSettings, validateSharedSettings, validateUsername } from "@/lib/validate";

export async function GET() {
  try {
    const settings = await getSettings();
    return Response.json({
      settings: { ...settings, username: "", repoUrl: "" },
      defaults: DEFAULT_SETTINGS,
    });
  } catch (error) {
    return storeErrorResponse(error, "Could not load settings.");
  }
}

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const current = await getSettings();
    const shared = validateSharedSettings({
      ...current,
      ...body,
      onboarded: typeof body.onboarded === "boolean" ? body.onboarded : true,
    });
    const username = validateUsername(body.username);
    const repoUrl = validateRepoUrl(body.repoUrl);
    await saveSettings({ ...shared, username: "", repoUrl: "" });
    return Response.json({
      settings: validateSettings({ ...shared, username, repoUrl }),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save settings.";
    if (message.includes("Supabase")) {
      return storeErrorResponse(error, message);
    }
    return Response.json({ error: message }, { status: 400 });
  }
}
