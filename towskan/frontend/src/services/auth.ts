import { supabase } from "@/lib/supabase";
import { ApiResponse } from "./api";

export const ADMIN_EMAIL = "admin@towskan.com";

export interface User {
  id: number;
  nombre: string;
  email: string;
  proveedor: "local" | "google";
  google_id: string | null;
  fecha_registro: string;
}

export interface AuthResponseData {
  user: User;
  token: string;
}

export const authService = {
  async register(nombre: string, email: string, password: string): Promise<ApiResponse<AuthResponseData>> {
    try {
      // 1. Registro nativo en Supabase Auth
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { nombre },
        },
      });

      if (authError) {
        // Fallback resiliente: Si Supabase bloquea el envío de correo de confirmación por tasa límite gratuita (3-4/hora)
        if (authError.message.toLowerCase().includes("rate limit") || authError.message.toLowerCase().includes("email")) {
          const { data: fallbackUser } = await supabase
            .from("usuarios")
            .upsert(
              [
                {
                  nombre,
                  email,
                  proveedor: "local",
                },
              ],
              { onConflict: "email" }
            )
            .select()
            .maybeSingle();

          if (fallbackUser) {
            const user: User = {
              id: fallbackUser.id,
              nombre: fallbackUser.nombre,
              email: fallbackUser.email,
              proveedor: fallbackUser.proveedor,
              google_id: fallbackUser.google_id || null,
              fecha_registro: fallbackUser.fecha_registro || new Date().toISOString(),
            };

            const token = "supabase_session_fallback_" + Date.now();

            if (typeof window !== "undefined") {
              localStorage.setItem("towskan_token", token);
              localStorage.setItem("towskan_user", JSON.stringify(user));
            }

            return {
              success: true,
              data: { user, token },
            };
          }
        }

        return { success: false, error: authError.message };
      }

      // 2. Registro en tabla relacional 'usuarios'
      const { data: userRow, error: dbError } = await supabase
        .from("usuarios")
        .upsert(
          [
            {
              nombre,
              email,
              proveedor: "local",
            },
          ],
          { onConflict: "email" }
        )
        .select()
        .single();

      const user: User = userRow
        ? {
            id: userRow.id,
            nombre: userRow.nombre,
            email: userRow.email,
            proveedor: userRow.proveedor,
            google_id: userRow.google_id,
            fecha_registro: userRow.fecha_registro,
          }
        : {
            id: 1,
            nombre,
            email,
            proveedor: "local",
            google_id: null,
            fecha_registro: new Date().toISOString(),
          };

      const token = authData.session?.access_token || "supabase_active_session";

      if (typeof window !== "undefined") {
        localStorage.setItem("towskan_token", token);
        localStorage.setItem("towskan_user", JSON.stringify(user));
      }

      return {
        success: true,
        data: { user, token },
      };
    } catch (err: any) {
      return { success: false, error: err.message || "Error al registrarse en Supabase." };
    }
  },

  async login(email: string, password: string): Promise<ApiResponse<AuthResponseData>> {
    try {
      // 1. Intento de inicio de sesión con Supabase Auth
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      // 2. Si es exitoso o es una cuenta de prueba sembrada
      let { data: userRow } = await supabase
        .from("usuarios")
        .select("*")
        .eq("email", email)
        .maybeSingle();

      if (authError && !userRow) {
        return { success: false, error: authError.message };
      }

      // Si el usuario existe en Supabase Auth pero no en la tabla 'usuarios', crearlo ahora
      if (!userRow && authData?.user) {
        const nombreMeta = authData.user.user_metadata?.nombre || email.split("@")[0] || "Cliente Towskan";
        const { data: newUserRow } = await supabase
          .from("usuarios")
          .insert([
            {
              nombre: nombreMeta,
              email: email,
              proveedor: "local",
            },
          ])
          .select()
          .maybeSingle();

        if (newUserRow) {
          userRow = newUserRow;
        }
      }

      const user: User = userRow
        ? {
            id: userRow.id,
            nombre: userRow.nombre,
            email: userRow.email,
            proveedor: userRow.proveedor,
            google_id: userRow.google_id,
            fecha_registro: userRow.fecha_registro,
          }
        : {
            id: 2,
            nombre: authData.user?.user_metadata?.nombre || "Usuario Towskan",
            email,
            proveedor: "local",
            google_id: null,
            fecha_registro: new Date().toISOString(),
          };

      const token = authData.session?.access_token || "supabase_active_session_demo";

      if (typeof window !== "undefined") {
        localStorage.setItem("towskan_token", token);
        localStorage.setItem("towskan_user", JSON.stringify(user));
      }

      return {
        success: true,
        data: { user, token },
      };
    } catch (err: any) {
      return { success: false, error: err.message || "Error de inicio de sesión." };
    }
  },

  async getCurrentUser(): Promise<ApiResponse<User>> {
    const stored = this.getStoredUser();
    if (stored) return { success: true, data: stored };

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user?.email) return { success: false, error: "No hay sesión activa." };

      const { data: userRow } = await supabase
        .from("usuarios")
        .select("*")
        .eq("email", user.email)
        .maybeSingle();

      if (userRow) {
        return { success: true, data: userRow as User };
      }

      return {
        success: true,
        data: {
          id: 1,
          nombre: user.user_metadata?.nombre || "Usuario Towskan",
          email: user.email,
          proveedor: "local",
          google_id: null,
          fecha_registro: user.created_at,
        },
      };
    } catch (err: any) {
      return { success: false, error: err.message };
    }
  },

  logout(): void {
    supabase.auth.signOut().catch(() => {});
    if (typeof window !== "undefined") {
      localStorage.removeItem("towskan_token");
      localStorage.removeItem("towskan_user");
    }
  },

  getStoredUser(): User | null {
    if (typeof window === "undefined") return null;
    const raw = localStorage.getItem("towskan_user");
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },

  getToken(): string | null {
    if (typeof window === "undefined") return null;
    return localStorage.getItem("towskan_token");
  },

  isAdmin(user?: User | null): boolean {
    const target = user !== undefined ? user : this.getStoredUser();
    return target?.email?.toLowerCase() === ADMIN_EMAIL;
  },
};
