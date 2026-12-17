import { NextResponse } from "next/server";
import {
  getResolvedConversionState,
  readConversionConfig,
  type ConversionConfig,
  writeConversionConfig,
} from "@/lib/conversion";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await getResolvedConversionState(new Date(), await readConversionConfig(true)));
  } catch {
    return NextResponse.json({ error: "No se ha podido leer la configuración." }, { status: 503 });
  }
}

export async function POST(request: Request) {
  try {
    const payload = (await request.json()) as ConversionConfig;
    await writeConversionConfig(payload);
    return GET();
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "No se ha podido guardar la configuración de conversión.";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
