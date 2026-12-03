"use client";

import { useState, useEffect, useCallback } from "react";
import { productService, Product } from "@/services/products";
import { categoryService, Category } from "@/services/categories";
import { resolveProductImage, getProductEmoji } from "@/lib/productAssets";
import { formatCOP } from "./adminConfig";
import {
  Plus,
  Search,
  Pencil,
  Trash2,
  CheckCircle2,
  XCircle,
  Tag,
  UtensilsCrossed,
  X,
  RefreshCw,
} from "lucide-react";

interface ProductFormState {
  nombre: string;
  categoria_id: number;
  precio: string;
  descripcion: string;
  imagen: string;
  disponible: boolean;
}

export function AdminCatalogTab({
  onNotify,
}: {
  onNotify: (type: "success" | "error", msg: string) => void;
}) {
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState<number | "all">("all");
  const [togglingId, setTogglingId] = useState<number | null>(null);

  // Modal producto
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<ProductFormState>({
    nombre: "",
    categoria_id: 1,
    precio: "",
    descripcion: "",
    imagen: "",
    disponible: true,
  });

  // Crear categoría rápida
  const [newCategoryName, setNewCategoryName] = useState("");
  const [creatingCategory, setCreatingCategory] = useState(false);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    const [prodRes, catRes] = await Promise.all([
      productService.getAll(),
      categoryService.getAll(),
    ]);
    if (prodRes.success && prodRes.data) setProducts(prodRes.data);
    if (catRes.success && catRes.data) setCategories(catRes.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const openCreateModal = () => {
    setEditingProduct(null);
    setForm({
      nombre: "",
      categoria_id: categories[0]?.id || 1,
      precio: "",
      descripcion: "",
      imagen: "",
      disponible: true,
    });
    setModalOpen(true);
  };

  const openEditModal = (p: Product) => {
    setEditingProduct(p);
    setForm({
      nombre: p.nombre,
      categoria_id: p.categoria_id,
      precio: String(p.precio),
      descripcion: p.descripcion || "",
      imagen: p.imagen || "",
      disponible: p.disponible,
    });
    setModalOpen(true);
  };

  const handleToggleAvailability = async (p: Product) => {
    setTogglingId(p.id);
    const res = await productService.toggleAvailability(p.id, !p.disponible);
    if (res.success) {
      setProducts((prev) =>
        prev.map((item) =>
          item.id === p.id ? { ...item, disponible: !p.disponible } : item
        )
      );
      onNotify(
        "success",
        `"${p.nombre}" marcado como ${!p.disponible ? "disponible" : "agotado"}.`
      );
    } else {
      onNotify("error", res.error || "No se pudo actualizar la disponibilidad.");
    }
    setTogglingId(null);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const precioNum = Number(form.precio);
    if (!form.nombre.trim() || isNaN(precioNum) || precioNum <= 0) {
      onNotify("error", "Ingresa un nombre válido y un precio mayor a 0.");
      return;
    }

    setSaving(true);
    const payload = {
      nombre: form.nombre.trim(),
      categoria_id: Number(form.categoria_id),
      precio: precioNum,
      descripcion: form.descripcion.trim() || undefined,
      imagen: form.imagen.trim() || undefined,
      disponible: form.disponible,
    };

    const res = editingProduct
      ? await productService.update(editingProduct.id, payload)
      : await productService.create(payload);

    if (res.success) {
      onNotify(
        "success",
        editingProduct ? "Producto actualizado correctamente." : "Producto creado en el menú."
      );
      setModalOpen(false);
      await loadCatalog();
    } else {
      onNotify("error", res.error || "Error al guardar el producto.");
    }
    setSaving(false);
  };

  const handleDeleteProduct = async (p: Product) => {
    if (!window.confirm(`¿Eliminar "${p.nombre}" del catálogo?`)) return;
    const res = await productService.delete(p.id);
    if (res.success) {
      setProducts((prev) => prev.filter((item) => item.id !== p.id));
      onNotify("success", `"${p.nombre}" eliminado del menú.`);
    } else {
      onNotify(
        "error",
        res.error?.includes("foreign key") || res.error?.includes("violates")
          ? "Este producto tiene pedidos registrados. Márcalo como agotado en lugar de eliminarlo."
          : res.error || "No se pudo eliminar el producto."
      );
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    setCreatingCategory(true);
    const res = await categoryService.create({ nombre_categoria: newCategoryName.trim() });
    if (res.success) {
      setNewCategoryName("");
      onNotify("success", "Categoría creada correctamente.");
      await loadCatalog();
    } else {
      onNotify("error", res.error || "No se pudo crear la categoría.");
    }
    setCreatingCategory(false);
  };

  const filteredProducts = products.filter((p) => {
    const matchesCat = catFilter === "all" || p.categoria_id === catFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      p.nombre.toLowerCase().includes(q) ||
      (p.descripcion || "").toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  const availableCount = products.filter((p) => p.disponible).length;

  return (
    <div className="space-y-6">
      {/* Resumen rápido del catálogo */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
          <p className="text-xs text-gray-500 font-medium">Total Productos</p>
          <p className="text-2xl font-black text-gray-900 mt-1">{products.length}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
          <p className="text-xs text-gray-500 font-medium">Disponibles</p>
          <p className="text-2xl font-black text-emerald-600 mt-1">{availableCount}</p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
          <p className="text-xs text-gray-500 font-medium">Agotados / Ocultos</p>
          <p className="text-2xl font-black text-amber-600 mt-1">
            {products.length - availableCount}
          </p>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-gray-100 shadow-sm">
          <p className="text-xs text-gray-500 font-medium">Categorías</p>
          <p className="text-2xl font-black text-towskan-orange-600 mt-1">{categories.length}</p>
        </div>
      </div>

      {/* Barra de controles + Nueva categoría */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-gray-100 shadow-sm space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar producto por nombre o descripción..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-gray-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-towskan-orange-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <form onSubmit={handleAddCategory} className="flex items-center gap-1.5">
              <input
                type="text"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder="Nueva categoría..."
                className="px-3 py-2 rounded-xl border border-gray-200 text-xs focus:outline-none focus:ring-2 focus:ring-towskan-orange-500 w-36 sm:w-44"
              />
              <button
                type="submit"
                disabled={creatingCategory || !newCategoryName.trim()}
                className="px-3 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition disabled:opacity-50 inline-flex items-center gap-1"
              >
                <Tag className="w-3.5 h-3.5" />
                Agregar
              </button>
            </form>

            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-towskan-orange-500 hover:bg-towskan-orange-600 text-white text-xs font-bold shadow-sm shadow-orange-500/20 transition"
            >
              <Plus className="w-4 h-4" />
              Nuevo Producto
            </button>
          </div>
        </div>

        {/* Filtro categorías */}
        <div className="flex flex-wrap gap-1.5">
          <button
            onClick={() => setCatFilter("all")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
              catFilter === "all"
                ? "bg-gray-900 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            Todas ({products.length})
          </button>
          {categories.map((c) => {
            const count = products.filter((p) => p.categoria_id === c.id).length;
            return (
              <button
                key={c.id}
                onClick={() => setCatFilter(c.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                  catFilter === c.id
                    ? "bg-towskan-orange-500 text-white"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {c.nombre_categoria} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Lista de productos */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl bg-white border border-gray-100 animate-pulse" />
          ))}
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="bg-white rounded-2xl p-12 text-center border border-gray-100">
          <UtensilsCrossed className="w-10 h-10 text-gray-200 mx-auto mb-3" />
          <p className="text-sm font-bold text-gray-500">No se encontraron productos</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredProducts.map((p) => {
            const imgSrc = resolveProductImage(p.imagen ?? undefined, p.nombre);
            return (
              <div
                key={p.id}
                className={`bg-white rounded-2xl p-4 border shadow-sm transition flex items-start gap-4 ${
                  p.disponible ? "border-gray-100" : "border-amber-200 bg-amber-50/20"
                }`}
              >
                <div className="w-16 h-16 rounded-2xl bg-towskan-cream-50 border border-gray-100 overflow-hidden shrink-0 flex items-center justify-center text-2xl">
                  {imgSrc ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={imgSrc} alt={p.nombre} className="w-full h-full object-cover" />
                  ) : (
                    getProductEmoji(p.nombre)
                  )}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h4 className="text-sm font-black text-gray-900 truncate">{p.nombre}</h4>
                      <p className="text-[11px] font-semibold text-towskan-orange-600">
                        {p.categoria_nombre || "Sin categoría"}
                      </p>
                    </div>
                    <span className="text-sm font-black text-gray-900 shrink-0">
                      {formatCOP(p.precio)}
                    </span>
                  </div>

                  {p.descripcion && (
                    <p className="text-xs text-gray-500 line-clamp-2 mt-1">{p.descripcion}</p>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-2.5 border-t border-gray-100">
                    <button
                      onClick={() => handleToggleAvailability(p)}
                      disabled={togglingId === p.id}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold transition ${
                        p.disponible
                          ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                          : "bg-amber-100 text-amber-800 hover:bg-amber-200"
                      }`}
                    >
                      {togglingId === p.id ? (
                        <RefreshCw className="w-3 h-3 animate-spin" />
                      ) : p.disponible ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" />
                      )}
                      {p.disponible ? "Disponible" : "Agotado"}
                    </button>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => openEditModal(p)}
                        className="p-1.5 rounded-lg text-gray-500 hover:text-blue-600 hover:bg-blue-50 transition"
                        title="Editar producto"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteProduct(p)}
                        className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition"
                        title="Eliminar producto"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Crear / Editar Producto */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 bg-gray-900 text-white flex items-center justify-between">
              <h3 className="text-base font-black">
                {editingProduct ? `Editar: ${editingProduct.nombre}` : "Nuevo Producto del Menú"}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Nombre *</label>
                <input
                  type="text"
                  required
                  value={form.nombre}
                  onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                  placeholder="Ej. Towskan Trufa Burger"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-towskan-orange-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Categoría *</label>
                  <select
                    value={form.categoria_id}
                    onChange={(e) => setForm({ ...form, categoria_id: Number(e.target.value) })}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-towskan-orange-500"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nombre_categoria}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Precio (COP) *</label>
                  <input
                    type="number"
                    required
                    min={500}
                    step={100}
                    value={form.precio}
                    onChange={(e) => setForm({ ...form, precio: e.target.value })}
                    placeholder="24900"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-towskan-orange-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Descripción</label>
                <textarea
                  rows={2}
                  value={form.descripcion}
                  onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
                  placeholder="Ingredientes, peso y preparación..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-towskan-orange-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">
                  Ruta o URL de imagen
                </label>
                <input
                  type="text"
                  value={form.imagen}
                  onChange={(e) => setForm({ ...form, imagen: e.target.value })}
                  placeholder="/images/menu/towskan-clasica.jpg"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm focus:outline-none focus:ring-2 focus:ring-towskan-orange-500"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-bold text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.disponible}
                  onChange={(e) => setForm({ ...form, disponible: e.target.checked })}
                  className="rounded border-gray-300 text-towskan-orange-500 focus:ring-towskan-orange-500"
                />
                Disponible para la venta en el menú
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-gray-700 hover:bg-gray-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-towskan-orange-500 hover:bg-towskan-orange-600 text-white text-xs font-bold disabled:opacity-50"
                >
                  {saving ? "Guardando..." : editingProduct ? "Guardar Cambios" : "Crear Producto"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
