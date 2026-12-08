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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      lumi_ad_views: {
        Row: {
          completed_at: string | null
          created_at: string
          id: string
          placement: string
          player_id: number
          used_game_run: string | null
          zone_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          id?: string
          placement: string
          player_id: number
          used_game_run?: string | null
          zone_id?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          id?: string
          placement?: string
          player_id?: number
          used_game_run?: string | null
          zone_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lumi_ad_views_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "lumi_players"
            referencedColumns: ["id"]
          },
        ]
      }
      lumi_game_runs: {
        Row: {
          finished_at: string | null
          game: string
          id: string
          player_id: number
          score: number | null
          seed: number
          started_at: string
        }
        ComputedFields: never
        Insert: {
          finished_at?: string | null
          game: string
          id?: string
          player_id: number
          score?: number | null
          seed?: number
          started_at?: string
        }
        Update: {
          finished_at?: string | null
          game?: string
          id?: string
          player_id?: number
          score?: number | null
          seed?: number
          started_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lumi_game_runs_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "lumi_players"
            referencedColumns: ["id"]
          },
        ]
      }
      lumi_manual_requests: {
        Row: {
          admin_note: string | null
          amount: number | null
          asset: string | null
          charge_id: string | null
          created_at: string
          fulfilled_at: string | null
          id: string
          kind: string
          player_id: number
          server_id: string | null
          status: string
          submitted_at: string | null
          ton_nano: number | null
          updated_at: string
          wallet_address: string | null
          wallet_reference: string | null
        }
        ComputedFields: never
        Insert: {
          admin_note?: string | null
          amount?: number | null
          asset?: string | null
          charge_id?: string | null
          created_at?: string
          fulfilled_at?: string | null
          id?: string
          kind: string
          player_id: number
          server_id?: string | null
          status?: string
          submitted_at?: string | null
          ton_nano?: number | null
          updated_at?: string
          wallet_address?: string | null
          wallet_reference?: string | null
        }
        Update: {
          admin_note?: string | null
          amount?: number | null
          asset?: string | null
          charge_id?: string | null
          created_at?: string
          fulfilled_at?: string | null
          id?: string
          kind?: string
          player_id?: number
          server_id?: string | null
          status?: string
          submitted_at?: string | null
          ton_nano?: number | null
          updated_at?: string
          wallet_address?: string | null
          wallet_reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lumi_manual_requests_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "lumi_players"
            referencedColumns: ["id"]
          },
        ]
      }
      lumi_payments: {
        Row: {
          created_at: string
          id: string
          kind: string
          player_id: number
          reference: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          player_id: number
          reference: string
          status?: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          player_id?: number
          reference?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "lumi_payments_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "lumi_players"
            referencedColumns: ["id"]
          },
        ]
      }
      lumi_players: {
        Row: {
          created_at: string
          first_name: string
          id: number
          referrer_id: number | null
          state: NonNullable<Json>
          subscribed: boolean
          verified_at: string | null
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          first_name?: string
          id: number
          referrer_id?: number | null
          state?: NonNullable<Json>
          subscribed?: boolean
          verified_at?: string | null
          version?: number
        }
        Update: {
          created_at?: string
          first_name?: string
          id?: number
          referrer_id?: number | null
          state?: NonNullable<Json>
          subscribed?: boolean
          verified_at?: string | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "lumi_players_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "lumi_players"
            referencedColumns: ["id"]
          },
        ]
      }
      lumi_post_deliveries: {
        Row: {
          chat_id: number
          created_at: string
          day: string
          status: string
        }
        ComputedFields: never
        Insert: {
          chat_id: number
          created_at?: string
          day: string
          status?: string
        }
        Update: {
          chat_id?: number
          created_at?: string
          day?: string
          status?: string
        }
        Relationships: []
      }
      lumi_referral_rewards: {
        Row: {
          coins: number
          created_at: string
          referred_id: number
          referrer_id: number
        }
        ComputedFields: never
        Insert: {
          coins: number
          created_at?: string
          referred_id: number
          referrer_id: number
        }
        Update: {
          coins?: number
          created_at?: string
          referred_id?: number
          referrer_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "lumi_referral_rewards_referred_id_fkey"
            columns: ["referred_id"]
            isOneToOne: true
            referencedRelation: "lumi_players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lumi_referral_rewards_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "lumi_players"
            referencedColumns: ["id"]
          },
        ]
      }
      lumi_request_notifications: {
        Row: {
          claim_token: string | null
          claimed_at: string | null
          phase: string
          recipient_id: number
          request_id: string
          sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          claim_token?: string | null
          claimed_at?: string | null
          phase: string
          recipient_id: number
          request_id: string
          sent_at?: string | null
        }
        Update: {
          claim_token?: string | null
          claimed_at?: string | null
          phase?: string
          recipient_id?: number
          request_id?: string
          sent_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lumi_request_notifications_request_id_fkey"
            columns: ["request_id"]
            isOneToOne: false
            referencedRelation: "lumi_manual_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      lumi_shop_orders: {
        Row: {
          charge_id: string | null
          created_at: string
          id: string
          player_id: number
          product: string
          reward: NonNullable<Json>
          status: string
          ton_nano: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          charge_id?: string | null
          created_at?: string
          id?: string
          player_id: number
          product: string
          reward: NonNullable<Json>
          status?: string
          ton_nano: number
          updated_at?: string
        }
        Update: {
          charge_id?: string | null
          created_at?: string
          id?: string
          player_id?: number
          product?: string
          reward?: NonNullable<Json>
          status?: string
          ton_nano?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lumi_shop_orders_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "lumi_players"
            referencedColumns: ["id"]
          },
        ]
      }
      lumi_tasks: {
        Row: {
          created_at: string
          handle: string
          id: string
          kind: string
          title: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          handle?: string
          id: string
          kind: string
          title: string
          url: string
        }
        Update: {
          created_at?: string
          handle?: string
          id?: string
          kind?: string
          title?: string
          url?: string
        }
        Relationships: []
      }
      lumi_telegram_roles: {
        Row: {
          role: string
          user_id: number
        }
        ComputedFields: never
        Insert: {
          role: string
          user_id: number
        }
        Update: {
          role?: string
          user_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "lumi_telegram_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "lumi_players"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      lumi_begin_arcade: {
        Args: { p_game: string; p_player: number; p_seed: number }
        Returns: string
      }
      lumi_begin_video: {
        Args: { p_ad: string; p_game: string; p_player: number; p_seed: number }
        Returns: string
      }
      lumi_claim_request_notification: {
        Args: { p_phase: string; p_recipient: number; p_request: string }
        Returns: string
      }
      lumi_confirm_ad: { Args: { p_view: string }; Returns: boolean }
      lumi_confirm_manual_payment: {
        Args: { p_charge: string; p_player: number; p_request: string }
        Returns: boolean
      }
      lumi_credit_referrals: {
        Args: { p_coin_price: number; p_referrer: number }
        Returns: number
      }
      lumi_deliver_ton_shop: {
        Args: {
          p_charge: string
          p_nano: number
          p_order: string
          p_player: number
        }
        Returns: boolean
      }
      lumi_finish_game: {
        Args: {
          p_id: number
          p_run: string
          p_score: number
          p_state: Json
          p_version: number
        }
        Returns: boolean
      }
      lumi_finish_manual_request: {
        Args: { p_request: string; p_resolution: string }
        Returns: boolean
      }
      lumi_is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      lumi_request_withdrawal: {
        Args: { p_asset: string; p_player: number; p_wallet: string }
        Returns: string
      }
      lumi_save_state: {
        Args: { p_id: number; p_state: Json; p_version: number }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user"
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
    Enums: {
      app_role: ["admin", "moderator", "user"],
    },
  },
} as const
