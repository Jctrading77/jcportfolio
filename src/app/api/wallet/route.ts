import { NextResponse } from "next/server";

// EVM via Ethplorer (freekey)
const ETHPLORER = "https://api.ethplorer.io";
const API_KEY = "freekey";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const address = (url.searchParams.get("address") || "").trim();
  const network = (url.searchParams.get("network") || "evm").toLowerCase();

  try {
    if (network === "evm") {
      if (!/^0x[a-fA-F0-9]{40}$/.test(address)) {
        return NextResponse.json({ error: "Endereço EVM inválido" }, { status: 400 });
      }
      const res = await fetch(`${ETHPLORER}/getAddressInfo/${address}?apiKey=${API_KEY}`);
      if (!res.ok) {
        return NextResponse.json({ error: "Falha ao consultar carteira" }, { status: 502 });
      }
      const data = await res.json();
      const holdings: { symbol: string; amount: number; priceUsd?: number }[] = [];
      const ethBal = Number(data?.ETH?.balance ?? 0);
      if (ethBal > 0) holdings.push({ symbol: "ETH", amount: ethBal });
      const tokens: any[] = Array.isArray(data?.tokens) ? data.tokens : [];
      const erc20WithBalance = tokens
        .map((t: any) => ({
          address: (t?.tokenInfo?.address || "").toLowerCase(),
          symbol: (t?.tokenInfo?.symbol || "").toUpperCase(),
          decimals: Number(t?.tokenInfo?.decimals ?? 0) || 0,
          rawBalance: Number(t?.balance ?? 0) || 0,
        }))
        .filter((x) => x.address && x.rawBalance > 0);

      // Buscar preços via CoinGecko para os contratos ERC20
      if (erc20WithBalance.length) {
        const addresses = erc20WithBalance.map((x) => x.address).join(",");
        try {
          const priceRes = await fetch(
            `https://api.coingecko.com/api/v3/simple/token_price/ethereum?contract_addresses=${addresses}&vs_currencies=usd`
          );
          const priceData = (await priceRes.json()) as Record<string, { usd?: number }>;
          const priceMap = new Map<string, number>();
          for (const [addr, obj] of Object.entries(priceData || {})) {
            if (obj?.usd) priceMap.set(addr.toLowerCase(), obj.usd);
          }
          for (const x of erc20WithBalance) {
            const amount = x.decimals > 0 ? x.rawBalance / Math.pow(10, x.decimals) : x.rawBalance;
            if (amount > 0) holdings.push({ symbol: x.symbol, amount, priceUsd: priceMap.get(x.address) });
          }
        } catch {
          // Caso preços falhem, ainda retornamos os tokens sem priceUsd
          for (const x of erc20WithBalance) {
            const amount = x.decimals > 0 ? x.rawBalance / Math.pow(10, x.decimals) : x.rawBalance;
            if (amount > 0) holdings.push({ symbol: x.symbol, amount });
          }
        }
      }
      // Filtrar: apenas ativos com valor > USD 5 (ETH usa preço simples)
      let ethPrice = 0;
      if (ethBal > 0) {
        try {
          const pr = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd`);
          const pj = await pr.json();
          ethPrice = Number(pj?.ethereum?.usd ?? 0) || 0;
        } catch {}
      }
      const minUsd = 5;
      const filtered = holdings.filter((h) => {
        const px = typeof h.priceUsd === "number" ? h.priceUsd : (h.symbol === "ETH" ? ethPrice : 0);
        return (px * h.amount) > minUsd;
      });
      return NextResponse.json({ holdings: filtered });
    }

    if (network === "solana") {
      // Solana: importar SOL e todos SPL tokens (jsonParsed) + preços via CoinGecko
      if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)) {
        return NextResponse.json({ error: "Endereço Solana inválido" }, { status: 400 });
      }
      const rpc = "https://api.mainnet-beta.solana.com";
      // 1) SOL balance
      const bodySol = { jsonrpc: "2.0", id: 1, method: "getBalance", params: [address] };
      const resSol = await fetch(rpc, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(bodySol) });
      if (!resSol.ok) return NextResponse.json({ error: "Falha RPC Solana" }, { status: 502 });
      const dataSol = await resSol.json();
      const lamports = Number(dataSol?.result?.value ?? 0);
      const sol = lamports / 1_000_000_000;

      // 2) SPL token accounts (jsonParsed)
      const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
      const bodySpl = {
        jsonrpc: "2.0",
        id: 2,
        method: "getTokenAccountsByOwner",
        params: [
          address,
          { programId: TOKEN_PROGRAM },
          { encoding: "jsonParsed" }
        ],
      };
      const resSpl = await fetch(rpc, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(bodySpl) });
      if (!resSpl.ok) return NextResponse.json({ error: "Falha RPC Solana (tokens)" }, { status: 502 });
      const dataSpl = await resSpl.json();
      const accounts: any[] = dataSpl?.result?.value ?? [];
      const mintAmounts = new Map<string, number>();
      const mintDecimals = new Map<string, number>();
      for (const acc of accounts) {
        const info = acc?.account?.data?.parsed?.info;
        const mint = info?.mint;
        const tokenAmount = info?.tokenAmount;
        const uiAmount = Number(tokenAmount?.uiAmount ?? 0);
        const decimals = Number(tokenAmount?.decimals ?? 0) || 0;
        if (mint && uiAmount > 0) {
          mintAmounts.set(mint, (mintAmounts.get(mint) || 0) + uiAmount);
          mintDecimals.set(mint, decimals);
        }
      }

      const mints = Array.from(mintAmounts.keys());
      // 3) Mapear símbolos via token list oficial
      let symbolMap = new Map<string, string>();
      try {
        const listRes = await fetch("https://cdn.jsdelivr.net/gh/solana-labs/token-list@main/src/tokens/solana.tokenlist.json");
        const listJson = await listRes.json();
        const tokens: any[] = listJson?.tokens ?? [];
        for (const t of tokens) {
          const addr = t?.address;
          const sym = (t?.symbol || "").toUpperCase();
          if (addr && sym) symbolMap.set(addr, sym);
        }
      } catch {}

      // 4) Preços via CoinGecko (solana platform)
      let priceMap = new Map<string, number>();
      if (mints.length) {
        const addressesParam = mints.join(",");
        try {
          const priceRes = await fetch(`https://api.coingecko.com/api/v3/simple/token_price/solana?contract_addresses=${addressesParam}&vs_currencies=usd`);
          const priceData = (await priceRes.json()) as Record<string, { usd?: number }>;
          for (const [mint, obj] of Object.entries(priceData || {})) {
            if (obj?.usd) priceMap.set(mint, obj.usd);
          }
        } catch {}
      }

      const holdings: { symbol: string; amount: number; priceUsd?: number }[] = [];
      // Preço do SOL para aplicar threshold
      let solPrice = 0;
      if (sol > 0) {
        try {
          const pr = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd`);
          const pj = await pr.json();
          solPrice = Number(pj?.solana?.usd ?? 0) || 0;
        } catch {}
      }
      if (sol > 0) holdings.push({ symbol: "SOL", amount: sol, priceUsd: solPrice || undefined });
      for (const mint of mints) {
        const amount = mintAmounts.get(mint) || 0;
        if (amount > 0) {
          const symbol = symbolMap.get(mint) || (mint.slice(0, 6).toUpperCase());
          const priceUsd = priceMap.get(mint);
          holdings.push({ symbol, amount, priceUsd });
        }
      }

      const minUsd = 5;
      const filtered = holdings.filter((h) => ((h.priceUsd ?? 0) * h.amount) > minUsd);
      return NextResponse.json({ holdings: filtered });
    }

    if (network === "sui") {
      // Sui: suix_getBalances e somar SUI (0x2::sui::SUI) em MIST
      if (!/^0x[a-fA-F0-9]{40,64}$/.test(address)) {
        return NextResponse.json({ error: "Endereço Sui inválido" }, { status: 400 });
      }
      const rpc = "https://fullnode.mainnet.sui.io";
      const body = {
        jsonrpc: "2.0",
        id: 1,
        method: "suix_getBalances",
        params: [address],
      };
      const res = await fetch(rpc, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (!res.ok) return NextResponse.json({ error: "Falha RPC Sui" }, { status: 502 });
      const data = await res.json();
      const balances: any[] = data?.result ?? [];
      const suiItem = balances.find((b: any) => b.coinType?.includes("0x2::sui::SUI"));
      const mist = Number(suiItem?.totalBalance ?? 0);
      const sui = mist / 1_000_000_000;
      let suiPrice = 0;
      if (sui > 0) {
        try {
          const pr = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=sui&vs_currencies=usd`);
          const pj = await pr.json();
          suiPrice = Number(pj?.sui?.usd ?? 0) || 0;
        } catch {}
      }
      const holdings = sui > 0 ? [{ symbol: "SUI", amount: sui, priceUsd: suiPrice || undefined }] : [];
      const minUsd = 5;
      const filteredSui = holdings.filter((h) => ((h.priceUsd ?? 0) * h.amount) > minUsd);
      return NextResponse.json({ holdings: filteredSui });
    }

    if (network === "ton") {
      // TON: TonAPI saldo em nanotons
      if (!/^(EQ|UQ)[a-zA-Z0-9_-]{46}$/.test(address)) {
        return NextResponse.json({ error: "Endereço TON inválido" }, { status: 400 });
      }
      const res = await fetch(`https://tonapi.io/v2/accounts/${address}`);
      if (!res.ok) return NextResponse.json({ error: "Falha TonAPI" }, { status: 502 });
      const data = await res.json();
      const nano = Number(data?.balance ?? 0);
      const ton = nano / 1_000_000_000;
      let tonPrice = 0;
      if (ton > 0) {
        try {
          const pr = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=toncoin&vs_currencies=usd`);
          const pj = await pr.json();
          tonPrice = Number(pj?.toncoin?.usd ?? 0) || 0;
        } catch {}
      }
      const holdings = ton > 0 ? [{ symbol: "TON", amount: ton, priceUsd: tonPrice || undefined }] : [];
      const minUsd = 5;
      const filteredTon = holdings.filter((h) => ((h.priceUsd ?? 0) * h.amount) > minUsd);
      return NextResponse.json({ holdings: filteredTon });
    }

    if (network === "all") {
      // Tentar todas as redes compatíveis com o formato do endereço fornecido
      const isEvm = /^0x[a-fA-F0-9]{40}$/.test(address);
      const isSol = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address);
      const isSui = /^0x[a-fA-F0-9]{40,64}$/.test(address);
      const isTon = /^(EQ|UQ)[a-zA-Z0-9_-]{46}$/.test(address);

      if (!isEvm && !isSol && !isSui && !isTon) {
        return NextResponse.json({ error: "Endereço não corresponde a nenhuma rede" }, { status: 400 });
      }

      const merged = new Map<string, number>();
      const priceMap = new Map<string, number>();

      const pushHoldings = (list: { symbol: string; amount: number; priceUsd?: number }[]) => {
        for (const h of list) {
          merged.set(h.symbol, (merged.get(h.symbol) || 0) + h.amount);
          if (typeof h.priceUsd === "number") priceMap.set(h.symbol, h.priceUsd);
        }
      };

      if (isEvm) {
        const res = await fetch(`${ETHPLORER}/getAddressInfo/${address}?apiKey=${API_KEY}`);
        if (res.ok) {
          const data = await res.json();
          const evm: { symbol: string; amount: number; priceUsd?: number }[] = [];
          const ethBal = Number(data?.ETH?.balance ?? 0);
          if (ethBal > 0) evm.push({ symbol: "ETH", amount: ethBal });
          const tokens: any[] = Array.isArray(data?.tokens) ? data.tokens : [];
          const erc20 = tokens
            .map((t: any) => ({
              address: (t?.tokenInfo?.address || "").toLowerCase(),
              symbol: (t?.tokenInfo?.symbol || "").toUpperCase(),
              decimals: Number(t?.tokenInfo?.decimals ?? 0) || 0,
              rawBalance: Number(t?.balance ?? 0) || 0,
            }))
            .filter((x) => x.address && x.rawBalance > 0);

          if (erc20.length) {
            const addresses = erc20.map((x) => x.address).join(",");
            try {
              const priceRes = await fetch(
                `https://api.coingecko.com/api/v3/simple/token_price/ethereum?contract_addresses=${addresses}&vs_currencies=usd`
              );
              const priceData = (await priceRes.json()) as Record<string, { usd?: number }>;
              const pmap = new Map<string, number>();
              for (const [addr, obj] of Object.entries(priceData || {})) {
                if (obj?.usd) pmap.set(addr.toLowerCase(), obj.usd);
              }
              for (const x of erc20) {
                const amount = x.decimals > 0 ? x.rawBalance / Math.pow(10, x.decimals) : x.rawBalance;
                if (amount > 0) evm.push({ symbol: x.symbol, amount, priceUsd: pmap.get(x.address) });
              }
            } catch {
              for (const x of erc20) {
                const amount = x.decimals > 0 ? x.rawBalance / Math.pow(10, x.decimals) : x.rawBalance;
                if (amount > 0) evm.push({ symbol: x.symbol, amount });
              }
            }
          }
          pushHoldings(evm);
        }
      }

      if (isSol) {
        const rpc = "https://api.mainnet-beta.solana.com";
        // SOL
        const bodySol = { jsonrpc: "2.0", id: 1, method: "getBalance", params: [address] };
        const resSol = await fetch(rpc, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(bodySol) });
        if (resSol.ok) {
          const data = await resSol.json();
          const lamports = Number(data?.result?.value ?? 0);
          const sol = lamports / 1_000_000_000;
          if (sol > 0) pushHoldings([{ symbol: "SOL", amount: sol }]);
        }

        // SPL tokens
        const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
        const bodySpl = { jsonrpc: "2.0", id: 2, method: "getTokenAccountsByOwner", params: [address, { programId: TOKEN_PROGRAM }, { encoding: "jsonParsed" }] };
        const resSpl = await fetch(rpc, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(bodySpl) });
        if (resSpl.ok) {
          const dataSpl = await resSpl.json();
          const accounts: any[] = dataSpl?.result?.value ?? [];
          const mintAmounts = new Map<string, number>();
          for (const acc of accounts) {
            const info = acc?.account?.data?.parsed?.info;
            const mint = info?.mint;
            const tokenAmount = info?.tokenAmount;
            const uiAmount = Number(tokenAmount?.uiAmount ?? 0);
            if (mint && uiAmount > 0) {
              mintAmounts.set(mint, (mintAmounts.get(mint) || 0) + uiAmount);
            }
          }
          const mints = Array.from(mintAmounts.keys());
          let symbolMap = new Map<string, string>();
          try {
            const listRes = await fetch("https://cdn.jsdelivr.net/gh/solana-labs/token-list@main/src/tokens/solana.tokenlist.json");
            const listJson = await listRes.json();
            const tokens: any[] = listJson?.tokens ?? [];
            for (const t of tokens) {
              const addr = t?.address;
              const sym = (t?.symbol || "").toUpperCase();
              if (addr && sym) symbolMap.set(addr, sym);
            }
          } catch {}

          let priceMap = new Map<string, number>();
          if (mints.length) {
            const addressesParam = mints.join(",");
            try {
              const priceRes = await fetch(`https://api.coingecko.com/api/v3/simple/token_price/solana?contract_addresses=${addressesParam}&vs_currencies=usd`);
              const priceData = (await priceRes.json()) as Record<string, { usd?: number }>;
              for (const [mint, obj] of Object.entries(priceData || {})) {
                if (obj?.usd) priceMap.set(mint, obj.usd);
              }
            } catch {}
          }

          const solSpl: { symbol: string; amount: number; priceUsd?: number }[] = [];
          for (const mint of mints) {
            const amount = mintAmounts.get(mint) || 0;
            if (amount > 0) {
              const symbol = symbolMap.get(mint) || (mint.slice(0, 6).toUpperCase());
              const priceUsd = priceMap.get(mint);
              solSpl.push({ symbol, amount, priceUsd });
            }
          }
          pushHoldings(solSpl);
        }
      }

      if (isSui) {
        const rpc = "https://fullnode.mainnet.sui.io";
        const body = { jsonrpc: "2.0", id: 1, method: "suix_getBalances", params: [address] };
        const res = await fetch(rpc, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
        if (res.ok) {
          const data = await res.json();
          const balances: any[] = data?.result ?? [];
          const suiItem = balances.find((b: any) => b.coinType?.includes("0x2::sui::SUI"));
          const mist = Number(suiItem?.totalBalance ?? 0);
          const sui = mist / 1_000_000_000;
          if (sui > 0) pushHoldings([{ symbol: "SUI", amount: sui }]);
        }
      }

      if (isTon) {
        const res = await fetch(`https://tonapi.io/v2/accounts/${address}`);
        if (res.ok) {
          const data = await res.json();
          const nano = Number(data?.balance ?? 0);
          const ton = nano / 1_000_000_000;
          if (ton > 0) pushHoldings([{ symbol: "TON", amount: ton }]);
        }
      }

      // Preços para nativos presentes
      const nativeIds: { symbol: string; id: string }[] = [];
      if (merged.has("ETH")) nativeIds.push({ symbol: "ETH", id: "ethereum" });
      if (merged.has("SOL")) nativeIds.push({ symbol: "SOL", id: "solana" });
      if (merged.has("SUI")) nativeIds.push({ symbol: "SUI", id: "sui" });
      if (merged.has("TON")) nativeIds.push({ symbol: "TON", id: "toncoin" });
      if (nativeIds.length) {
        try {
          const ids = nativeIds.map((n) => n.id).join(",");
          const pr = await fetch(`https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd`);
          const pj = await pr.json();
          for (const n of nativeIds) {
            const usd = Number(pj?.[n.id]?.usd ?? 0) || 0;
            if (usd) priceMap.set(n.symbol, usd);
          }
        } catch {}
      }
      const holdings = Array.from(merged.entries()).map(([symbol, amount]) => ({ symbol, amount, priceUsd: priceMap.get(symbol) ?? undefined }));
      const minUsdAll = 5;
      const filteredAll = holdings.filter((h) => ((h.priceUsd ?? 0) * h.amount) > minUsdAll);
      return NextResponse.json({ holdings: filteredAll });
    }

    return NextResponse.json({ error: "Rede não suportada" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: "Erro inesperado" }, { status: 500 });
  }
}