import React, { useState } from "react";

function validPayPalUrl(value: string): string | undefined {
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      !["paypal.me", "www.paypal.com", "paypal.com"].includes(url.hostname)
    )
      return undefined;
    return url.href;
  } catch {
    return undefined;
  }
}

export function DevelopmentSupport() {
  const [configured, setConfigured] = useState(() => {
    try {
      return localStorage.getItem("miao.support.paypal") || "";
    } catch {
      return "";
    }
  });
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(configured);
  const [error, setError] = useState("");
  const link = validPayPalUrl(configured);
  return (
    <details style={{ marginTop: 20 }}>
      <summary>Apoya el desarrollo de MIAO</summary>
      <p>
        MIAO es código abierto. Todas sus funcionalidades son gratuitas. Gracias
        a sus colaboradores.
      </p>
      <p>
        <a
          href="https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir"
          target="_blank"
          rel="noreferrer"
        >
          GitHub
        </a>
        {" · "}
        <a
          href="https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir/blob/main/LICENSE"
          target="_blank"
          rel="noreferrer"
        >
          Licencia Apache 2.0
        </a>
        {link && (
          <>
            {" · "}
            <a href={link} target="_blank" rel="noreferrer">
              Donación voluntaria por PayPal
            </a>
          </>
        )}
      </p>
      <button type="button" onClick={() => setEditing(!editing)}>
        Configurar enlace PayPal
      </button>
      {editing && (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            const value = draft.trim();
            const safe = value ? validPayPalUrl(value) : "";
            if (value && !safe) {
              setError("Usa un enlace HTTPS de paypal.com o paypal.me.");
              return;
            }
            try {
              if (safe) localStorage.setItem("miao.support.paypal", safe);
              else localStorage.removeItem("miao.support.paypal");
              setConfigured(safe || "");
              setError("");
              setEditing(false);
            } catch {
              setError("El navegador no permite guardar esta preferencia.");
            }
          }}
        >
          <label>
            Enlace del propietario, guardado solo en este navegador
            <input
              type="url"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
          </label>
          <button type="submit">Guardar</button>
          {error && <p role="alert">{error}</p>}
        </form>
      )}
    </details>
  );
}
