"use client";
import { useEffect, useMemo, useState } from "react";

type Holding = {
  symbol: string;
  amount: number;
  priceUsd?: number;
};

type Prices = Record<string, number>;

const SYMBOLS: string[] = ["BTC", "ETH", "SOL", "USDT", "USDC", "SUI", "TON"];

export default function CryptoPortfolio() {
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [prices, setPrices] = useState<Prices>({});
  const [loadingPrices, setLoadingPrices] = useState<boolean>(false);
  const [lastUpdated, setLastUpdated] = useState<number | null>(null);
  const [address, setAddress] = useState<string>("");
  const [network, setNetwork] = useState<"evm" | "solana" | "sui" | "ton" | "all">("evm");
  const [importStatus, setImportStatus] = useState<"idle" | "loading" | "error">("idle");
  const [symbol, setSymbol] = useState<string>("BTC");
  const [amount, setAmount] = useState<string>("");
  const [sortBy, setSortBy] = useState<"value_desc" | "amount_desc" | "symbol_asc">("value_desc");

  useEffect(() => {
    setHydrated(true);
    try {
      const raw = window.localStorage.getItem("holdings");
      if (raw) {
        setHoldings(JSON.parse(raw));
      } else {
        setHoldings([
          { symbol: "BTC", amount: 0.02 },
          { symbol: "ETH", amount: 0.5 },
        ]);
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem("holdings", JSON.stringify(holdings));
  }, [holdings, hydrated]);

  useEffect(() => {
    const fetchPrices = async () => {
      try {
        setLoadingPrices(true);
        const res = await fetch("/api/prices");
        const data = await res.json();
        setPrices(data.prices ?? {});
        setLastUpdated(Date.now());
      } catch {}
      finally {
        setLoadingPrices(false);
      }
    };
    fetchPrices();
    const id = setInterval(fetchPrices, 60_000);
    return () => clearInterval(id);
  }, []);

  const total = useMemo(() => {
    return holdings.reduce((sum, h) => {
      const price = typeof h.priceUsd === "number" ? h.priceUsd : (prices[h.symbol] ?? 0);
      return sum + price * h.amount;
    }, 0);
  }, [holdings, prices]);

  const addHolding = () => {
    const qty = Number(amount);
    if (!qty || qty <= 0) return;
    setHoldings((prev) => [...prev, { symbol, amount: qty }]);
    setAmount("");
  };

  const importFromWallet = async () => {
    const addr = address.trim();
    const isValid =
      (network === "evm" && /^0x[a-fA-F0-9]{40}$/.test(addr)) ||
      (network === "solana" && /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr)) ||
      (network === "sui" && /^0x[a-fA-F0-9]{40,64}$/.test(addr)) ||
      (network === "ton" && /^(EQ|UQ)[a-zA-Z0-9_-]{46}$/.test(addr)) ||
      (network === "all" && (
        /^0x[a-fA-F0-9]{40}$/.test(addr) ||
        /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr) ||
        /^0x[a-fA-F0-9]{40,64}$/.test(addr) ||
        /^(EQ|UQ)[a-zA-Z0-9_-]{46}$/.test(addr)
      ));
    if (!isValid) {
      setImportStatus("error");
      return;
    }
    setImportStatus("loading");
    try {
      const res = await fetch(`/api/wallet?address=${addr}&network=${network}`);
      const data = await res.json();
      const imported: Holding[] = (data?.holdings || []).map((h: any) => ({
        symbol: String(h.symbol),
        amount: Number(h.amount) || 0,
        priceUsd: typeof h.priceUsd === "number" ? h.priceUsd : undefined,
      }));
      if (imported.length) {
        setHoldings((prev) => {
          const mapAmount = new Map<string, number>();
          const mapPrice = new Map<string, number | undefined>();
          for (const h of prev) {
            mapAmount.set(h.symbol, (mapAmount.get(h.symbol) || 0) + h.amount);
            if (typeof h.priceUsd === "number") mapPrice.set(h.symbol, h.priceUsd);
          }
          for (const h of imported) {
            mapAmount.set(h.symbol, (mapAmount.get(h.symbol) || 0) + h.amount);
            if (typeof h.priceUsd === "number") mapPrice.set(h.symbol, h.priceUsd);
          }
          return Array.from(mapAmount.entries()).map(([sym, amt]) => ({ symbol: sym, amount: amt, priceUsd: mapPrice.get(sym) }));
        });
        setImportStatus("idle");
      } else {
        setImportStatus("error");
      }
    } catch (e) {
      setImportStatus("error");
    }
  };

  const removeHolding = (idx: number) => {
    setHoldings((prev) => prev.filter((_, i) => i !== idx));
  };

  const sortedHoldings = useMemo(() => {
    const list = [...holdings];
    const px = (h: Holding) => (typeof h.priceUsd === "number" ? h.priceUsd : (prices[h.symbol] ?? 0));
    if (sortBy === "value_desc") {
      list.sort((a, b) => (px(b) * b.amount) - (px(a) * a.amount));
    } else if (sortBy === "amount_desc") {
      list.sort((a, b) => b.amount - a.amount);
    } else if (sortBy === "symbol_asc") {
      list.sort((a, b) => a.symbol.localeCompare(b.symbol));
    }
    return list;
  }, [holdings, prices, sortBy]);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-neutral-200 p-4 bg-white text-neutral-900">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-sm mb-1">Rede</label>
          <select
              value={network}
              onChange={(e) => setNetwork(e.target.value as any)}
              className="rounded-md border border-neutral-300 bg-white text-neutral-900 px-3 py-2"
            >
              <option value="evm">Ethereum (EVM)</option>
              <option value="solana">Solana</option>
              <option value="sui">Sui</option>
              <option value="ton">TON</option>
              <option value="all">Todas as redes</option>
            </select>
          </div>
          <div className="grow sm:grow-0">
            <label className="block text-sm mb-1">Endereço da carteira ({network})</label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder={network === "evm" ? "0x..." : network === "solana" ? "Ex.: 7aB..." : network === "sui" ? "0x..." : network === "ton" ? "Ex.: EQ..." : "Endereço da rede (EVM/Solana/Sui/TON)"}
              className="w-full sm:w-[360px] rounded-md border border-neutral-300 bg-white text-neutral-900 px-3 py-2"
            />
          </div>
          <button
            onClick={importFromWallet}
            className="h-[38px] inline-flex items-center rounded-md border border-neutral-300 bg-white text-neutral-900 px-3 text-sm hover:bg-neutral-100"
          >
            Importar da Carteira
          </button>
          {importStatus === "error" && (
            <span className="text-red-400 text-sm">Endereço inválido ou sem dados.</span>
          )}
          {importStatus === "loading" && (
            <span className="text-neutral-400 text-sm">Importando...</span>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-neutral-200 p-4 bg-white text-neutral-900">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-sm mb-1">Ativo</label>
            <select
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              className="rounded-md border border-neutral-300 bg-white text-neutral-900 px-3 py-2"
            >
              {SYMBOLS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm mb-1">Quantidade</label>
            <input
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              type="number"
              step="any"
              placeholder="0.00"
              className="rounded-md border border-neutral-300 bg-white text-neutral-900 px-3 py-2 w-36"
            />
          </div>
          <button
            onClick={addHolding}
            className="h-[38px] inline-flex items-center rounded-md border border-neutral-300 bg-white text-neutral-900 px-3 text-sm hover:bg-neutral-100"
          >
            Adicionar
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-neutral-200 p-4 bg-white text-neutral-900">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-3">
            <label className="block text-sm">Ordenar por</label>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="rounded-md border border-neutral-300 bg-white text-neutral-900 px-3 py-2"
            >
              <option value="value_desc">Maior valor (USD)</option>
              <option value="amount_desc">Maior quantidade</option>
              <option value="symbol_asc">Ativo (A→Z)</option>
            </select>
          </div>
          {hydrated && (
            <div className="text-sm text-neutral-400">
              {loadingPrices ? (
                <span>Atualizando preços…</span>
              ) : lastUpdated ? (
                <span>Última atualização: {new Date(lastUpdated).toLocaleTimeString()}</span>
              ) : (
                <span>Preços carregados</span>
              )}
            </div>
          )}
        </div>
        <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="text-neutral-400">
              <th className="text-left font-normal py-2">Ativo</th>
              <th className="text-right font-normal py-2">Preço (USD)</th>
              <th className="text-right font-normal py-2">Quantidade</th>
              <th className="text-right font-normal py-2">Valor (USD)</th>
              <th className="py-2"></th>
            </tr>
          </thead>
          <tbody>
            {hydrated && sortedHoldings.map((h, idx) => {
              const price = typeof h.priceUsd === "number" ? h.priceUsd : (prices[h.symbol] ?? 0);
              const value = price * h.amount;
              return (
                <tr key={idx} className="border-t border-neutral-200">
                  <td className="py-2">{h.symbol}</td>
                  <td className="py-2 text-right">${price.toFixed(2)}</td>
                  <td className="py-2 text-right">{h.amount}</td>
                  <td className="py-2 text-right">${value.toFixed(2)}</td>
                  <td className="py-2 text-right">
                    <button
                      onClick={() => removeHolding(idx)}
                      className="rounded-md border border-neutral-300 px-2 py-1 hover:bg-neutral-100"
                    >
                      Remover
                    </button>
                  </td>
                </tr>
              );
            })}
            {hydrated && loadingPrices && sortedHoldings.length === 0 && (
              <tr className="border-t border-neutral-200">
                <td colSpan={5} className="py-4 text-center text-neutral-400">Carregando dados…</td>
              </tr>
            )}
          </tbody>
        </table>
        </div>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-neutral-200 p-4 bg-white text-neutral-900">
        <span className="text-neutral-400">Total estimado</span>
        <span className="text-xl font-semibold">${total.toFixed(2)}</span>
      </div>
    </div>
  );
}