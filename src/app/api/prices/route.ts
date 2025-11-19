import { NextResponse } from "next/server";

// Lista simples de ativos suportados e seus IDs no CoinGecko
const SUPPORTED = {
  BTC: "bitcoin",
  ETH: "ethereum",
  SOL: "solana",
  USDT: "tether",
  USDC: "usd-coin",
  SUI: "sui",
  TON: "toncoin",
} as const;

type Symbol = keyof typeof SUPPORTED;

export async function GET() {
  try {
    const ids = Object.values(SUPPORTED).join(",");
    const res = await fetch(
      `https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd`,
      { next: { revalidate: 60 } }
    );
    const data = (await res.json()) as Record<string, { usd: number }>;

    const prices: Record<Symbol, number> = {
      BTC: data.bitcoin?.usd ?? 0,
      ETH: data.ethereum?.usd ?? 0,
      SOL: data.solana?.usd ?? 0,
      USDT: data.tether?.usd ?? 1,
      USDC: data["usd-coin"]?.usd ?? 1,
      SUI: data.sui?.usd ?? 0,
      TON: data.toncoin?.usd ?? 0,
    } as Record<Symbol, number>;
    return NextResponse.json({ prices });
  } catch (e) {
    return NextResponse.json({ prices: {} }, { status: 200 });
  }
}