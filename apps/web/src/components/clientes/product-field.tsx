"use client";

import Link from "next/link";
import { useId } from "react";
import { useFluids } from "./fluids-context";

const labelClass = "text-[11px] uppercase tracking-wide text-navy/45";
const inputClass =
  "mt-1 w-full rounded-xl border border-navy/15 bg-white px-3 py-2 text-navy outline-none focus:border-brass";

function splitProducts(value: string): string[] {
  const parts = value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  return parts.length > 0 ? parts : [""];
}

/** Produto(s) do medidor, escolhidos entre os fluidos cadastrados (guardados como "A, B"). */
export function ProductField({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const fluids = useFluids();
  const listId = useId();
  const products = splitProducts(value);

  function update(next: string[]) {
    onChange(next.map((item) => item.trim()).filter(Boolean).join(", "));
  }

  function setAt(index: number, name: string) {
    const next = [...products];
    next[index] = name;
    onChange(next.join(", ").replace(/^(,\s*)+/, ""));
  }

  return (
    <div className="space-y-2 sm:col-span-2">
      <datalist id={listId}>
        {fluids.map((fluid) => (
          <option key={fluid.id} value={fluid.name} label={fluid.summary} />
        ))}
      </datalist>
      {products.map((name, index) => {
        const match = fluids.find(
          (fluid) => fluid.name.toLowerCase() === name.trim().toLowerCase(),
        );
        const outside = name.trim() !== "" && !match;
        return (
          <div key={index} className="block text-sm">
            <span className={labelClass}>
              {products.length === 1 ? "Produto" : `Produto ${index + 1}`}
            </span>
            <div className="flex items-center gap-2">
              <input
                list={listId}
                value={name}
                onChange={(e) => setAt(index, e.target.value)}
                placeholder="Escolha um fluido cadastrado"
                className={inputClass}
              />
              {products.length > 1 ? (
                <button
                  type="button"
                  onClick={() => update(products.filter((_, i) => i !== index))}
                  className="mt-1 shrink-0 text-xs font-medium text-red-700/80 hover:text-red-700"
                >
                  Tirar
                </button>
              ) : null}
            </div>
            {match ? (
              <span className="mt-1 block text-xs text-navy/55">
                {match.summary || "Cadastrado, sem densidade/viscosidade."}
              </span>
            ) : outside ? (
              <span className="mt-1 block text-xs text-warn">
                Fluido não cadastrado. Escolha um da lista ou{" "}
                <Link href="/fluidos" target="_blank" className="underline">
                  cadastre em Fluidos
                </Link>
                .
              </span>
            ) : null}
          </div>
        );
      })}
      <button
        type="button"
        onClick={() => onChange([...products.filter(Boolean), ""].join(", "))}
        disabled={products[products.length - 1] === ""}
        className="text-xs font-semibold text-navy/70 hover:text-navy disabled:opacity-40"
      >
        + Adicionar outro produto
      </button>
    </div>
  );
}
