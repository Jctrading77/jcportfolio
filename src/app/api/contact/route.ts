import { NextResponse } from "next/server";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const name = body?.name?.toString() ?? "";
  const email = body?.email?.toString() ?? "";
  const message = body?.message?.toString() ?? "";

  if (!name || !email || !message) {
    return NextResponse.json({ ok: false, error: "Dados inválidos" }, { status: 400 });
  }

  // Aqui poderíamos integrar com um serviço de email (ex.: Resend/Nodemailer)
  // Por enquanto, apenas retornamos sucesso.
  return NextResponse.json({ ok: true });
}