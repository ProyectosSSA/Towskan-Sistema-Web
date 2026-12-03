"use client";

import { useEffect, useState, useCallback } from "react";
import { authService } from "@/services/auth";
import { adminService, AdminStats, ProductRankingItem } from "@/services/admin";
import { Order, OrderStatus, DeliveryType } from "@/services/orders";
import { supabase } from "@/lib/supabase";
import { resolveProductImage, getProductEmoji } from "@/lib/productAssets";
import {
  formatCOP,
  formatAdminDate,
  statusFlow,
  statusConfig,
  StatusBadge,
  PaymentIcon,
  DeliveryIcon,
} from "@/components/admin/adminConfig";
import { AdminOrderModal } from "@/components/admin/AdminOrderModal";
import { AdminCatalogTab } from "@/components/admin/AdminCatalogTab";
import {
  BarChart2,
  TrendingUp,
  ShoppingBag,
  DollarSign,
  Package,
  Truck,
  CheckCircle2,
  Clock,
  Bike,
  Utensils,
  RefreshCw,
  Shield,
  CreditCard,
  Star,
  Search,
  Eye,
  Flame,
  UtensilsCrossed,
  LayoutDashboard,
  ClipboardList,
  ArrowRight,
  AlertCircle,
} from "lucide-react";

type AdminSection = "overview" | "orders" | "catalog";
type StatusFilter = "todos" | OrderStatus;
type DeliveryFilter = "todos" | DeliveryType;

function KPICard({
  icon,
  label,
  value,
  sub,
  accent = "orange",
  highlight = false,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  sub?: string;
  accent?: "orange" | "green" | "blue" | "purple";
  highlight?: boolean;
}) {
  const palette = {
    orange: "bg-towskan-orange-50 text-towskan-orange-600",
    green: "bg-emerald-50 text-emerald-600",
    blue: "bg-blue-50 text-blue-600",
    purple: "bg-purple-50 text-purple-600",
  };

  return (
    <div
      className={`bg-white rounded-2xl p-5 shadow-sm border transition hover:shadow-md flex items-start justify-between gap-3 ${
        highlight ? "border-towskan-orange-300 ring-1 ring-towskan-orange-100" : "border-gray-100"
      }`}
    >
      <div className="min-w-0">
        <p className="text-xs font-bold text-gray-500 truncate">{label}</p>
        <p className="text-xl sm:text-2xl font-black text-gray-900 mt-1 leading-tight tracking-tight">
          {value}
        </p>
        {sub && <p className="text-[11px] text-gray-400 mt-1 truncate">{sub}</p>}
      </div>
      <span
        className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ${palette[accent]}`}
      >
        {icon}
      </span>
    </div>
  );
}

export default function AdminPage() {
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [section, setSection] = useState<AdminSection>("overview");

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [ranking, setRanking] = useState<ProductRankingItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [lastUpdated, setLastUpdated] = useState<string>("");

  // Filtros de pedidos
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("todos");
  const [deliveryFilter, setDeliveryFilter] = useState<DeliveryFilter>("todos");
  const [orderSearch, setOrderSearch] = useState("");
  const [updatingId, setUpdatingId] = useState<number | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // Feedback
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: "success" | "error"; msg: string } | null>(null);

  const notify = useCallback((type: "success" | "error", msg: string) => {
    setToast({ type, msg });
    setTimeout(() => {
      setToast((prev) => (prev?.msg === msg ? null : prev));
    }, 3500);
  }, []);

  // Guardia de autenticación administrador
  useEffect(() => {
    if (!authService.isAdmin()) {
      window.location.href = "/login";
      return;
    }
    setAuthorized(true);
  }, []);

  const loadData = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    setError(null);

    try {
      const [statsRes, rankingRes, ordersRes] = await Promise.all([
        adminService.getAdminStats(),
        adminService.getProductRanking(),
        adminService.getAllOrders(),
      ]);

      if (statsRes.success && statsRes.data) setStats(statsRes.data);
      else if (!silent) setError(statsRes.error || "Error cargando estadísticas");

      if (rankingRes.success && rankingRes.data) setRanking(rankingRes.data);
      if (ordersRes.success && ordersRes.data) {
        setOrders(ordersRes.data);
        setSelectedOrder((prev) =>
          prev ? ordersRes.data!.find((o) => o.id === prev.id) || null : null
        );
      }

      setLastUpdated(
        new Date().toLocaleTimeString("es-CO", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    } catch (e: any) {
      if (!silent) setError(e.message || "Error al cargar datos del panel.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!authorized) return;
    loadData();

    // Sincronización en tiempo real ante nuevos pedidos o cambios de estado
    const channel = supabase
      .channel("admin-pedidos-realtime")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "pedidos" },
        () => {
          loadData(true);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [authorized, loadData]);

  const handleStatusChange = async (orderId: number, newEstado: OrderStatus) => {
    setUpdatingId(orderId);
    const res = await adminService.updateOrderStatus(orderId, newEstado);
    if (res.success) {
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, estado: newEstado } : o))
      );
      setSelectedOrder((prev) =>
        prev && prev.id === orderId ? { ...prev, estado: newEstado } : prev
      );
      notify("success", `Pedido #${orderId} actualizado a "${statusConfig[newEstado].label}".`);
      loadData(true);
    } else {
      notify("error", res.error || "No se pudo actualizar el estado del pedido.");
    }
    setUpdatingId(null);
  };

  if (!authorized) return null;

  const activeOrdersCount =
    (stats?.pendingOrders || 0) +
    (stats?.preparingOrders || 0) +
    (stats?.onRouteOrders || 0);

  const deliverySuccessRate =
    stats && stats.totalOrders > 0
      ? Math.round((stats.deliveredOrders / stats.totalOrders) * 100)
      : 0;

  const filteredOrders = orders.filter((o) => {
    const matchesStatus = statusFilter === "todos" || o.estado === statusFilter;
    const matchesDelivery =
      deliveryFilter === "todos" || o.tipo_entrega === deliveryFilter;
    const q = orderSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      String(o.id).includes(q) ||
      (o.usuario_nombre || "").toLowerCase().includes(q) ||
      (o.usuario_email || "").toLowerCase().includes(q) ||
      (o.numero_mesa || "").toLowerCase().includes(q);
    return matchesStatus && matchesDelivery && matchesSearch;
  });

  const maxPaymentRevenue = Math.max(
    ...(stats?.revenueByPaymentMethod || []).map((r) => r.total),
    1
  );
  const maxDayRevenue = Math.max(
    ...(stats?.revenueByDay || []).map((d) => d.total),
    1
  );
  const maxProductRevenue = Math.max(...ranking.map((r) => r.ingresos), 1);

  return (
    <div className="min-h-screen bg-[#F7F6F3]">
      {/* Notificación flotante */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-2xl shadow-xl border text-xs font-bold flex items-center gap-2 transition ${
            toast.type === "success"
              ? "bg-gray-900 text-white border-gray-800"
              : "bg-red-600 text-white border-red-500"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-white shrink-0" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Header Ejecutivo Oscuro */}
      <div className="bg-gradient-to-r from-[#141414] via-[#1f1a17] to-[#141414] text-white border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-4 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-towskan-orange-500 to-orange-600 flex items-center justify-center shadow-lg shadow-orange-950/50 shrink-0">
                <Shield className="w-6 h-6 text-white" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-black tracking-tight">
                    Centro de Control · Towskan
                  </h1>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold uppercase tracking-wider">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    En vivo
                  </span>
                </div>
                <p className="text-xs text-gray-400 mt-0.5">
                  Gestión operativa, analítica de ventas y catálogo · Valledupar
                  {lastUpdated ? ` · Actualizado ${lastUpdated}` : ""}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {activeOrdersCount > 0 && (
                <button
                  onClick={() => {
                    setSection("orders");
                    setStatusFilter("pendiente");
                  }}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-towskan-orange-500/20 hover:bg-towskan-orange-500/30 border border-towskan-orange-500/40 text-orange-200 text-xs font-bold transition"
                >
                  <Flame className="w-4 h-4 text-towskan-orange-400" />
                  <span>{activeOrdersCount} órdenes activas</span>
                </button>
              )}
              <button
                onClick={() => loadData(true)}
                disabled={loading || refreshing}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold transition disabled:opacity-50"
              >
                <RefreshCw
                  className={`w-4 h-4 ${loading || refreshing ? "animate-spin" : ""}`}
                />
                Actualizar
              </button>
            </div>
          </div>

          {/* Pestañas de navegación internas del Administrador */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {[
              {
                id: "overview" as AdminSection,
                label: "Resumen y Analítica",
                icon: <LayoutDashboard className="w-4 h-4" />,
              },
              {
                id: "orders" as AdminSection,
                label: "Gestión de Pedidos",
                icon: <ClipboardList className="w-4 h-4" />,
                badge: activeOrdersCount > 0 ? activeOrdersCount : undefined,
              },
              {
                id: "catalog" as AdminSection,
                label: "Menú y Catálogo",
                icon: <UtensilsCrossed className="w-4 h-4" />,
              },
            ].map((t) => {
              const active = section === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => setSection(t.id)}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition ${
                    active
                      ? "bg-towskan-orange-500 text-white shadow-md shadow-orange-950/30"
                      : "text-gray-300 hover:text-white hover:bg-white/10"
                  }`}
                >
                  {t.icon}
                  <span>{t.label}</span>
                  {t.badge !== undefined && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-black ${
                        active
                          ? "bg-white/25 text-white"
                          : "bg-towskan-orange-500 text-white"
                      }`}
                    >
                      {t.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Cuerpo principal */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8">
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-sm text-red-700 font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Loading skeleton */}
        {loading && section !== "catalog" && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="bg-white rounded-2xl p-5 border border-gray-100 animate-pulse h-28"
                />
              ))}
            </div>
            <div className="bg-white rounded-2xl border border-gray-100 animate-pulse h-64" />
          </div>
        )}

        {/* ═══════════════════ SECCIÓN 1: RESUMEN Y ANALÍTICA ═══════════════════ */}
        {!loading && section === "overview" && stats && (
          <>
            {/* 4 KPIs Principales */}
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <KPICard
                icon={<DollarSign className="w-5 h-5" />}
                label="Ingresos Totales"
                value={formatCOP(stats.totalRevenue)}
                sub="Pedidos no cancelados"
                accent="orange"
              />
              <KPICard
                icon={<Clock className="w-5 h-5" />}
                label="Órdenes Activas"
                value={String(activeOrdersCount)}
                sub={`${stats.pendingOrders} pendientes · ${stats.preparingOrders} en cocina`}
                accent="purple"
                highlight={activeOrdersCount > 0}
              />
              <KPICard
                icon={<TrendingUp className="w-5 h-5" />}
                label="Ticket Promedio"
                value={formatCOP(stats.avgTicket)}
                sub={`${stats.totalOrders} pedidos históricos`}
                accent="blue"
              />
              <KPICard
                icon={<CheckCircle2 className="w-5 h-5" />}
                label="Pedidos Entregados"
                value={`${stats.deliveredOrders}`}
                sub={`${deliverySuccessRate}% tasa de cumplimiento · ${stats.cancelledOrders} cancelados`}
                accent="green"
              />
            </section>

            {/* Pipeline operativo por estado */}
            <section className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm border border-gray-100">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="text-sm sm:text-base font-black text-gray-900 flex items-center gap-2">
                    <Package className="w-4 h-4 text-towskan-orange-500" />
                    Flujo de Pedidos por Estado
                  </h2>
                  <p className="text-xs text-gray-400">
                    Haz clic en cualquier estado para gestionarlos en detalle
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {(
                  [
                    { estado: "pendiente" as OrderStatus, count: stats.pendingOrders },
                    { estado: "preparando" as OrderStatus, count: stats.preparingOrders },
                    { estado: "en camino" as OrderStatus, count: stats.onRouteOrders },
                    { estado: "entregado" as OrderStatus, count: stats.deliveredOrders },
                    { estado: "cancelado" as OrderStatus, count: stats.cancelledOrders },
                  ]
                ).map(({ estado, count }) => {
                  const cfg = statusConfig[estado];
                  const pct =
                    stats.totalOrders > 0
                      ? Math.round((count / stats.totalOrders) * 100)
                      : 0;
                  return (
                    <button
                      key={estado}
                      onClick={() => {
                        setStatusFilter(estado);
                        setSection("orders");
                      }}
                      className="rounded-2xl p-4 border border-gray-100 bg-gray-50/50 hover:bg-white hover:shadow-md hover:border-towskan-orange-200 text-left transition group"
                    >
                      <div className="flex items-center justify-between gap-2 mb-2.5">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${cfg.bg} ${cfg.color}`}
                        >
                          {cfg.icon}
                          {cfg.label}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-towskan-orange-500 transition" />
                      </div>
                      <p className="text-2xl font-black text-gray-900">{count}</p>
                      <p className="text-[11px] text-gray-400 mt-0.5">{pct}% del total</p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Gráfica diaria + Métodos de pago + Modalidad */}
            <section className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Ingresos por día */}
              <div className="lg:col-span-1 bg-white rounded-2xl p-5 sm:p-6 shadow-sm border border-gray-100 flex flex-col justify-between">
                <div>
                  <h3 className="text-sm sm:text-base font-black text-gray-900 flex items-center gap-2">
                    <BarChart2 className="w-4 h-4 text-towskan-orange-500" />
                    Ingresos por Día
                  </h3>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Últimos {stats.revenueByDay.length} días con actividad
                  </p>
                </div>

                {stats.revenueByDay.length === 0 ? (
                  <p className="text-xs text-gray-400 text-center py-10">
                    Sin ventas registradas aún
                  </p>
                ) : (
                  <div className="mt-6 flex items-end gap-2 h-40 pt-4 border-b border-gray-100">
                    {stats.revenueByDay.slice(-10).map((d) => {
                      const heightPct = Math.max(
                        10,
                        Math.round((d.total / maxDayRevenue) * 100)
                      );
                      return (
                        <div
                          key={d.fecha}
                          className="flex-1 flex flex-col items-center justify-end h-full group relative"
                        >
                          <div className="opacity-0 group-hover:opacity-100 transition pointer-events-none absolute -top-9 bg-gray-900 text-white text-[10px] font-bold px-2 py-1 rounded-lg whitespace-nowrap shadow-lg z-10">
                            {d.fecha}: {formatCOP(d.total)} ({d.count})
                          </div>
                          <div
                            className="w-full max-w-[28px] rounded-t-lg bg-gradient-to-t from-towskan-orange-500 to-orange-400 group-hover:from-towskan-orange-600 group-hover:to-orange-500 transition-all"
                            style={{ height: `${heightPct}%` }}
                          />
                          <span className="text-[9px] text-gray-400 mt-1.5 truncate max-w-full">
                            {d.fecha.split("/").slice(0, 2).join("/")}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Ingresos por método de pago */}
              <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm border border-gray-100">
                <h3 className="text-sm sm:text-base font-black text-gray-900 mb-5 flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-towskan-orange-500" />
                  Ingresos por Método de Pago
                </h3>
                {stats.revenueByPaymentMethod.length === 0 ? (
                  <p className="text-xs text-gray-400 text-center py-10">
                    Sin datos de pagos aún
                  </p>
                ) : (
                  <div className="space-y-4">
                    {[...stats.revenueByPaymentMethod]
                      .sort((a, b) => b.total - a.total)
                      .map((r) => {
                        const pct = Math.min(100, (r.total / maxPaymentRevenue) * 100);
                        return (
                          <div key={r.metodo} className="space-y-1.5">
                            <div className="flex items-center justify-between text-xs">
                              <span className="inline-flex items-center gap-1.5 font-bold text-gray-800 capitalize">
                                <PaymentIcon metodo={r.metodo} />
                                {r.metodo}
                              </span>
                              <span className="font-black text-gray-900">
                                {formatCOP(r.total)}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-towskan-orange-500 rounded-full transition-all duration-500"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span className="text-[11px] text-gray-400 w-16 text-right">
                                {r.count} ped.
                              </span>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>

              {/* Modalidades de entrega */}
              <div className="bg-white rounded-2xl p-5 sm:p-6 shadow-sm border border-gray-100">
                <h3 className="text-sm sm:text-base font-black text-gray-900 mb-5 flex items-center gap-2">
                  <Truck className="w-4 h-4 text-towskan-orange-500" />
                  Modalidades de Consumo
                </h3>
                {stats.totalOrders === 0 ? (
                  <p className="text-xs text-gray-400 text-center py-10">Sin pedidos aún</p>
                ) : (
                  <div className="space-y-4">
                    {[
                      {
                        label: "Domicilio",
                        count: stats.deliveryCount,
                        icon: <Bike className="w-4 h-4 text-towskan-orange-500" />,
                        color: "#FF6B00",
                      },
                      {
                        label: "En Mesa",
                        count: stats.dineInCount,
                        icon: <Utensils className="w-4 h-4 text-blue-500" />,
                        color: "#3b82f6",
                      },
                      {
                        label: "Para Llevar",
                        count: stats.takeawayCount,
                        icon: <ShoppingBag className="w-4 h-4 text-emerald-600" />,
                        color: "#10b981",
                      },
                    ].map((m) => {
                      const pct =
                        stats.totalOrders > 0
                          ? Math.round((m.count / stats.totalOrders) * 100)
                          : 0;
                      return (
                        <div key={m.label} className="flex items-center gap-3">
                          <span className="w-9 h-9 rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-center shrink-0">
                            {m.icon}
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between mb-1">
                              <span className="text-xs font-bold text-gray-800">{m.label}</span>
                              <span className="text-xs text-gray-500 font-semibold">
                                {m.count} ({pct}%)
                              </span>
                            </div>
                            <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all duration-500"
                                style={{ width: `${pct}%`, backgroundColor: m.color }}
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            {/* Ranking de productos + Pedidos recientes */}
            <section className="grid grid-cols-1 lg:grid-cols-5 gap-5">
              {/* Top productos */}
              <div className="lg:col-span-3 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                  <h2 className="text-sm sm:text-base font-black text-gray-900 flex items-center gap-2">
                    <Star className="w-4 h-4 text-towskan-orange-500" />
                    Top Productos Más Vendidos
                  </h2>
                  <button
                    onClick={() => setSection("catalog")}
                    className="text-xs font-bold text-towskan-orange-600 hover:underline"
                  >
                    Gestionar menú →
                  </button>
                </div>

                {ranking.length === 0 ? (
                  <p className="text-xs text-gray-400 text-center py-10">
                    Sin datos de ventas de productos aún
                  </p>
                ) : (
                  <div className="divide-y divide-gray-50">
                    {ranking.slice(0, 8).map((item, idx) => {
                      const imgSrc = resolveProductImage(
                        item.imagen ?? undefined,
                        item.nombre
                      );
                      return (
                        <div
                          key={item.producto_id}
                          className="px-5 py-3 flex items-center gap-3 hover:bg-gray-50/70 transition"
                        >
                          <span
                            className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                              idx === 0
                                ? "bg-yellow-100 text-yellow-700"
                                : idx === 1
                                ? "bg-gray-200 text-gray-700"
                                : idx === 2
                                ? "bg-orange-100 text-orange-700"
                                : "bg-gray-100 text-gray-500"
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <div className="w-10 h-10 rounded-xl overflow-hidden bg-towskan-cream-50 border border-gray-100 shrink-0 flex items-center justify-center text-lg">
                            {imgSrc ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={imgSrc}
                                alt={item.nombre}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              getProductEmoji(item.nombre)
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-bold text-gray-900 truncate">
                              {item.nombre}
                            </p>
                            <div className="flex items-center gap-2 mt-1">
                              <div className="w-24 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-towskan-orange-500 rounded-full"
                                  style={{
                                    width: `${(item.ingresos / maxProductRevenue) * 100}%`,
                                  }}
                                />
                              </div>
                              <span className="text-[10px] text-gray-400 truncate">
                                {item.categoria}
                              </span>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-xs font-black text-gray-900">
                              {item.unidades} und.
                            </p>
                            <p className="text-[11px] font-bold text-emerald-600">
                              {formatCOP(item.ingresos)}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Últimos pedidos */}
              <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                  <h2 className="text-sm sm:text-base font-black text-gray-900 flex items-center gap-2">
                    <ClipboardList className="w-4 h-4 text-towskan-orange-500" />
                    Últimos Pedidos
                  </h2>
                  <button
                    onClick={() => setSection("orders")}
                    className="text-xs font-bold text-towskan-orange-600 hover:underline"
                  >
                    Ver todos →
                  </button>
                </div>

                {orders.length === 0 ? (
                  <p className="text-xs text-gray-400 text-center py-10">
                    Aún no hay pedidos registrados
                  </p>
                ) : (
                  <div className="divide-y divide-gray-50">
                    {orders.slice(0, 6).map((order) => (
                      <button
                        key={order.id}
                        onClick={() => setSelectedOrder(order)}
                        className="w-full text-left px-5 py-3.5 hover:bg-gray-50 transition flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black text-towskan-orange-600">
                              #{order.id}
                            </span>
                            <span className="text-xs font-bold text-gray-900 truncate">
                              {order.usuario_nombre || "Cliente"}
                            </span>
                          </div>
                          <p className="text-[11px] text-gray-400 mt-0.5 truncate capitalize">
                            {order.tipo_entrega} · {formatCOP(order.total)}
                          </p>
                        </div>
                        <StatusBadge estado={order.estado} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </>
        )}

        {/* ═══════════════════ SECCIÓN 2: GESTIÓN DE PEDIDOS ═══════════════════ */}
        {!loading && section === "orders" && (
          <section className="space-y-5">
            {/* Buscador + Filtros */}
            <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-100 shadow-sm space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Buscar por #orden, cliente, correo o mesa..."
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-towskan-orange-500"
                  />
                </div>

                {/* Filtro por modalidad */}
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: "todos", label: "Todas" },
                      { id: "domicilio", label: "Domicilio" },
                      { id: "en mesa", label: "En Mesa" },
                      { id: "para llevar", label: "Para Llevar" },
                    ] as { id: DeliveryFilter; label: string }[]
                  ).map((d) => (
                    <button
                      key={d.id}
                      onClick={() => setDeliveryFilter(d.id)}
                      className={`px-3 py-2 rounded-xl text-xs font-bold transition ${
                        deliveryFilter === d.id
                          ? "bg-gray-900 text-white"
                          : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Filtro por estado con conteos */}
              <div className="flex flex-wrap gap-1.5">
                {(["todos", ...statusFlow] as StatusFilter[]).map((st) => {
                  const count =
                    st === "todos"
                      ? orders.length
                      : orders.filter((o) => o.estado === st).length;
                  return (
                    <button
                      key={st}
                      onClick={() => setStatusFilter(st)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                        statusFilter === st
                          ? "bg-towskan-orange-500 text-white shadow-sm shadow-orange-500/20"
                          : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                      }`}
                    >
                      {st === "todos" ? "Todos" : statusConfig[st].label} ({count})
                    </button>
                  );
                })}
              </div>
            </div>

            {filteredOrders.length === 0 ? (
              <div className="bg-white rounded-2xl p-12 text-center border border-gray-100 shadow-sm">
                <ShoppingBag className="w-10 h-10 text-gray-200 mx-auto mb-3" />
                <p className="text-sm font-bold text-gray-500">
                  No hay pedidos que coincidan con los filtros
                </p>
              </div>
            ) : (
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                {/* Desktop table */}
                <div className="hidden lg:block overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50 border-b border-gray-100">
                      <tr>
                        <th className="text-left text-xs font-black text-gray-500 px-5 py-3.5">
                          Orden
                        </th>
                        <th className="text-left text-xs font-black text-gray-500 px-4 py-3.5">
                          Cliente
                        </th>
                        <th className="text-left text-xs font-black text-gray-500 px-4 py-3.5">
                          Items
                        </th>
                        <th className="text-left text-xs font-black text-gray-500 px-4 py-3.5">
                          Modalidad / Pago
                        </th>
                        <th className="text-left text-xs font-black text-gray-500 px-4 py-3.5">
                          Estado
                        </th>
                        <th className="text-right text-xs font-black text-gray-500 px-4 py-3.5">
                          Total
                        </th>
                        <th className="text-left text-xs font-black text-gray-500 px-4 py-3.5">
                          Fecha
                        </th>
                        <th className="text-right text-xs font-black text-gray-500 px-5 py-3.5">
                          Acciones
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {filteredOrders.map((order) => {
                        const pago = order.pagos?.[0];
                        const firstItem = order.detalles?.[0];
                        const extraItems = (order.detalles?.length || 0) - 1;
                        return (
                          <tr key={order.id} className="hover:bg-gray-50/70 transition">
                            <td className="px-5 py-3.5">
                              <button
                                onClick={() => setSelectedOrder(order)}
                                className="text-xs font-black text-towskan-orange-600 hover:underline"
                              >
                                #{order.id}
                              </button>
                            </td>
                            <td className="px-4 py-3.5">
                              <p className="text-xs font-bold text-gray-900 max-w-[140px] truncate">
                                {order.usuario_nombre || "Cliente"}
                              </p>
                              <p className="text-[10px] text-gray-400 truncate max-w-[140px]">
                                {order.usuario_email || "—"}
                              </p>
                            </td>
                            <td className="px-4 py-3.5">
                              {firstItem ? (
                                <p className="text-xs text-gray-700 max-w-[180px] truncate">
                                  <span className="font-bold">{firstItem.cantidad}×</span>{" "}
                                  {firstItem.producto_nombre}
                                  {extraItems > 0 && (
                                    <span className="text-gray-400"> +{extraItems} más</span>
                                  )}
                                </p>
                              ) : (
                                <span className="text-xs text-gray-300">—</span>
                              )}
                            </td>
                            <td className="px-4 py-3.5">
                              <div className="space-y-0.5">
                                <span className="inline-flex items-center gap-1 text-xs text-gray-700 capitalize">
                                  <DeliveryIcon tipo={order.tipo_entrega} />
                                  {order.tipo_entrega}
                                  {order.numero_mesa && (
                                    <span className="text-gray-400">· M{order.numero_mesa}</span>
                                  )}
                                </span>
                                {pago && (
                                  <p className="inline-flex items-center gap-1 text-[11px] text-gray-400 capitalize block">
                                    <PaymentIcon metodo={pago.metodo} />
                                    {pago.metodo}
                                  </p>
                                )}
                              </div>
                            </td>
                            <td className="px-4 py-3.5">
                              <StatusBadge estado={order.estado} />
                            </td>
                            <td className="px-4 py-3.5 text-right">
                              <span className="text-xs font-black text-gray-900">
                                {formatCOP(order.total)}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-[11px] text-gray-400 whitespace-nowrap">
                              {formatAdminDate(order.fecha_pedido)}
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex items-center justify-end gap-2">
                                <select
                                  aria-label={`Cambiar estado del pedido ${order.id}`}
                                  value={order.estado}
                                  disabled={updatingId === order.id}
                                  onChange={(e) =>
                                    handleStatusChange(order.id, e.target.value as OrderStatus)
                                  }
                                  className="px-2.5 py-1.5 rounded-xl border border-gray-200 bg-white text-xs font-bold text-gray-700 focus:outline-none focus:ring-2 focus:ring-towskan-orange-500 disabled:opacity-50"
                                >
                                  {statusFlow.map((s) => (
                                    <option key={s} value={s}>
                                      {statusConfig[s].label}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  onClick={() => setSelectedOrder(order)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  Ver
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Mobile / tablet cards */}
                <div className="lg:hidden divide-y divide-gray-100">
                  {filteredOrders.map((order) => {
                    const pago = order.pagos?.[0];
                    return (
                      <div key={order.id} className="p-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            onClick={() => setSelectedOrder(order)}
                            className="text-sm font-black text-towskan-orange-600 hover:underline"
                          >
                            Pedido #{order.id}
                          </button>
                          <div className="flex items-center gap-2">
                            <StatusBadge estado={order.estado} />
                            <span className="text-sm font-black text-gray-900">
                              {formatCOP(order.total)}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-start justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <p className="font-bold text-gray-800 truncate">
                              {order.usuario_nombre || "Cliente"}
                            </p>
                            <p className="text-[11px] text-gray-400 truncate">
                              {order.usuario_email || "—"}
                            </p>
                          </div>
                          <span className="text-[10px] text-gray-400 shrink-0">
                            {formatAdminDate(order.fecha_pedido)}
                          </span>
                        </div>

                        <div className="flex items-center gap-3 text-[11px] text-gray-500">
                          <span className="inline-flex items-center gap-1 capitalize">
                            <DeliveryIcon tipo={order.tipo_entrega} />
                            {order.tipo_entrega}
                            {order.numero_mesa && ` · M${order.numero_mesa}`}
                          </span>
                          {pago && (
                            <span className="inline-flex items-center gap-1 capitalize">
                              <PaymentIcon metodo={pago.metodo} />
                              {pago.metodo}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <select
                            aria-label={`Cambiar estado del pedido ${order.id}`}
                            value={order.estado}
                            disabled={updatingId === order.id}
                            onChange={(e) =>
                              handleStatusChange(order.id, e.target.value as OrderStatus)
                            }
                            className="flex-1 px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs font-bold text-gray-700"
                          >
                            {statusFlow.map((s) => (
                              <option key={s} value={s}>
                                Estado: {statusConfig[s].label}
                              </option>
                            ))}
                          </select>
                          <button
                            onClick={() => setSelectedOrder(order)}
                            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Detalle
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        {/* ═══════════════════ SECCIÓN 3: MENÚ Y CATÁLOGO ═══════════════════ */}
        {section === "catalog" && <AdminCatalogTab onNotify={notify} />}
      </div>

      {/* Modal detalle de pedido */}
      <AdminOrderModal
        order={selectedOrder}
        updating={updatingId !== null && updatingId === selectedOrder?.id}
        onClose={() => setSelectedOrder(null)}
        onChangeStatus={handleStatusChange}
      />
    </div>
  );
}
