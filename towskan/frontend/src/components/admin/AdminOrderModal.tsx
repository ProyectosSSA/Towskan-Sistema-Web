"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Order, OrderStatus } from "@/services/orders";
import { resolveProductImage, getProductEmoji } from "@/lib/productAssets";
import {
  formatCOP,
  formatAdminDate,
  statusFlow,
  statusConfig,
  StatusBadge,
  PaymentIcon,
  DeliveryIcon,
} from "./adminConfig";
import { X, User, Mail, Calendar, RefreshCw, ExternalLink, CreditCard } from "lucide-react";

interface AdminOrderModalProps {
  order: Order | null;
  updating: boolean;
  onClose: () => void;
  onChangeStatus: (orderId: number, estado: OrderStatus) => Promise<void>;
}

export function AdminOrderModal({
  order,
  updating,
  onClose,
  onChangeStatus,
}: AdminOrderModalProps) {
  useEffect(() => {
    if (!order) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [order, onClose]);

  if (!order) return null;

  const pago = order.pagos?.[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Detalle del pedido ${order.id}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden max-h-[90dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera */}
        <div className="px-6 py-5 bg-gradient-to-r from-[#171717] to-[#26211e] text-white flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span className="px-3 py-1 rounded-xl bg-towskan-orange-500 text-white text-sm font-black">
              #{order.id}
            </span>
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-black truncate">
                Detalle de la Orden
              </h3>
              <p className="text-xs text-gray-300 flex items-center gap-1.5">
                <Calendar className="w-3 h-3 text-towskan-orange-400" />
                {formatAdminDate(order.fecha_pedido)}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition"
            aria-label="Cerrar detalle"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Contenido */}
        <div className="p-6 overflow-y-auto space-y-6">
          {/* Cliente, Modalidad, Pago y Estado */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-4 rounded-2xl bg-gray-50 border border-gray-100 space-y-1.5">
              <p className="text-[11px] font-black uppercase tracking-wider text-gray-400">
                Cliente
              </p>
              <p className="text-sm font-bold text-gray-900 flex items-center gap-1.5">
                <User className="w-4 h-4 text-towskan-orange-500 shrink-0" />
                <span className="truncate">{order.usuario_nombre || "Cliente"}</span>
              </p>
              <p className="text-xs text-gray-500 flex items-center gap-1.5 truncate">
                <Mail className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                <span className="truncate">{order.usuario_email || "Sin correo"}</span>
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-gray-50 border border-gray-100 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-black uppercase tracking-wider text-gray-400">
                  Estado actual
                </span>
                <StatusBadge estado={order.estado} />
              </div>
              <div className="flex items-center justify-between gap-2 text-xs text-gray-700 pt-1">
                <span className="inline-flex items-center gap-1.5 font-semibold capitalize">
                  <DeliveryIcon tipo={order.tipo_entrega} />
                  {order.tipo_entrega}
                  {order.numero_mesa ? ` · Mesa ${order.numero_mesa}` : ""}
                </span>
                {pago ? (
                  <span className="inline-flex items-center gap-1.5 font-semibold capitalize">
                    <PaymentIcon metodo={pago.metodo} />
                    {pago.metodo}
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-gray-400">
                    <CreditCard className="w-3.5 h-3.5" />
                    Sin registro
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Productos solicitados */}
          <div>
            <h4 className="text-xs font-black uppercase tracking-wider text-gray-500 mb-3">
              Productos ({order.detalles?.length || 0})
            </h4>
            <div className="divide-y divide-gray-100 border border-gray-100 rounded-2xl overflow-hidden">
              {(order.detalles || []).map((det) => {
                const imgSrc = resolveProductImage(det.producto_imagen ?? undefined, det.producto_nombre ?? undefined);
                return (
                  <div
                    key={det.id}
                    className="p-3.5 flex items-center justify-between gap-3 bg-white"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-11 h-11 rounded-xl bg-towskan-cream-50 border border-gray-100 overflow-hidden shrink-0 flex items-center justify-center text-lg">
                        {imgSrc ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={imgSrc}
                            alt={det.producto_nombre || "Producto"}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          getProductEmoji(det.producto_nombre || "")
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-gray-900 truncate">
                          {det.producto_nombre || `Producto #${det.producto_id}`}
                        </p>
                        <p className="text-[11px] text-gray-500">
                          {det.cantidad} × {formatCOP(det.precio)}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-black text-gray-900 shrink-0">
                      {formatCOP(det.subtotal)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Totales */}
          <div className="p-4 rounded-2xl bg-towskan-cream-50 border border-orange-100 space-y-1.5 text-xs">
            <div className="flex justify-between text-gray-600">
              <span>Subtotal</span>
              <span className="font-semibold">{formatCOP(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Impuestos</span>
              <span className="font-semibold">{formatCOP(order.impuestos)}</span>
            </div>
            <div className="flex justify-between text-gray-600">
              <span>Envío</span>
              <span className="font-semibold">
                {order.envio === 0 ? "Gratis" : formatCOP(order.envio)}
              </span>
            </div>
            <div className="pt-2 border-t border-orange-200/70 flex justify-between text-sm font-black text-gray-900">
              <span>Total</span>
              <span className="text-towskan-orange-600">{formatCOP(order.total)}</span>
            </div>
          </div>

          {/* Cambio de estado */}
          <div>
            <p className="text-xs font-black uppercase tracking-wider text-gray-500 mb-2.5">
              Actualizar estado del pedido
            </p>
            <div className="flex flex-wrap gap-2">
              {statusFlow.map((s) => {
                const cfg = statusConfig[s];
                const isCurrent = s === order.estado;
                return (
                  <button
                    key={s}
                    disabled={updating || isCurrent}
                    onClick={() => onChangeStatus(order.id, s)}
                    className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition ${
                      isCurrent
                        ? `${cfg.bg} ${cfg.color} ${cfg.border} ring-2 ring-offset-1 ring-gray-300 cursor-default`
                        : "bg-white border-gray-200 text-gray-700 hover:bg-gray-50"
                    } disabled:opacity-70`}
                  >
                    {updating ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      cfg.icon
                    )}
                    {cfg.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-gray-50 border-t border-gray-100 flex items-center justify-between gap-3">
          <Link
            href={`/pedidos/${order.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-towskan-orange-600 hover:underline"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Abrir vista completa / Factura
          </Link>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-bold hover:bg-gray-800 transition"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
