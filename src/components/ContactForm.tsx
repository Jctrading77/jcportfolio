"use client";
import { useState } from "react";

export default function ContactForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  const submit = async () => {
    setStatus("sending");
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, message }),
      });
      if (!res.ok) throw new Error("fail");
      setStatus("sent");
      setName("");
      setEmail("");
      setMessage("");
    } catch (e) {
      setStatus("error");
    }
  };

  return (
    <div className="space-y-4">
      <div className="grid sm:grid-cols-2 gap-4">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Seu nome"
          className="rounded-md border border-neutral-300 bg-white text-neutral-900 px-3 py-2"
        />
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Seu email"
          type="email"
          className="rounded-md border border-neutral-300 bg-white text-neutral-900 px-3 py-2"
        />
      </div>
      <textarea
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Sua mensagem"
        rows={5}
        className="w-full rounded-md border border-neutral-300 bg-white text-neutral-900 px-3 py-2"
      />
      <div className="flex items-center gap-3">
        <button
          onClick={submit}
          disabled={status === "sending"}
          className="inline-flex items-center rounded-md border border-neutral-300 bg-white text-neutral-900 px-4 py-2 text-sm hover:bg-neutral-100 disabled:opacity-60"
        >
          {status === "sending" ? "Enviando..." : "Enviar"}
        </button>
        {status === "sent" && (
          <span className="text-green-400 text-sm">Mensagem enviada!</span>
        )}
        {status === "error" && (
          <span className="text-red-400 text-sm">Algo deu errado. Tente novamente.</span>
        )}
      </div>
    </div>
  );
}