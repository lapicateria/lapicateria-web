import { NextResponse } from "next/server";
import { getBusinessHoursSnapshot } from "@/lib/business-hours";
import { getResolvedConversionState } from "@/lib/conversion";

export const dynamic = "force-dynamic";

export async function GET() {
  const now = new Date();
  const { config, resolved } = await getResolvedConversionState(now);
  const businessStatus = await getBusinessHoursSnapshot(now, config);
  return NextResponse.json({
    planOptions: config.planOptions,
    resolved,
    businessStatus,
  }, { headers: { "Cache-Control": "no-store" } });
}
