// Cores do Dither fixas (mesmos valores de --chart-3 e --chart-1). Com `var(--x)` o Dither lê a cor no mount: se o CSS ainda
// não carregou, a variável vale nada e a cor herdada vira preto ou branco. Literal não depende do CSS nem do tema.
export const DITHER_ORANGE = ["transparent", "oklch(0.70 0.18 48)", "oklch(0.85 0.13 80)"] as const
