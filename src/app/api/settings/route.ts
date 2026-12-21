import { DEFAULT_SETTINGS } from "@/lib/defaults";
import { storeErrorResponse } from "@/lib/http";
import { readLegacyDeployConfig } from "@/lib/legacy-config";
import { getSettings, saveSettings } from "@/lib/store";
import { validateSettings } from "@/lib/validate";

export async function GET() {
  try {
    const settings = await getSettings();
    const legacy = await readLegacyDeployConfig();
    return Response.json({ settings, defaults: DEFAULT_SETTINGS, legacy });
  } catch (error) {
    return storeErrorResponse(error, "Could not load settings.");
  }
}

export async function PUT(request: Request) {
  try {
    const body = (await request.json()) as Record<string, unknown>;
    const current = await getSettings();
    const settings = validateSettings({
      ...current,
      ...body,
      onboarded: typeof body.onboarded === "boolean" ? body.onboarded : true,
    });
    await saveSettings(settings);
    return Response.json({ settings });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save settings.";
    if (message.includes("Supabase")) {
      return storeErrorResponse(error, message);
    }
    return Response.json({ error: message }, { status: 400 });
  }
}
