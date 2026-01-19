export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      game_events: {
        Row: {
          created_at: string
          data: Json | null
          event_type: string
          game_id: string
          id: string
          message: string
          player_id: string | null
        }
        Insert: {
          created_at?: string
          data?: Json | null
          event_type: string
          game_id: string
          id?: string
          message: string
          player_id?: string | null
        }
        Update: {
          created_at?: string
          data?: Json | null
          event_type?: string
          game_id?: string
          id?: string
          message?: string
          player_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "game_events_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_events_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "game_players"
            referencedColumns: ["id"]
          },
        ]
      }
      game_players: {
        Row: {
          created_at: string
          game_id: string
          heading: number | null
          id: string
          last_position_at: string | null
          latitude: number | null
          longitude: number | null
          player_name: string
          position_accuracy: number | null
          role: string
          session_id: string
          speed: number | null
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          game_id: string
          heading?: number | null
          id?: string
          last_position_at?: string | null
          latitude?: number | null
          longitude?: number | null
          player_name: string
          position_accuracy?: number | null
          role?: string
          session_id: string
          speed?: number | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          game_id?: string
          heading?: number | null
          id?: string
          last_position_at?: string | null
          latitude?: number | null
          longitude?: number | null
          player_name?: string
          position_accuracy?: number | null
          role?: string
          session_id?: string
          speed?: number | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_players_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
        ]
      }
      games: {
        Row: {
          code: string
          created_at: string
          duration_minutes: number
          ends_at: string | null
          host_id: string
          hunter_vision_radius_meters: number
          id: string
          started_at: string | null
          status: string
          updated_at: string
          winner_id: string | null
        }
        Insert: {
          code: string
          created_at?: string
          duration_minutes?: number
          ends_at?: string | null
          host_id: string
          hunter_vision_radius_meters?: number
          id?: string
          started_at?: string | null
          status?: string
          updated_at?: string
          winner_id?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          duration_minutes?: number
          ends_at?: string | null
          host_id?: string
          hunter_vision_radius_meters?: number
          id?: string
          started_at?: string | null
          status?: string
          updated_at?: string
          winner_id?: string | null
        }
        Relationships: []
      }
      trap_effects: {
        Row: {
          created_at: string
          effect_data: Json | null
          expires_at: string
          game_id: string
          id: string
          player_id: string
          trap_id: string
          trap_type: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          effect_data?: Json | null
          expires_at: string
          game_id: string
          id?: string
          player_id: string
          trap_id: string
          trap_type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          effect_data?: Json | null
          expires_at?: string
          game_id?: string
          id?: string
          player_id?: string
          trap_id?: string
          trap_type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "trap_effects_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trap_effects_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "game_players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "trap_effects_trap_id_fkey"
            columns: ["trap_id"]
            isOneToOne: false
            referencedRelation: "traps"
            referencedColumns: ["id"]
          },
        ]
      }
      traps: {
        Row: {
          created_at: string
          expires_at: string
          game_id: string
          id: string
          is_active: boolean
          latitude: number
          longitude: number
          player_id: string
          radius_meters: number
          trap_type: string
          triggered_at: string | null
          triggered_by: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          expires_at: string
          game_id: string
          id?: string
          is_active?: boolean
          latitude: number
          longitude: number
          player_id: string
          radius_meters?: number
          trap_type: string
          triggered_at?: string | null
          triggered_by?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          game_id?: string
          id?: string
          is_active?: boolean
          latitude?: number
          longitude?: number
          player_id?: string
          radius_meters?: number
          trap_type?: string
          triggered_at?: string | null
          triggered_by?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "traps_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "games"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "traps_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "game_players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "traps_triggered_by_fkey"
            columns: ["triggered_by"]
            isOneToOne: false
            referencedRelation: "game_players"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      calculate_distance: {
        Args: {
          lat1: number
          lon1: number
          lat2: number
          lon2: number
        }
        Returns: number
      }
      check_game_timeout: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      check_trap_triggers: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      generate_game_code: {
        Args: Record<PropertyKey, never>
        Returns: string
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

type PublicSchema = Database[Extract<keyof Database, "public">]

export type Tables<
  PublicTableNameOrOptions extends
    | keyof (PublicSchema["Tables"] & PublicSchema["Views"])
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof (Database[PublicTableNameOrOptions["schema"]]["Tables"] &
        Database[PublicTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? (Database[PublicTableNameOrOptions["schema"]]["Tables"] &
      Database[PublicTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : PublicTableNameOrOptions extends keyof (PublicSchema["Tables"] &
        PublicSchema["Views"])
    ? (PublicSchema["Tables"] &
        PublicSchema["Views"])[PublicTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  PublicTableNameOrOptions extends
    | keyof PublicSchema["Tables"]
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? Database[PublicTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : PublicTableNameOrOptions extends keyof PublicSchema["Tables"]
    ? PublicSchema["Tables"][PublicTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  PublicTableNameOrOptions extends
    | keyof PublicSchema["Tables"]
    | { schema: keyof Database },
  TableName extends PublicTableNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = PublicTableNameOrOptions extends { schema: keyof Database }
  ? Database[PublicTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : PublicTableNameOrOptions extends keyof PublicSchema["Tables"]
    ? PublicSchema["Tables"][PublicTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  PublicEnumNameOrOptions extends
    | keyof PublicSchema["Enums"]
    | { schema: keyof Database },
  EnumName extends PublicEnumNameOrOptions extends { schema: keyof Database }
    ? keyof Database[PublicEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = PublicEnumNameOrOptions extends { schema: keyof Database }
  ? Database[PublicEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : PublicEnumNameOrOptions extends keyof PublicSchema["Enums"]
    ? PublicSchema["Enums"][PublicEnumNameOrOptions]
    : never
