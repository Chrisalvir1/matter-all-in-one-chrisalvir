import React from "react";
import paypalQr from "../assets/paypal-donate-qr.png";

const repository =
  "https://github.com/Chrisalvir1/matter-all-in-one-chrisalvir";
const donationUrl =
  "https://www.paypal.com/donate/?hosted_button_id=AUYWXZAGZ9GY8";

export function DevelopmentSupport() {
  return (
    <details style={{ marginTop: 20 }}>
      <summary>Apoya el desarrollo de MAIOC</summary>
      <p>
        MAIOC (Matter All In One Chrisalvir) es gratuito y de código abierto. Tu
        contribución voluntaria ayuda a mantener el proyecto, desarrollar nuevas
        funcionalidades y mejorar su estabilidad.
      </p>
      <p>
        <a href={donationUrl} target="_blank" rel="noreferrer">
          Donar mediante PayPal
        </a>
      </p>
      <img
        src={paypalQr}
        alt="Código QR para donar a MAIOC mediante PayPal"
        width={180}
        height={180}
      />
      <p>
        <a href={repository} target="_blank" rel="noreferrer">
          GitHub
        </a>
        {" · "}
        <a
          href={repository + "/blob/main/LICENSE"}
          target="_blank"
          rel="noreferrer"
        >
          Licencia Apache 2.0
        </a>
      </p>
      <p>
        Todas las funcionalidades son gratuitas. Gracias a quienes colaboran con
        MAIOC.
      </p>
    </details>
  );
}
