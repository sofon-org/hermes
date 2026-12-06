// Utilitário de classes do Tailwind: junta condicionais (clsx) e resolve conflitos (tailwind-merge).
import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs))
