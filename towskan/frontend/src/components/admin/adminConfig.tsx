import React from "react";
import { OrderStatus } from "@/services/orders";
import {
  Clock,
  Utensils,
  Bike,
  CheckCircle2,
  XCircle,
  Smartphone,
  CreditCard,
  Banknote,
  ShoppingBag,
} from "lucide-react";

export function formatCOP(n: number): string {
  return "$" + Math.round(n).toLocaleString("es-CO") + " COP";
}

export function formatAdminDate(iso?: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const statusFlow: OrderStatus[] = [
  "pendiente",
  "preparando",
  "en camino",
  "entregado",
  "cancelado",
];

export const statusConfig: Record<
  OrderStatus,
  { label: string; color: string; bg: string; border: string; dot: string; icon: React.ReactNode }
> = {
  pendiente: {
    label: "Pendiente",
    color: "text-amber-700",
    bg: "bg-amber-50",
    border: "border-amber-200",
    dot: "bg-amber-500",
    icon: <Clock className="w-3.5 h-3.5" />,
  },
  preparando: {
    label: "Preparando",
    color: "text-blue-700",
    bg: "bg-blue-50",
    border: "border-blue-200",
    dot: "bg-blue-500",
    icon: <Utensils className="w-3.5 h-3.5" />,
  },
  "en camino": {
    label: "En Camino",
    color: "text-purple-700",
    bg: "bg-purple-50",
    border: "border-purple-200",
    dot: "bg-purple-500",
    icon: <Bike className="w-3.5 h-3.5" />,
  },
  entregado: {
    label: "Entregado",
    color: "text-emerald-700",
    bg: "bg-emerald-50",
    border: "border-emerald-200",
    dot: "bg-emerald-500",
    icon: <CheckCircle2 className="w-3.5 h-3.5" />,
  },
  cancelado: {
    label: "Cancelado",
    color: "text-red-700",
    bg: "bg-red-50",
    border: "border-red-200",
    dot: "bg-red-500",
    icon: <XCircle className="w-3.5 h-3.5" />,
  },
};

export function StatusBadge({ estado }: { estado: OrderStatus }) {
  const cfg = statusConfig[estado] || statusConfig.pendiente;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${cfg.bg} ${cfg.color} ${cfg.border}`}
    >
      {cfg.icon}
      {cfg.label}
    </span>
  );
}

export function PaymentIcon({ metodo }: { metodo: string }) {
  const m = metodo?.toLowerCase();
  if (m === "nequi" || m === "daviplata") return <Smartphone className="w-3.5 h-3.5 text-purple-500" />;
  if (m === "tarjeta") return <CreditCard className="w-3.5 h-3.5 text-blue-500" />;
  return <Banknote className="w-3.5 h-3.5 text-emerald-600" />;
}

export function DeliveryIcon({ tipo }: { tipo: string }) {
  if (tipo === "domicilio") return <Bike className="w-3.5 h-3.5 text-towskan-orange-500" />;
  if (tipo === "en mesa") return <Utensils className="w-3.5 h-3.5 text-blue-500" />;
  return <ShoppingBag className="w-3.5 h-3.5 text-gray-500" />;
}
