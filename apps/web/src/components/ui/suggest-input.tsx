"use client";

import { useId, type InputHTMLAttributes } from "react";

/** Remove vazios e duplicatas (case-insensitive), mantém ordem alfabética. */
export function uniqueSuggestions(...groups: Array<Iterable<string>>): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const group of groups) {
    for (const raw of group) {
      const value = String(raw || "").trim();
      if (!value) continue;
      const key = value.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(value);
    }
  }
  return out.sort((a, b) => a.localeCompare(b, "pt-BR"));
}

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "list"> & {
  suggestions: string[];
  /** id fixo opcional (útil quando o campo aparece em vários forms na mesma página). */
  listId?: string;
};

/**
 * Campo de texto livre com sugestões de valores já usados (datalist nativo).
 * Digite a primeira letra — o navegador lista opções; dá para escolher ou seguir digitando.
 */
export function SuggestInput({
  suggestions,
  listId,
  className,
  ...rest
}: Props) {
  const autoId = useId();
  const id = listId || `suggest-${autoId}`;
  const hasSuggestions = suggestions.length > 0;

  return (
    <>
      <input
        {...rest}
        list={hasSuggestions ? id : undefined}
        autoComplete="off"
        className={className}
      />
      {hasSuggestions ? (
        <datalist id={id}>
          {suggestions.map((option) => (
            <option key={option.toLowerCase()} value={option} />
          ))}
        </datalist>
      ) : null}
    </>
  );
}
