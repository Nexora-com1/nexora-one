export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      business_invitations: {
        Row: {
          accepted_at: string | null
          business_id: string
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string
          job_title: string
          revoked_at: string | null
          role: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          business_id: string
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by: string
          job_title?: string
          revoked_at?: string | null
          role: string
          token_hash: string
        }
        Update: {
          accepted_at?: string | null
          business_id?: string
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string
          job_title?: string
          revoked_at?: string | null
          role?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_invitations_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      business_memberships: {
        Row: {
          business_id: string
          invited_by: string | null
          job_title: string
          joined_at: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          invited_by?: string | null
          job_title?: string
          joined_at?: string
          role: string
          user_id: string
        }
        Update: {
          business_id?: string
          invited_by?: string | null
          job_title?: string
          joined_at?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "business_memberships_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      businesses: {
        Row: {
          business_email: string | null
          country: string
          created_at: string
          currency: string
          id: string
          logo_url: string | null
          member_label: string
          name: string
          owner_id: string
          slug: string
          timezone: string
          updated_at: string
          workspace_type: string
        }
        ComputedFields: never
        Insert: {
          business_email?: string | null
          country?: string
          created_at?: string
          currency?: string
          id?: string
          logo_url?: string | null
          member_label?: string
          name: string
          owner_id: string
          slug: string
          timezone?: string
          updated_at?: string
          workspace_type?: string
        }
        Update: {
          business_email?: string | null
          country?: string
          created_at?: string
          currency?: string
          id?: string
          logo_url?: string | null
          member_label?: string
          name?: string
          owner_id?: string
          slug?: string
          timezone?: string
          updated_at?: string
          workspace_type?: string
        }
        Relationships: []
      }
      customers: {
        Row: {
          business_id: string
          company: string | null
          created_at: string
          created_by: string
          email: string | null
          id: string
          name: string
          notes: string | null
          phone: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          company?: string | null
          created_at?: string
          created_by: string
          email?: string | null
          id?: string
          name: string
          notes?: string | null
          phone?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          company?: string | null
          created_at?: string
          created_by?: string
          email?: string | null
          id?: string
          name?: string
          notes?: string | null
          phone?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "customers_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      invoice_items: {
        Row: {
          business_id: string
          created_at: string
          description: string
          id: string
          invoice_id: string
          line_total: number | null
          quantity: number
          tax_rate: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          description: string
          id?: string
          invoice_id: string
          line_total?: never
          quantity?: number
          tax_rate?: number
          unit_price: number
        }
        Update: {
          business_id?: string
          created_at?: string
          description?: string
          id?: string
          invoice_id?: string
          line_total?: never
          quantity?: number
          tax_rate?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "invoice_items_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoice_items_invoice_same_business_fk"
            columns: ["invoice_id", "business_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      invoices: {
        Row: {
          business_id: string
          created_at: string
          created_by: string
          currency: string
          customer_id: string
          due_date: string | null
          id: string
          invoice_number: string
          issue_date: string
          notes: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          created_by: string
          currency?: string
          customer_id: string
          due_date?: string | null
          id?: string
          invoice_number: string
          issue_date?: string
          notes?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          created_by?: string
          currency?: string
          customer_id?: string
          due_date?: string | null
          id?: string
          invoice_number?: string
          issue_date?: string
          notes?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_customer_same_business_fk"
            columns: ["customer_id", "business_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      payments: {
        Row: {
          amount: number
          business_id: string
          created_at: string
          currency: string
          id: string
          invoice_id: string
          method: string
          paid_at: string
          recorded_by: string
          reference: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          business_id: string
          created_at?: string
          currency?: string
          id?: string
          invoice_id: string
          method?: string
          paid_at?: string
          recorded_by: string
          reference?: string | null
          status?: string
        }
        Update: {
          amount?: number
          business_id?: string
          created_at?: string
          currency?: string
          id?: string
          invoice_id?: string
          method?: string
          paid_at?: string
          recorded_by?: string
          reference?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_invoice_same_business_fk"
            columns: ["invoice_id", "business_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      projects: {
        Row: {
          budget: number | null
          business_id: string
          created_at: string
          created_by: string
          currency: string
          customer_id: string | null
          description: string | null
          due_date: string | null
          id: string
          name: string
          priority: string
          start_date: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          budget?: number | null
          business_id: string
          created_at?: string
          created_by: string
          currency?: string
          customer_id?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          name: string
          priority?: string
          start_date?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          budget?: number | null
          business_id?: string
          created_at?: string
          created_by?: string
          currency?: string
          customer_id?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          name?: string
          priority?: string
          start_date?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "projects_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "projects_customer_same_business_fk"
            columns: ["customer_id", "business_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      retail_inventory_movements: {
        Row: {
          business_id: string
          created_at: string
          created_by: string
          id: string
          movement_type: string
          note: string | null
          product_id: string
          quantity_delta: number
          sale_id: string | null
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          created_by: string
          id?: string
          movement_type: string
          note?: string | null
          product_id: string
          quantity_delta: number
          sale_id?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string
          created_by?: string
          id?: string
          movement_type?: string
          note?: string | null
          product_id?: string
          quantity_delta?: number
          sale_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "retail_inventory_movements_product_id_business_id_fkey"
            columns: ["product_id", "business_id"]
            isOneToOne: false
            referencedRelation: "retail_products"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "retail_inventory_movements_sale_id_business_id_fkey"
            columns: ["sale_id", "business_id"]
            isOneToOne: false
            referencedRelation: "retail_sales"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      retail_products: {
        Row: {
          business_id: string
          category: string
          cost_price: number
          created_at: string
          created_by: string
          description: string | null
          id: string
          is_active: boolean
          name: string
          reorder_level: number
          sku: string | null
          stock_on_hand: number
          track_stock: boolean
          unit_price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_id: string
          category?: string
          cost_price?: number
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          reorder_level?: number
          sku?: string | null
          stock_on_hand?: number
          track_stock?: boolean
          unit_price: number
          updated_at?: string
        }
        Update: {
          business_id?: string
          category?: string
          cost_price?: number
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          reorder_level?: number
          sku?: string | null
          stock_on_hand?: number
          track_stock?: boolean
          unit_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "retail_products_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      retail_sale_items: {
        Row: {
          business_id: string
          created_at: string
          id: string
          line_total: number
          product_id: string
          product_name: string
          quantity: number
          sale_id: string
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          line_total: number
          product_id: string
          product_name: string
          quantity: number
          sale_id: string
          unit_price: number
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          line_total?: number
          product_id?: string
          product_name?: string
          quantity?: number
          sale_id?: string
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "retail_sale_items_product_id_business_id_fkey"
            columns: ["product_id", "business_id"]
            isOneToOne: false
            referencedRelation: "retail_products"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "retail_sale_items_sale_id_business_id_fkey"
            columns: ["sale_id", "business_id"]
            isOneToOne: false
            referencedRelation: "retail_sales"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
      retail_sales: {
        Row: {
          business_id: string
          created_at: string
          id: string
          payment_method: string
          sale_number: string
          sold_by: string
          total: number
        }
        ComputedFields: never
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          payment_method: string
          sale_number: string
          sold_by: string
          total: number
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          payment_method?: string
          sale_number?: string
          sold_by?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "retail_sales_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          assigned_to: string | null
          business_id: string
          created_at: string
          created_by: string
          customer_id: string | null
          description: string | null
          due_date: string | null
          id: string
          priority: string
          project_id: string | null
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          business_id: string
          created_at?: string
          created_by: string
          customer_id?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          priority?: string
          project_id?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          business_id?: string
          created_at?: string
          created_by?: string
          customer_id?: string | null
          description?: string | null
          due_date?: string | null
          id?: string
          priority?: string
          project_id?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_customer_same_business_fk"
            columns: ["customer_id", "business_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id", "business_id"]
          },
          {
            foreignKeyName: "tasks_project_same_business_fk"
            columns: ["project_id", "business_id"]
            isOneToOne: false
            referencedRelation: "projects"
            referencedColumns: ["id", "business_id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_business_invitation: { Args: { p_token: string }; Returns: string }
      adjust_retail_stock: {
        Args: {
          p_business_id: string
          p_movement_type: string
          p_note: string
          p_product_id: string
          p_quantity_delta: number
        }
        Returns: number
      }
      complete_retail_sale: {
        Args: { p_business_id: string; p_items: Json; p_payment_method: string }
        Returns: {
          sale_id: string
          sale_number: string
          total: number
        }[]
      }
      create_business: {
        Args: { p_name: string }
        Returns: {
          business_id: string
          slug: string
        }[]
      }
      create_business_invitation: {
        Args: {
          p_business_id: string
          p_email: string
          p_role: string
          p_token: string
        }
        Returns: {
          expires_at: string
          invitation_id: string
        }[]
      }
      create_business_invitation_v2: {
        Args: { p_business_id: string; p_email: string; p_role: string }
        Returns: {
          expires_at: string
          invitation_id: string
          invitation_token: string
        }[]
      }
      create_business_invitation_v3: {
        Args: {
          p_business_id: string
          p_email: string
          p_job_title: string
          p_role: string
        }
        Returns: {
          expires_at: string
          invitation_id: string
          invitation_token: string
        }[]
      }
      create_business_with_settings: {
        Args: {
          p_business_email: string
          p_country: string
          p_currency: string
          p_name: string
          p_timezone: string
        }
        Returns: {
          business_id: string
          slug: string
        }[]
      }
      create_business_with_settings_v3: {
        Args: {
          p_business_email: string
          p_country: string
          p_currency: string
          p_member_label: string
          p_name: string
          p_timezone: string
          p_workspace_type: string
        }
        Returns: {
          business_id: string
          slug: string
          workspace_type: string
        }[]
      }
      create_retail_product: {
        Args: {
          p_business_id: string
          p_category: string
          p_cost_price: number
          p_description: string
          p_name: string
          p_reorder_level: number
          p_sku: string
          p_stock_on_hand: number
          p_track_stock: boolean
          p_unit_price: number
        }
        Returns: string
      }
      get_business_dashboard_analytics: {
        Args: { p_business_id: string; p_days: number }
        Returns: {
          average_transaction: number
          customer_count: number
          day: string
          low_stock_count: number
          member_count: number
          revenue: number
          transaction_count: number
        }[]
      }
      revoke_business_invitation: {
        Args: { p_invitation_id: string }
        Returns: undefined
      }
      set_business_member_job_title: {
        Args: {
          p_business_id: string
          p_job_title: string
          p_member_id: string
        }
        Returns: undefined
      }
      update_retail_product: {
        Args: {
          p_business_id: string
          p_category: string
          p_cost_price: number
          p_description: string
          p_is_active: boolean
          p_name: string
          p_product_id: string
          p_reorder_level: number
          p_sku: string
          p_track_stock: boolean
          p_unit_price: number
        }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
