import { DEFAULT_SETTINGS } from "@/lib/defaults";
import { readLegacyDeployConfig } from "@/lib/legacy-config";
import { getSettings, saveSettings } from "@/lib/store";
import { validateSettings } from "@/lib/validate";

export async function GET() {
  const settings = await getSettings();
  const legacy = await readLegacyDeployConfig();
  return Response.json({ settings, defaults: DEFAULT_SETTINGS, legacy });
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
    return Response.json(
      { error: error instanceof Error ? error.message : "Could not save settings." },
      { status: 400 },
    );
  }
}
