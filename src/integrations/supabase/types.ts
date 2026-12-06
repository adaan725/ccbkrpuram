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
      institutional_content: {
        Row: {
          id: string
          section: string
          draft: Json
          published: Json | null
          updated_at: string
        }
        Insert: {
          id?: string
          section: string
          draft: Json
          published?: Json | null
          updated_at?: string
        }
        Update: {
          draft?: Json
          published?: Json | null
          updated_at?: string
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: string
          actor: string | null
          created_at: string
          details: Json
          entity: string
          entity_id: string | null
          id: number
        }
        Insert: {
          action: string
          actor?: string | null
          created_at?: string
          details?: Json
          entity: string
          entity_id?: string | null
          id?: never
        }
        Update: {
          action?: string
          actor?: string | null
          created_at?: string
          details?: Json
          entity?: string
          entity_id?: string | null
          id?: never
        }
        Relationships: []
      }
      check_ins: {
        Row: {
          checked_in_at: string
          checked_in_by: string
          day: string
          id: string
          ticket_id: string
        }
        Insert: {
          checked_in_at?: string
          checked_in_by: string
          day?: string
          id?: string
          ticket_id: string
        }
        Update: {
          checked_in_at?: string
          checked_in_by?: string
          day?: string
          id?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "check_ins_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      core_committee: {
        Row: {
          contact: string
          designation: string
          id: string
          name: string
          photo_url: string
          sort_order: number
          updated_at: string
        }
        Insert: {
          contact?: string
          designation?: string
          id?: string
          name?: string
          photo_url?: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          contact?: string
          designation?: string
          id?: string
          name?: string
          photo_url?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      events: {
        Row: {
          allow_duplicate: boolean
          capacity: number | null
          category: Database["public"]["Enums"]["event_category"]
          coordinator_contact: string
          coordinator_name: string
          description: string
          fee_amount: number
          fee_unit: Database["public"]["Enums"]["fee_unit"]
          payment_required: boolean
          google_sheet_id: string | null
          id: string
          image_url: string
          instructions: string
          is_team: boolean
          max_participants: number
          min_participants: number
          multi_day: boolean
          name: string
          needs_confirmation: boolean
          registration_open: boolean
          removed_at: string | null
          requires_gender: boolean
          rules: string | null
          slug: string
          sort_order: number
          updated_at: string
          whatsapp_group_url: string | null
        }
        Insert: {
          allow_duplicate?: boolean
          capacity?: number | null
          category: Database["public"]["Enums"]["event_category"]
          coordinator_contact?: string
          coordinator_name?: string
          description?: string
          fee_amount: number
          fee_unit: Database["public"]["Enums"]["fee_unit"]
          payment_required: boolean
          google_sheet_id?: string | null
          id?: string
          image_url?: string
          instructions?: string
          is_team?: boolean
          max_participants: number
          min_participants: number
          multi_day?: boolean
          name: string
          needs_confirmation?: boolean
          registration_open?: boolean
          removed_at?: string | null
          requires_gender?: boolean
          rules?: string | null
          slug: string
          sort_order?: number
          updated_at?: string
          whatsapp_group_url?: string | null
        }
        Update: {
          allow_duplicate?: boolean
          capacity?: number | null
          category?: Database["public"]["Enums"]["event_category"]
          coordinator_contact?: string
          coordinator_name?: string
          description?: string
          fee_amount?: number
          fee_unit?: Database["public"]["Enums"]["fee_unit"]
          payment_required?: boolean
          google_sheet_id?: string | null
          id?: string
          image_url?: string
          instructions?: string
          is_team?: boolean
          max_participants?: number
          min_participants?: number
          multi_day?: boolean
          name?: string
          needs_confirmation?: boolean
          registration_open?: boolean
          removed_at?: string | null
          requires_gender?: boolean
          rules?: string | null
          slug?: string
          sort_order?: number
          updated_at?: string
          whatsapp_group_url?: string | null
        }
        Relationships: []
      }
      dj_hosts: {
        Row: {
          badge: string
          card_photo_url: string
          category: string
          created_at: string
          description: string
          eyebrow: string
          heading: string
          id: string
          inside_eyebrow: string
          inside_heading: string
          inside_intro: string
          is_published: boolean
          name: string
          performance_date: string
          performance_time: string
          slug: string
          social_url: string
          sort_order: number
          stage_venue: string
          story_blocks: Json
          tagline: string
          updated_at: string
        }
        Insert: {
          badge?: string
          card_photo_url?: string
          category?: string
          created_at?: string
          description?: string
          eyebrow?: string
          heading?: string
          id?: string
          inside_eyebrow?: string
          inside_heading?: string
          inside_intro?: string
          is_published?: boolean
          name: string
          performance_date?: string
          performance_time?: string
          slug: string
          social_url?: string
          sort_order?: number
          stage_venue?: string
          story_blocks?: Json
          tagline?: string
          updated_at?: string
        }
        Update: {
          badge?: string
          card_photo_url?: string
          category?: string
          created_at?: string
          description?: string
          eyebrow?: string
          heading?: string
          id?: string
          inside_eyebrow?: string
          inside_heading?: string
          inside_intro?: string
          is_published?: boolean
          name?: string
          performance_date?: string
          performance_time?: string
          slug?: string
          social_url?: string
          sort_order?: number
          stage_venue?: string
          story_blocks?: Json
          tagline?: string
          updated_at?: string
        }
        Relationships: []
      }
      event_winners: {
        Row: {
          college_name: string
          created_at: string
          description: string | null
          event_name: string
          id: string
          is_published: boolean
          photo_url: string
          position: string
          prize: string | null
          sort_order: number
          team_members: string | null
          updated_at: string
          winner_name: string
        }
        Insert: {
          college_name?: string
          created_at?: string
          description?: string | null
          event_name: string
          id?: string
          is_published?: boolean
          photo_url?: string
          position?: string
          prize?: string | null
          sort_order?: number
          team_members?: string | null
          updated_at?: string
          winner_name: string
        }
        Update: {
          college_name?: string
          created_at?: string
          description?: string | null
          event_name?: string
          id?: string
          is_published?: boolean
          photo_url?: string
          position?: string
          prize?: string | null
          sort_order?: number
          team_members?: string | null
          updated_at?: string
          winner_name?: string
        }
        Relationships: []
      }
      fest_settings: {
        Row: {
          auto_confirm_payments: boolean
          college_name: string
          contact_email: string
          contact_phone: string
          event_dates: string
          fest_name: string
          home_qr_caption: string
          home_qr_url: string | null
          id: number
          logo_url: string | null
          organizer: string
          page_content: Json
          payment_qr_url: string | null
          rules: string
          tagline: string
          updated_at: string
          upi_id: string
          upi_payee_name: string
          venue: string
        }
        Insert: {
          auto_confirm_payments?: boolean
          college_name?: string
          contact_email?: string
          contact_phone?: string
          event_dates?: string
          fest_name?: string
          home_qr_caption?: string
          home_qr_url?: string | null
          id?: number
          logo_url?: string | null
          organizer?: string
          page_content?: Json
          payment_qr_url?: string | null
          rules?: string
          tagline?: string
          updated_at?: string
          upi_id?: string
          upi_payee_name?: string
          venue?: string
        }
        Update: {
          auto_confirm_payments?: boolean
          college_name?: string
          contact_email?: string
          contact_phone?: string
          event_dates?: string
          fest_name?: string
          home_qr_caption?: string
          home_qr_url?: string | null
          id?: number
          logo_url?: string | null
          organizer?: string
          page_content?: Json
          payment_qr_url?: string | null
          rules?: string
          tagline?: string
          updated_at?: string
          upi_id?: string
          upi_payee_name?: string
          venue?: string
        }
        Relationships: []
      }
      payment_submissions: {
        Row: {
          amount: number
          authenticity_score: number | null
          auto_confirmed: boolean
          created_at: string
          duplicate_flag: boolean
          id: string
          ocr_amount: number | null
          ocr_txn_id: string | null
          registration_id: string
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          screened_at: string | null
          screening_reason: string | null
          screening_status: string
          screenshot_path: string
          status: Database["public"]["Enums"]["payment_status"]
          utr: string
        }
        Insert: {
          amount: number
          authenticity_score?: number | null
          auto_confirmed?: boolean
          created_at?: string
          duplicate_flag?: boolean
          id?: string
          ocr_amount?: number | null
          ocr_txn_id?: string | null
          registration_id: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          screened_at?: string | null
          screening_reason?: string | null
          screening_status?: string
          screenshot_path: string
          status?: Database["public"]["Enums"]["payment_status"]
          utr: string
        }
        Update: {
          amount?: number
          authenticity_score?: number | null
          auto_confirmed?: boolean
          created_at?: string
          duplicate_flag?: boolean
          id?: string
          ocr_amount?: number | null
          ocr_txn_id?: string | null
          registration_id?: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          screened_at?: string | null
          screening_reason?: string | null
          screening_status?: string
          screenshot_path?: string
          status?: Database["public"]["Enums"]["payment_status"]
          utr?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_submissions_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limits: {
        Row: {
          hits: number
          key: string
          window_start: string
        }
        Insert: {
          hits?: number
          key: string
          window_start?: string
        }
        Update: {
          hits?: number
          key?: string
          window_start?: string
        }
        Relationships: []
      }
      registrations: {
        Row: {
          access_token_hash: string
          amount: number
          college: string
          created_at: string
          email: string
          event_id: string
          gender: string | null
          id: string
          leader_name: string
          mobile: string
          participant_count: number
          ref: string
          rejection_reason: string | null
          status: Database["public"]["Enums"]["registration_status"]
          student_id_path: string | null
          team_name: string | null
          updated_at: string
          usn: string
        }
        Insert: {
          access_token_hash: string
          amount: number
          college: string
          created_at?: string
          email: string
          event_id: string
          gender?: string | null
          id?: string
          leader_name: string
          mobile: string
          participant_count: number
          ref: string
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["registration_status"]
          student_id_path?: string | null
          team_name?: string | null
          updated_at?: string
          usn: string
        }
        Update: {
          access_token_hash?: string
          amount?: number
          college?: string
          created_at?: string
          email?: string
          event_id?: string
          gender?: string | null
          id?: string
          leader_name?: string
          mobile?: string
          participant_count?: number
          ref?: string
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["registration_status"]
          student_id_path?: string | null
          team_name?: string | null
          updated_at?: string
          usn?: string
        }
        Relationships: [
          {
            foreignKeyName: "registrations_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "events"
            referencedColumns: ["id"]
          },
        ]
      }
      team_members: {
        Row: {
          gender: string | null
          id: string
          mobile: string | null
          name: string
          position: number
          registration_id: string
          usn: string | null
        }
        Insert: {
          gender?: string | null
          id?: string
          mobile?: string | null
          name: string
          position: number
          registration_id: string
          usn?: string | null
        }
        Update: {
          gender?: string | null
          id?: string
          mobile?: string | null
          name?: string
          position?: number
          registration_id?: string
          usn?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "team_members_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: false
            referencedRelation: "registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      tickets: {
        Row: {
          id: string
          issued_at: string
          issued_by: string | null
          registration_id: string
          status: Database["public"]["Enums"]["ticket_status"]
          ticket_code: string
          token: string
        }
        Insert: {
          id?: string
          issued_at?: string
          issued_by?: string | null
          registration_id: string
          status?: Database["public"]["Enums"]["ticket_status"]
          ticket_code: string
          token: string
        }
        Update: {
          id?: string
          issued_at?: string
          issued_by?: string | null
          registration_id?: string
          status?: Database["public"]["Enums"]["ticket_status"]
          ticket_code?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "tickets_registration_id_fkey"
            columns: ["registration_id"]
            isOneToOne: true
            referencedRelation: "registrations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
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
      approve_payment: {
        Args: { _admin: string; _submission_id: string }
        Returns: Json
      }
      check_in_ticket: {
        Args: { _event_id: string; _token: string; _volunteer: string }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      hit_rate_limit: {
        Args: { _key: string; _max: number; _window_seconds: number }
        Returns: boolean
      }
      reject_payment: {
        Args: { _admin: string; _reason: string; _submission_id: string }
        Returns: Json
      }
      save_page_content: {
        Args: { _fields: Json; _page: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "admin" | "volunteer"
      event_category: "CULTURAL" | "ART" | "MANAGEMENT" | "TECHNICAL" | "SPORTS"
      fee_unit: "PER_PERSON" | "PER_TEAM"
      payment_status: "SUBMITTED" | "APPROVED" | "REJECTED"
      registration_status:
        | "PAYMENT_DUE"
        | "PAYMENT_PENDING"
        | "APPROVED"
        | "PAYMENT_REJECTED"
        | "CANCELLED"
      ticket_status: "ACTIVE" | "REVOKED"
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
      app_role: ["admin", "volunteer"],
      event_category: ["CULTURAL", "ART", "MANAGEMENT", "TECHNICAL", "SPORTS"],
      fee_unit: ["PER_PERSON", "PER_TEAM"],
      payment_status: ["SUBMITTED", "APPROVED", "REJECTED"],
      registration_status: [
        "PAYMENT_DUE",
        "PAYMENT_PENDING",
        "APPROVED",
        "PAYMENT_REJECTED",
        "CANCELLED",
      ],
      ticket_status: ["ACTIVE", "REVOKED"],
    },
  },
} as const
