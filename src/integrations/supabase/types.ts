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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      _bkp_happykot_livre_20261129: {
        Row: {
          id: string | null
          kind: string | null
          schedule_name: string | null
          schedule_rules: Json | null
        }
        ComputedFields: never
        Insert: {
          id?: string | null
          kind?: string | null
          schedule_name?: string | null
          schedule_rules?: Json | null
        }
        Update: {
          id?: string | null
          kind?: string | null
          schedule_name?: string | null
          schedule_rules?: Json | null
        }
        Relationships: []
      }
      _bkp_ponto_ariana_20261127: {
        Row: {
          kind: string | null
          row: Json | null
        }
        ComputedFields: never
        Insert: {
          kind?: string | null
          row?: Json | null
        }
        Update: {
          kind?: string | null
          row?: Json | null
        }
        Relationships: []
      }
      _bkp_ticket340_20261129: {
        Row: {
          kind: string | null
          row: Json | null
        }
        ComputedFields: never
        Insert: {
          kind?: string | null
          row?: Json | null
        }
        Update: {
          kind?: string | null
          row?: Json | null
        }
        Relationships: []
      }
      _omnibiz_constraint_backup: {
        Row: {
          conname: string
          def: string
          saved_at: string
          table_name: string
          tag: string
        }
        ComputedFields: never
        Insert: {
          conname: string
          def: string
          saved_at?: string
          table_name: string
          tag: string
        }
        Update: {
          conname?: string
          def?: string
          saved_at?: string
          table_name?: string
          tag?: string
        }
        Relationships: []
      }
      _omnibiz_fn_backup: {
        Row: {
          def: string
          def_md5: string
          fn: string
          id: number
          saved_at: string
          tag: string
        }
        ComputedFields: never
        Insert: {
          def: string
          def_md5: string
          fn: string
          id?: number
          saved_at?: string
          tag: string
        }
        Update: {
          def?: string
          def_md5?: string
          fn?: string
          id?: number
          saved_at?: string
          tag?: string
        }
        Relationships: []
      }
      _omnibiz_fn_backup_20261122_reopen: {
        Row: {
          def: string | null
          fn: string | null
          saved_at: string | null
        }
        ComputedFields: never
        Insert: {
          def?: string | null
          fn?: string | null
          saved_at?: string | null
        }
        Update: {
          def?: string | null
          fn?: string | null
          saved_at?: string | null
        }
        Relationships: []
      }
      _omnibiz_fn_backup_20261122_undo: {
        Row: {
          def: string | null
          fn: string | null
          saved_at: string | null
        }
        ComputedFields: never
        Insert: {
          def?: string | null
          fn?: string | null
          saved_at?: string | null
        }
        Update: {
          def?: string | null
          fn?: string | null
          saved_at?: string | null
        }
        Relationships: []
      }
      _omnibiz_revert_20261110_audit: {
        Row: {
          actor_user_id: string | null
          company_id: string | null
          created_at: string | null
          employee_id: string | null
          event: string | null
          id: string | null
          metadata: Json | null
          period_id: string | null
          version: number | null
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          company_id?: string | null
          created_at?: string | null
          employee_id?: string | null
          event?: string | null
          id?: string | null
          metadata?: Json | null
          period_id?: string | null
          version?: number | null
        }
        Update: {
          actor_user_id?: string | null
          company_id?: string | null
          created_at?: string | null
          employee_id?: string | null
          event?: string | null
          id?: string | null
          metadata?: Json | null
          period_id?: string | null
          version?: number | null
        }
        Relationships: []
      }
      _omnibiz_revert_20261110_faltas: {
        Row: {
          assigned_to: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          company_id: string | null
          dia: string | null
          id: string | null
          status_antes: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          company_id?: string | null
          dia?: string | null
          id?: string | null
          status_antes?: string | null
          updated_at?: string | null
        }
        Update: {
          assigned_to?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          company_id?: string | null
          dia?: string | null
          id?: string | null
          status_antes?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      _omnibiz_revert_20261110_notifications: {
        Row: {
          body: string | null
          company_id: string | null
          created_at: string | null
          event: Database["public"]["Enums"]["notification_event"] | null
          forwarded_to: string | null
          group_key: string | null
          id: string | null
          metadata: Json | null
          priority: Database["public"]["Enums"]["notification_priority"] | null
          read_at: string | null
          resolution_source: string | null
          resolved_at: string | null
          resolved_by: string | null
          state: Database["public"]["Enums"]["notification_state"] | null
          state_changed_at: string | null
          state_changed_by: string | null
          state_note: string | null
          task_id: string | null
          title: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          company_id?: string | null
          created_at?: string | null
          event?: Database["public"]["Enums"]["notification_event"] | null
          forwarded_to?: string | null
          group_key?: string | null
          id?: string | null
          metadata?: Json | null
          priority?: Database["public"]["Enums"]["notification_priority"] | null
          read_at?: string | null
          resolution_source?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          state?: Database["public"]["Enums"]["notification_state"] | null
          state_changed_at?: string | null
          state_changed_by?: string | null
          state_note?: string | null
          task_id?: string | null
          title?: string | null
          user_id?: string | null
        }
        Update: {
          body?: string | null
          company_id?: string | null
          created_at?: string | null
          event?: Database["public"]["Enums"]["notification_event"] | null
          forwarded_to?: string | null
          group_key?: string | null
          id?: string | null
          metadata?: Json | null
          priority?: Database["public"]["Enums"]["notification_priority"] | null
          read_at?: string | null
          resolution_source?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          state?: Database["public"]["Enums"]["notification_state"] | null
          state_changed_at?: string | null
          state_changed_by?: string | null
          state_note?: string | null
          task_id?: string | null
          title?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      _omnibiz_revert_20261110_periods: {
        Row: {
          calculated_amount: number | null
          closed_at: string | null
          closed_by: string | null
          company_id: string | null
          correction_reason: string | null
          correction_requested_at: string | null
          created_at: string | null
          currency: string | null
          current_version: number | null
          employee_id: string | null
          id: string | null
          monthly_amount: number | null
          paid_days: number | null
          payment_type_used: string | null
          period_month: number | null
          period_year: number | null
          rate_source: string | null
          rate_used: number | null
          released_at: string | null
          released_by: string | null
          signed_at: string | null
          signed_by: string | null
          status: Database["public"]["Enums"]["timesheet_status"] | null
          updated_at: string | null
          worked_minutes: number | null
        }
        ComputedFields: never
        Insert: {
          calculated_amount?: number | null
          closed_at?: string | null
          closed_by?: string | null
          company_id?: string | null
          correction_reason?: string | null
          correction_requested_at?: string | null
          created_at?: string | null
          currency?: string | null
          current_version?: number | null
          employee_id?: string | null
          id?: string | null
          monthly_amount?: number | null
          paid_days?: number | null
          payment_type_used?: string | null
          period_month?: number | null
          period_year?: number | null
          rate_source?: string | null
          rate_used?: number | null
          released_at?: string | null
          released_by?: string | null
          signed_at?: string | null
          signed_by?: string | null
          status?: Database["public"]["Enums"]["timesheet_status"] | null
          updated_at?: string | null
          worked_minutes?: number | null
        }
        Update: {
          calculated_amount?: number | null
          closed_at?: string | null
          closed_by?: string | null
          company_id?: string | null
          correction_reason?: string | null
          correction_requested_at?: string | null
          created_at?: string | null
          currency?: string | null
          current_version?: number | null
          employee_id?: string | null
          id?: string | null
          monthly_amount?: number | null
          paid_days?: number | null
          payment_type_used?: string | null
          period_month?: number | null
          period_year?: number | null
          rate_source?: string | null
          rate_used?: number | null
          released_at?: string | null
          released_by?: string | null
          signed_at?: string | null
          signed_by?: string | null
          status?: Database["public"]["Enums"]["timesheet_status"] | null
          updated_at?: string | null
          worked_minutes?: number | null
        }
        Relationships: []
      }
      _omnibiz_revert_20261110_valuations: {
        Row: {
          amount: number | null
          breakdown: Json | null
          client_id: string | null
          company_id: string | null
          computed_at: string | null
          computed_by: string | null
          currency: string | null
          daily_applied: number | null
          effective_minutes: number | null
          fixed_applied: number | null
          id: string | null
          mixed_base_applied: number | null
          mixed_extra_rate_applied: number | null
          mixed_included_minutes_applied: number | null
          monthly_applied: number | null
          pay_model_used: string | null
          rate_applied: number | null
          rate_source: string | null
          time_entry_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          breakdown?: Json | null
          client_id?: string | null
          company_id?: string | null
          computed_at?: string | null
          computed_by?: string | null
          currency?: string | null
          daily_applied?: number | null
          effective_minutes?: number | null
          fixed_applied?: number | null
          id?: string | null
          mixed_base_applied?: number | null
          mixed_extra_rate_applied?: number | null
          mixed_included_minutes_applied?: number | null
          monthly_applied?: number | null
          pay_model_used?: string | null
          rate_applied?: number | null
          rate_source?: string | null
          time_entry_id?: string | null
          user_id?: string | null
        }
        Update: {
          amount?: number | null
          breakdown?: Json | null
          client_id?: string | null
          company_id?: string | null
          computed_at?: string | null
          computed_by?: string | null
          currency?: string | null
          daily_applied?: number | null
          effective_minutes?: number | null
          fixed_applied?: number | null
          id?: string | null
          mixed_base_applied?: number | null
          mixed_extra_rate_applied?: number | null
          mixed_included_minutes_applied?: number | null
          monthly_applied?: number | null
          pay_model_used?: string | null
          rate_applied?: number | null
          rate_source?: string | null
          time_entry_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      _omnibiz_revert_20261112_setor: {
        Row: {
          id: string | null
          sector_antes: string | null
          sector_depois: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string | null
          sector_antes?: string | null
          sector_depois?: string | null
        }
        Update: {
          id?: string | null
          sector_antes?: string | null
          sector_depois?: string | null
        }
        Relationships: []
      }
      _omnibiz_revert_20261114_valuations: {
        Row: {
          amount: number | null
          breakdown: Json | null
          client_id: string | null
          company_id: string | null
          computed_at: string | null
          computed_by: string | null
          currency: string | null
          daily_applied: number | null
          effective_minutes: number | null
          fixed_applied: number | null
          id: string | null
          mixed_base_applied: number | null
          mixed_extra_rate_applied: number | null
          mixed_included_minutes_applied: number | null
          monthly_applied: number | null
          pay_model_used: string | null
          rate_applied: number | null
          rate_source: string | null
          time_entry_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          breakdown?: Json | null
          client_id?: string | null
          company_id?: string | null
          computed_at?: string | null
          computed_by?: string | null
          currency?: string | null
          daily_applied?: number | null
          effective_minutes?: number | null
          fixed_applied?: number | null
          id?: string | null
          mixed_base_applied?: number | null
          mixed_extra_rate_applied?: number | null
          mixed_included_minutes_applied?: number | null
          monthly_applied?: number | null
          pay_model_used?: string | null
          rate_applied?: number | null
          rate_source?: string | null
          time_entry_id?: string | null
          user_id?: string | null
        }
        Update: {
          amount?: number | null
          breakdown?: Json | null
          client_id?: string | null
          company_id?: string | null
          computed_at?: string | null
          computed_by?: string | null
          currency?: string | null
          daily_applied?: number | null
          effective_minutes?: number | null
          fixed_applied?: number | null
          id?: string | null
          mixed_base_applied?: number | null
          mixed_extra_rate_applied?: number | null
          mixed_included_minutes_applied?: number | null
          monthly_applied?: number | null
          pay_model_used?: string | null
          rate_applied?: number | null
          rate_source?: string | null
          time_entry_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      activity_events: {
        Row: {
          action: string
          actor_id: string | null
          actor_name: string | null
          actor_role: string | null
          changes: NonNullable<Json>
          company_id: string
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          source: string
          summary: string
          tab: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          actor_name?: string | null
          actor_role?: string | null
          changes?: NonNullable<Json>
          company_id: string
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          source?: string
          summary: string
          tab: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_name?: string | null
          actor_role?: string | null
          changes?: NonNullable<Json>
          company_id?: string
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          source?: string
          summary?: string
          tab?: string
        }
        Relationships: [
          {
            foreignKeyName: "activity_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_preview_logs: {
        Row: {
          admin_id: string
          company_id: string | null
          id: string
          target_user_id: string
          viewed_at: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          company_id?: string | null
          id?: string
          target_user_id: string
          viewed_at?: string
        }
        Update: {
          admin_id?: string
          company_id?: string | null
          id?: string
          target_user_id?: string
          viewed_at?: string
        }
        Relationships: []
      }
      ai_usage: {
        Row: {
          contract_id: string
          cost: number
          created_at: string
          credits_used: number
          id: string
          period_month: string
        }
        ComputedFields: never
        Insert: {
          contract_id: string
          cost?: number
          created_at?: string
          credits_used?: number
          id?: string
          period_month: string
        }
        Update: {
          contract_id?: string
          cost?: number
          created_at?: string
          credits_used?: number
          id?: string
          period_month?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_usage_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      client_assignees: {
        Row: {
          assignment_type: string
          client_id: string
          company_id: string
          created_at: string
          id: string
          is_primary: boolean
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assignment_type?: string
          client_id: string
          company_id: string
          created_at?: string
          id?: string
          is_primary?: boolean
          user_id: string
        }
        Update: {
          assignment_type?: string
          client_id?: string
          company_id?: string
          created_at?: string
          id?: string
          is_primary?: boolean
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_assignees_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_assignees_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "client_assignees_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      client_primary_audit: {
        Row: {
          actor_id: string | null
          client_id: string
          company_id: string
          created_at: string
          id: string
          origin: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          client_id: string
          company_id: string
          created_at?: string
          id?: string
          origin: string
          user_id: string
        }
        Update: {
          actor_id?: string | null
          client_id?: string
          company_id?: string
          created_at?: string
          id?: string
          origin?: string
          user_id?: string
        }
        Relationships: []
      }
      clients: {
        Row: {
          address: string | null
          billing_mode: string
          company_id: string
          contracted_minutes: number | null
          created_at: string
          created_by: string | null
          daily_rate: number | null
          delivery_report_required: boolean
          email: string | null
          fixed_rate: number | null
          geo_address: string | null
          geo_lat: number | null
          geo_lng: number | null
          geo_radius_m: number | null
          habitual_schedule: NonNullable<Json>
          hourly_rate: number | null
          id: string
          instructions: string | null
          is_foreign: boolean
          mixed_base_fixed: number | null
          mixed_extra_hour_rate: number | null
          mixed_included_minutes: number | null
          monthly_rate: number | null
          name: string
          notes: string | null
          phone: string | null
          schedule_notes: string | null
          status: Database["public"]["Enums"]["client_status"]
          timing_mode: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          billing_mode?: string
          company_id: string
          contracted_minutes?: number | null
          created_at?: string
          created_by?: string | null
          daily_rate?: number | null
          delivery_report_required?: boolean
          email?: string | null
          fixed_rate?: number | null
          geo_address?: string | null
          geo_lat?: number | null
          geo_lng?: number | null
          geo_radius_m?: number | null
          habitual_schedule?: NonNullable<Json>
          hourly_rate?: number | null
          id?: string
          instructions?: string | null
          is_foreign?: boolean
          mixed_base_fixed?: number | null
          mixed_extra_hour_rate?: number | null
          mixed_included_minutes?: number | null
          monthly_rate?: number | null
          name: string
          notes?: string | null
          phone?: string | null
          schedule_notes?: string | null
          status?: Database["public"]["Enums"]["client_status"]
          timing_mode?: string
          updated_at?: string
        }
        Update: {
          address?: string | null
          billing_mode?: string
          company_id?: string
          contracted_minutes?: number | null
          created_at?: string
          created_by?: string | null
          daily_rate?: number | null
          delivery_report_required?: boolean
          email?: string | null
          fixed_rate?: number | null
          geo_address?: string | null
          geo_lat?: number | null
          geo_lng?: number | null
          geo_radius_m?: number | null
          habitual_schedule?: NonNullable<Json>
          hourly_rate?: number | null
          id?: string
          instructions?: string | null
          is_foreign?: boolean
          mixed_base_fixed?: number | null
          mixed_extra_hour_rate?: number | null
          mixed_included_minutes?: number | null
          monthly_rate?: number | null
          name?: string
          notes?: string | null
          phone?: string | null
          schedule_notes?: string | null
          status?: Database["public"]["Enums"]["client_status"]
          timing_mode?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "clients_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      commercial_client_contacts: {
        Row: {
          client_id: string
          created_at: string
          email: string | null
          id: string
          is_primary_signer: boolean
          name: string
          phone: string | null
          role: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          client_id: string
          created_at?: string
          email?: string | null
          id?: string
          is_primary_signer?: boolean
          name: string
          phone?: string | null
          role?: string | null
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          email?: string | null
          id?: string
          is_primary_signer?: boolean
          name?: string
          phone?: string | null
          role?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "commercial_client_contacts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "commercial_clients"
            referencedColumns: ["id"]
          },
        ]
      }
      commercial_clients: {
        Row: {
          address: string | null
          city: string | null
          company_name: string
          contact_name: string | null
          country: string | null
          created_at: string
          created_by: string | null
          email: string | null
          id: string
          legal_name: string | null
          nif: string | null
          notes: string | null
          phone: string | null
          state: string | null
          status: Database["public"]["Enums"]["commercial_client_status"]
          tax_id_kind: string | null
          updated_at: string
          website: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          city?: string | null
          company_name: string
          contact_name?: string | null
          country?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          legal_name?: string | null
          nif?: string | null
          notes?: string | null
          phone?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["commercial_client_status"]
          tax_id_kind?: string | null
          updated_at?: string
          website?: string | null
        }
        Update: {
          address?: string | null
          city?: string | null
          company_name?: string
          contact_name?: string | null
          country?: string | null
          created_at?: string
          created_by?: string | null
          email?: string | null
          id?: string
          legal_name?: string | null
          nif?: string | null
          notes?: string | null
          phone?: string | null
          state?: string | null
          status?: Database["public"]["Enums"]["commercial_client_status"]
          tax_id_kind?: string | null
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      companies: {
        Row: {
          billing_addons_monthly: number
          billing_base_monthly: number
          billing_country: string
          billing_currency: string
          billing_cycle: string
          billing_discount_kind: string
          billing_discount_target: string
          billing_discount_value: number
          billing_monthly_discount_kind: string
          billing_monthly_discount_value: number
          billing_notes: string | null
          billing_plan: string
          billing_setup_fee: number
          billing_trial_ends_at: string | null
          business_vertical: string
          country: string
          created_at: string
          created_by: string | null
          currency: string
          default_fixed_rate: number | null
          default_hourly_rate: number | null
          default_monthly_rate: number | null
          email_from_name: string | null
          employee_limit: number | null
          enabled_modules: string[]
          id: string
          language: string
          logo_url: string | null
          name: string
          primary_color: string | null
          slug: string
          status: Database["public"]["Enums"]["company_status"]
          timezone: string
          updated_at: string
          user_limit: number | null
        }
        ComputedFields: never
        Insert: {
          billing_addons_monthly?: number
          billing_base_monthly?: number
          billing_country?: string
          billing_currency?: string
          billing_cycle?: string
          billing_discount_kind?: string
          billing_discount_target?: string
          billing_discount_value?: number
          billing_monthly_discount_kind?: string
          billing_monthly_discount_value?: number
          billing_notes?: string | null
          billing_plan?: string
          billing_setup_fee?: number
          billing_trial_ends_at?: string | null
          business_vertical?: string
          country?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          default_fixed_rate?: number | null
          default_hourly_rate?: number | null
          default_monthly_rate?: number | null
          email_from_name?: string | null
          employee_limit?: number | null
          enabled_modules?: string[]
          id?: string
          language?: string
          logo_url?: string | null
          name: string
          primary_color?: string | null
          slug: string
          status?: Database["public"]["Enums"]["company_status"]
          timezone?: string
          updated_at?: string
          user_limit?: number | null
        }
        Update: {
          billing_addons_monthly?: number
          billing_base_monthly?: number
          billing_country?: string
          billing_currency?: string
          billing_cycle?: string
          billing_discount_kind?: string
          billing_discount_target?: string
          billing_discount_value?: number
          billing_monthly_discount_kind?: string
          billing_monthly_discount_value?: number
          billing_notes?: string | null
          billing_plan?: string
          billing_setup_fee?: number
          billing_trial_ends_at?: string | null
          business_vertical?: string
          country?: string
          created_at?: string
          created_by?: string | null
          currency?: string
          default_fixed_rate?: number | null
          default_hourly_rate?: number | null
          default_monthly_rate?: number | null
          email_from_name?: string | null
          employee_limit?: number | null
          enabled_modules?: string[]
          id?: string
          language?: string
          logo_url?: string | null
          name?: string
          primary_color?: string | null
          slug?: string
          status?: Database["public"]["Enums"]["company_status"]
          timezone?: string
          updated_at?: string
          user_limit?: number | null
        }
        Relationships: []
      }
      company_hr_settings: {
        Row: {
          billing_active: boolean
          company_id: string
          default_daily_rate: number
          default_fixed_rate: number
          default_hour_rate: number
          default_mixed_base_fixed: number
          default_mixed_extra_hour_rate: number
          default_mixed_included_minutes: number
          default_monthly_rate: number
          default_punch_mode: Database["public"]["Enums"]["punch_mode"]
          default_support_manager_id: string | null
          employee_approver_kind: Database["public"]["Enums"]["employee_approver_kind"]
          employee_approver_user_id: string | null
          geo_default_radius_m: number
          geo_no_location_policy_start: Database["public"]["Enums"]["geo_policy"]
          geo_no_location_policy_stop: Database["public"]["Enums"]["geo_policy"]
          geo_out_of_range_policy_start: Database["public"]["Enums"]["geo_policy"]
          geo_out_of_range_policy_stop: Database["public"]["Enums"]["geo_policy"]
          geo_photo_start_enabled: boolean
          geo_photo_stop_enabled: boolean
          geo_policy_version: number
          geo_required_start: boolean
          geo_required_stop: boolean
          manager_approver_kind: Database["public"]["Enums"]["manager_approver_kind"]
          manager_approver_user_id: string | null
          offline_punch_enabled: boolean
          offline_punch_max_hours: number
          overtime_multiplier: number
          overtime_threshold_minutes: number
          termination_grace_days: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          billing_active?: boolean
          company_id: string
          default_daily_rate?: number
          default_fixed_rate?: number
          default_hour_rate?: number
          default_mixed_base_fixed?: number
          default_mixed_extra_hour_rate?: number
          default_mixed_included_minutes?: number
          default_monthly_rate?: number
          default_punch_mode?: Database["public"]["Enums"]["punch_mode"]
          default_support_manager_id?: string | null
          employee_approver_kind?: Database["public"]["Enums"]["employee_approver_kind"]
          employee_approver_user_id?: string | null
          geo_default_radius_m?: number
          geo_no_location_policy_start?: Database["public"]["Enums"]["geo_policy"]
          geo_no_location_policy_stop?: Database["public"]["Enums"]["geo_policy"]
          geo_out_of_range_policy_start?: Database["public"]["Enums"]["geo_policy"]
          geo_out_of_range_policy_stop?: Database["public"]["Enums"]["geo_policy"]
          geo_photo_start_enabled?: boolean
          geo_photo_stop_enabled?: boolean
          geo_policy_version?: number
          geo_required_start?: boolean
          geo_required_stop?: boolean
          manager_approver_kind?: Database["public"]["Enums"]["manager_approver_kind"]
          manager_approver_user_id?: string | null
          offline_punch_enabled?: boolean
          offline_punch_max_hours?: number
          overtime_multiplier?: number
          overtime_threshold_minutes?: number
          termination_grace_days?: number
          updated_at?: string
        }
        Update: {
          billing_active?: boolean
          company_id?: string
          default_daily_rate?: number
          default_fixed_rate?: number
          default_hour_rate?: number
          default_mixed_base_fixed?: number
          default_mixed_extra_hour_rate?: number
          default_mixed_included_minutes?: number
          default_monthly_rate?: number
          default_punch_mode?: Database["public"]["Enums"]["punch_mode"]
          default_support_manager_id?: string | null
          employee_approver_kind?: Database["public"]["Enums"]["employee_approver_kind"]
          employee_approver_user_id?: string | null
          geo_default_radius_m?: number
          geo_no_location_policy_start?: Database["public"]["Enums"]["geo_policy"]
          geo_no_location_policy_stop?: Database["public"]["Enums"]["geo_policy"]
          geo_out_of_range_policy_start?: Database["public"]["Enums"]["geo_policy"]
          geo_out_of_range_policy_stop?: Database["public"]["Enums"]["geo_policy"]
          geo_photo_start_enabled?: boolean
          geo_photo_stop_enabled?: boolean
          geo_policy_version?: number
          geo_required_start?: boolean
          geo_required_stop?: boolean
          manager_approver_kind?: Database["public"]["Enums"]["manager_approver_kind"]
          manager_approver_user_id?: string | null
          offline_punch_enabled?: boolean
          offline_punch_max_hours?: number
          overtime_multiplier?: number
          overtime_threshold_minutes?: number
          termination_grace_days?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_hr_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      company_units: {
        Row: {
          active: boolean
          address: string | null
          city: string | null
          code: string
          company_id: string
          country: string | null
          created_at: string
          email: string | null
          id: string
          legal_name: string | null
          max_discount_pct: number
          name: string
          phone: string | null
          postal_code: string | null
          tax_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string | null
          city?: string | null
          code: string
          company_id: string
          country?: string | null
          created_at?: string
          email?: string | null
          id?: string
          legal_name?: string | null
          max_discount_pct?: number
          name: string
          phone?: string | null
          postal_code?: string | null
          tax_id?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          address?: string | null
          city?: string | null
          code?: string
          company_id?: string
          country?: string | null
          created_at?: string
          email?: string | null
          id?: string
          legal_name?: string | null
          max_discount_pct?: number
          name?: string
          phone?: string | null
          postal_code?: string | null
          tax_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "company_units_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_audit_events: {
        Row: {
          actor_id: string | null
          contract_id: string
          created_at: string
          event_type: string
          id: string
          metadata: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          contract_id: string
          created_at?: string
          event_type: string
          id?: string
          metadata?: NonNullable<Json>
        }
        Update: {
          actor_id?: string | null
          contract_id?: string
          created_at?: string
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "contract_audit_events_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_services: {
        Row: {
          config: NonNullable<Json>
          contract_id: string
          created_at: string
          id: string
          service: Database["public"]["Enums"]["contract_service"]
        }
        ComputedFields: never
        Insert: {
          config?: NonNullable<Json>
          contract_id: string
          created_at?: string
          id?: string
          service: Database["public"]["Enums"]["contract_service"]
        }
        Update: {
          config?: NonNullable<Json>
          contract_id?: string
          created_at?: string
          id?: string
          service?: Database["public"]["Enums"]["contract_service"]
        }
        Relationships: [
          {
            foreignKeyName: "contract_services_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      contract_templates: {
        Row: {
          body: string | null
          category: string | null
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean
          name: string
          pdf_path: string | null
          placeholder_map: NonNullable<Json>
          status: string
          updated_at: string
          version: number
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          category?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
          pdf_path?: string | null
          placeholder_map?: NonNullable<Json>
          status?: string
          updated_at?: string
          version?: number
        }
        Update: {
          body?: string | null
          category?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
          pdf_path?: string | null
          placeholder_map?: NonNullable<Json>
          status?: string
          updated_at?: string
          version?: number
        }
        Relationships: []
      }
      contract_workflow: {
        Row: {
          assigned_to: string | null
          completed_at: string | null
          contract_id: string
          created_at: string
          due_at: string | null
          id: string
          notes: string | null
          status: Database["public"]["Enums"]["workflow_step_status"]
          step: Database["public"]["Enums"]["workflow_step"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          completed_at?: string | null
          contract_id: string
          created_at?: string
          due_at?: string | null
          id?: string
          notes?: string | null
          status?: Database["public"]["Enums"]["workflow_step_status"]
          step: Database["public"]["Enums"]["workflow_step"]
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          completed_at?: string | null
          contract_id?: string
          created_at?: string
          due_at?: string | null
          id?: string
          notes?: string | null
          status?: Database["public"]["Enums"]["workflow_step_status"]
          step?: Database["public"]["Enums"]["workflow_step"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contract_workflow_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      contracts: {
        Row: {
          auto_renew: boolean
          billing_cycle: string
          client_id: string
          contract_data: NonNullable<Json>
          created_at: string
          created_by: string | null
          credits_limit: number
          end_date: string | null
          id: string
          jurisdiction: string | null
          monthly_fee: number
          notes: string | null
          notice_days: number
          pdf_path: string | null
          plan_name: string
          promo_fee: number | null
          promo_months: number
          rendered_body: string | null
          sign_expires_at: string | null
          sign_token: string | null
          signature_hash: string | null
          signed_at: string | null
          signed_ip: unknown
          signed_user_agent: string | null
          signer_name: string | null
          start_date: string
          status: Database["public"]["Enums"]["contract_status"]
          template_id: string | null
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_renew?: boolean
          billing_cycle?: string
          client_id: string
          contract_data?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          credits_limit?: number
          end_date?: string | null
          id?: string
          jurisdiction?: string | null
          monthly_fee?: number
          notes?: string | null
          notice_days?: number
          pdf_path?: string | null
          plan_name: string
          promo_fee?: number | null
          promo_months?: number
          rendered_body?: string | null
          sign_expires_at?: string | null
          sign_token?: string | null
          signature_hash?: string | null
          signed_at?: string | null
          signed_ip?: unknown
          signed_user_agent?: string | null
          signer_name?: string | null
          start_date?: string
          status?: Database["public"]["Enums"]["contract_status"]
          template_id?: string | null
          title?: string | null
          updated_at?: string
        }
        Update: {
          auto_renew?: boolean
          billing_cycle?: string
          client_id?: string
          contract_data?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          credits_limit?: number
          end_date?: string | null
          id?: string
          jurisdiction?: string | null
          monthly_fee?: number
          notes?: string | null
          notice_days?: number
          pdf_path?: string | null
          plan_name?: string
          promo_fee?: number | null
          promo_months?: number
          rendered_body?: string | null
          sign_expires_at?: string | null
          sign_token?: string | null
          signature_hash?: string | null
          signed_at?: string | null
          signed_ip?: unknown
          signed_user_agent?: string | null
          signer_name?: string | null
          start_date?: string
          status?: Database["public"]["Enums"]["contract_status"]
          template_id?: string | null
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "contracts_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "commercial_clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "contracts_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "contract_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      email_send_log: {
        Row: {
          company_id: string | null
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          provider: string | null
          recipient_email: string
          status: string
          template_name: string
          trigger_source: string | null
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          provider?: string | null
          recipient_email: string
          status: string
          template_name: string
          trigger_source?: string | null
        }
        Update: {
          company_id?: string | null
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          provider?: string | null
          recipient_email?: string
          status?: string
          template_name?: string
          trigger_source?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "email_send_log_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      employee_attachments: {
        Row: {
          category: string
          company_id: string
          created_at: string
          employee_action: string
          employee_status: string
          employee_visible: boolean
          file_name: string
          id: string
          mime_type: string | null
          notes: string | null
          profile_id: string
          signature_placement: Json | null
          signature_source: string | null
          signed_at: string | null
          signed_storage_path: string | null
          size_bytes: number | null
          storage_path: string
          updated_at: string
          uploaded_at: string
          uploaded_by: string | null
          viewed_at: string | null
        }
        ComputedFields: never
        Insert: {
          category: string
          company_id: string
          created_at?: string
          employee_action?: string
          employee_status?: string
          employee_visible?: boolean
          file_name: string
          id?: string
          mime_type?: string | null
          notes?: string | null
          profile_id: string
          signature_placement?: Json | null
          signature_source?: string | null
          signed_at?: string | null
          signed_storage_path?: string | null
          size_bytes?: number | null
          storage_path: string
          updated_at?: string
          uploaded_at?: string
          uploaded_by?: string | null
          viewed_at?: string | null
        }
        Update: {
          category?: string
          company_id?: string
          created_at?: string
          employee_action?: string
          employee_status?: string
          employee_visible?: boolean
          file_name?: string
          id?: string
          mime_type?: string | null
          notes?: string | null
          profile_id?: string
          signature_placement?: Json | null
          signature_source?: string | null
          signed_at?: string | null
          signed_storage_path?: string | null
          size_bytes?: number | null
          storage_path?: string
          updated_at?: string
          uploaded_at?: string
          uploaded_by?: string | null
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employee_attachments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_attachments_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_bank_change_requests: {
        Row: {
          company_id: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_reason: string | null
          iban: string
          id: string
          note: string | null
          status: string
          swift: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          iban: string
          id?: string
          note?: string | null
          status?: string
          swift?: string | null
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          iban?: string
          id?: string
          note?: string | null
          status?: string
          swift?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "employee_bank_change_requests_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_bank_change_requests_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_bank_change_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_document_alerts: {
        Row: {
          company_id: string
          doc_type: string
          expires_at: string
          id: string
          notified_at: string
          profile_id: string
          threshold_days: number
        }
        ComputedFields: never
        Insert: {
          company_id: string
          doc_type: string
          expires_at: string
          id?: string
          notified_at?: string
          profile_id: string
          threshold_days: number
        }
        Update: {
          company_id?: string
          doc_type?: string
          expires_at?: string
          id?: string
          notified_at?: string
          profile_id?: string
          threshold_days?: number
        }
        Relationships: [
          {
            foreignKeyName: "employee_document_alerts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_document_alerts_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_documents: {
        Row: {
          attachment_id: string | null
          cancel_reason: string | null
          cancelled_at: string | null
          company_id: string
          created_at: string
          created_by: string | null
          doc_label: string | null
          doc_type: string
          id: string
          notes: string | null
          number: string | null
          profile_id: string
          renewal_note: string | null
          renewal_requested_at: string | null
          renewal_requested_by: string | null
          source: string
          status: string
          submitted_at: string | null
          submitted_attachment_id: string | null
          submitted_note: string | null
          updated_at: string
          updated_by: string | null
          valid_from: string | null
          valid_until: string | null
        }
        ComputedFields: never
        Insert: {
          attachment_id?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          doc_label?: string | null
          doc_type: string
          id?: string
          notes?: string | null
          number?: string | null
          profile_id: string
          renewal_note?: string | null
          renewal_requested_at?: string | null
          renewal_requested_by?: string | null
          source?: string
          status?: string
          submitted_at?: string | null
          submitted_attachment_id?: string | null
          submitted_note?: string | null
          updated_at?: string
          updated_by?: string | null
          valid_from?: string | null
          valid_until?: string | null
        }
        Update: {
          attachment_id?: string | null
          cancel_reason?: string | null
          cancelled_at?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          doc_label?: string | null
          doc_type?: string
          id?: string
          notes?: string | null
          number?: string | null
          profile_id?: string
          renewal_note?: string | null
          renewal_requested_at?: string | null
          renewal_requested_by?: string | null
          source?: string
          status?: string
          submitted_at?: string | null
          submitted_attachment_id?: string | null
          submitted_note?: string | null
          updated_at?: string
          updated_by?: string | null
          valid_from?: string | null
          valid_until?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "employee_documents_attachment_id_fkey"
            columns: ["attachment_id"]
            isOneToOne: false
            referencedRelation: "employee_attachments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_documents_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_documents_submitted_attachment_id_fkey"
            columns: ["submitted_attachment_id"]
            isOneToOne: false
            referencedRelation: "employee_attachments"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_expenses: {
        Row: {
          amount: number
          attachment_mime: string | null
          attachment_path: string | null
          attachment_size: number | null
          company_id: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_reason: string | null
          expense_date: string
          id: string
          notes: string | null
          paid_at: string | null
          paid_by: string | null
          payment_status: string | null
          payroll_included_at: string | null
          payroll_included_by: string | null
          payroll_month: number | null
          payroll_year: number | null
          reason: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          attachment_mime?: string | null
          attachment_path?: string | null
          attachment_size?: number | null
          company_id: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          expense_date: string
          id?: string
          notes?: string | null
          paid_at?: string | null
          paid_by?: string | null
          payment_status?: string | null
          payroll_included_at?: string | null
          payroll_included_by?: string | null
          payroll_month?: number | null
          payroll_year?: number | null
          reason: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          amount?: number
          attachment_mime?: string | null
          attachment_path?: string | null
          attachment_size?: number | null
          company_id?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          expense_date?: string
          id?: string
          notes?: string | null
          paid_at?: string | null
          paid_by?: string | null
          payment_status?: string | null
          payroll_included_at?: string | null
          payroll_included_by?: string | null
          payroll_month?: number | null
          payroll_year?: number | null
          reason?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "employee_expenses_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      employee_notes: {
        Row: {
          body: string
          company_id: string
          created_at: string
          created_by: string
          created_by_name: string | null
          id: string
          profile_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          company_id: string
          created_at?: string
          created_by?: string
          created_by_name?: string | null
          id?: string
          profile_id: string
          updated_at?: string
        }
        Update: {
          body?: string
          company_id?: string
          created_at?: string
          created_by?: string
          created_by_name?: string | null
          id?: string
          profile_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "employee_notes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "employee_notes_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      extra_work_days: {
        Row: {
          company_id: string
          ends_at: string
          extra_work_id: string
          id: string
          starts_at: string
          task_group_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          ends_at: string
          extra_work_id: string
          id?: string
          starts_at: string
          task_group_id?: string
        }
        Update: {
          company_id?: string
          ends_at?: string
          extra_work_id?: string
          id?: string
          starts_at?: string
          task_group_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "extra_work_days_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extra_work_days_extra_work_id_fkey"
            columns: ["extra_work_id"]
            isOneToOne: false
            referencedRelation: "extra_works"
            referencedColumns: ["id"]
          },
        ]
      }
      extra_work_eligible: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "extra_work_eligible_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extra_work_eligible_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extra_work_eligible_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      extra_work_invites: {
        Row: {
          company_id: string
          extra_work_id: string
          id: string
          invited_at: string
          invited_by: string | null
          responded_at: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          extra_work_id: string
          id?: string
          invited_at?: string
          invited_by?: string | null
          responded_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          company_id?: string
          extra_work_id?: string
          id?: string
          invited_at?: string
          invited_by?: string | null
          responded_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "extra_work_invites_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extra_work_invites_extra_work_id_fkey"
            columns: ["extra_work_id"]
            isOneToOne: false
            referencedRelation: "extra_works"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extra_work_invites_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extra_work_invites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      extra_work_tasks: {
        Row: {
          company_id: string
          created_at: string
          extra_work_day_id: string
          invite_id: string
          task_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          extra_work_day_id: string
          invite_id: string
          task_id?: string | null
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          extra_work_day_id?: string
          invite_id?: string
          task_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "extra_work_tasks_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extra_work_tasks_extra_work_day_id_fkey"
            columns: ["extra_work_day_id"]
            isOneToOne: false
            referencedRelation: "extra_work_days"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extra_work_tasks_invite_id_fkey"
            columns: ["invite_id"]
            isOneToOne: false
            referencedRelation: "extra_work_invites"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extra_work_tasks_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extra_work_tasks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      extra_works: {
        Row: {
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          client_id: string | null
          company_id: string
          created_at: string
          created_by: string
          description: string | null
          id: string
          slots: number
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          client_id?: string | null
          company_id: string
          created_at?: string
          created_by: string
          description?: string | null
          id?: string
          slots: number
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          client_id?: string | null
          company_id?: string
          created_at?: string
          created_by?: string
          description?: string | null
          id?: string
          slots?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "extra_works_cancelled_by_fkey"
            columns: ["cancelled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extra_works_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extra_works_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "extra_works_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_audit: {
        Row: {
          actor_id: string | null
          company_id: string
          created_at: string
          field: string
          id: string
          new_value: Json | null
          old_value: Json | null
          reason: string
          scope: string
          scope_id: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          company_id: string
          created_at?: string
          field: string
          id?: string
          new_value?: Json | null
          old_value?: Json | null
          reason: string
          scope: string
          scope_id?: string | null
        }
        Update: {
          actor_id?: string | null
          company_id?: string
          created_at?: string
          field?: string
          id?: string
          new_value?: Json | null
          old_value?: Json | null
          reason?: string
          scope?: string
          scope_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "financial_audit_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      fuel_card_users: {
        Row: {
          card_id: string
          company_id: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          company_id: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          card_id?: string
          company_id?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fuel_card_users_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "fuel_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      fuel_card_vehicles: {
        Row: {
          card_id: string
          company_id: string
          created_at: string
          id: string
          vehicle_id: string
        }
        ComputedFields: never
        Insert: {
          card_id: string
          company_id: string
          created_at?: string
          id?: string
          vehicle_id: string
        }
        Update: {
          card_id?: string
          company_id?: string
          created_at?: string
          id?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fuel_card_vehicles_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "fuel_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fuel_card_vehicles_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      fuel_cards: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          label: string | null
          number: string
          photo_path: string | null
          status: Database["public"]["Enums"]["fuel_card_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          label?: string | null
          number: string
          photo_path?: string | null
          status?: Database["public"]["Enums"]["fuel_card_status"]
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          label?: string | null
          number?: string
          photo_path?: string | null
          status?: Database["public"]["Enums"]["fuel_card_status"]
          updated_at?: string
        }
        Relationships: []
      }
      fuel_records: {
        Row: {
          amount: number
          card_id: string | null
          company_id: string
          created_at: string
          driver_id: string
          id: string
          km: number
          liters: number
          note: string | null
          plate_photo_path: string | null
          price_per_liter: number | null
          pump_photo_path: string | null
          purpose: Database["public"]["Enums"]["fuel_purpose"]
          recorded_at: string
          vehicle_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          card_id?: string | null
          company_id: string
          created_at?: string
          driver_id: string
          id?: string
          km: number
          liters: number
          note?: string | null
          plate_photo_path?: string | null
          price_per_liter?: number | null
          pump_photo_path?: string | null
          purpose?: Database["public"]["Enums"]["fuel_purpose"]
          recorded_at?: string
          vehicle_id: string
        }
        Update: {
          amount?: number
          card_id?: string | null
          company_id?: string
          created_at?: string
          driver_id?: string
          id?: string
          km?: number
          liters?: number
          note?: string | null
          plate_photo_path?: string | null
          price_per_liter?: number | null
          pump_photo_path?: string | null
          purpose?: Database["public"]["Enums"]["fuel_purpose"]
          recorded_at?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fuel_records_card_id_fkey"
            columns: ["card_id"]
            isOneToOne: false
            referencedRelation: "fuel_cards"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fuel_records_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      invites: {
        Row: {
          accepted_at: string | null
          company_id: string
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string | null
          last_sent_at: string | null
          role: Database["public"]["Enums"]["app_role"]
          send_count: number
          status: Database["public"]["Enums"]["invite_status"]
          token: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          company_id: string
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          last_sent_at?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          send_count?: number
          status?: Database["public"]["Enums"]["invite_status"]
          token?: string
        }
        Update: {
          accepted_at?: string | null
          company_id?: string
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string | null
          last_sent_at?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          send_count?: number
          status?: Database["public"]["Enums"]["invite_status"]
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "invites_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      invoices: {
        Row: {
          amount: number
          contract_id: string
          created_at: string
          due_date: string
          id: string
          notes: string | null
          paid_at: string | null
          reference: string | null
          status: Database["public"]["Enums"]["invoice_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          contract_id: string
          created_at?: string
          due_date: string
          id?: string
          notes?: string | null
          paid_at?: string | null
          reference?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          updated_at?: string
        }
        Update: {
          amount?: number
          contract_id?: string
          created_at?: string
          due_date?: string
          id?: string
          notes?: string | null
          paid_at?: string | null
          reference?: string | null
          status?: Database["public"]["Enums"]["invoice_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_contract_id_fkey"
            columns: ["contract_id"]
            isOneToOne: false
            referencedRelation: "contracts"
            referencedColumns: ["id"]
          },
        ]
      }
      msg_automations: {
        Row: {
          clicks_count: number
          company_id: string
          created_at: string
          deleted_at: string | null
          folder: string | null
          id: string
          kind: string
          name: string
          runs_count: number
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          clicks_count?: number
          company_id: string
          created_at?: string
          deleted_at?: string | null
          folder?: string | null
          id?: string
          kind?: string
          name: string
          runs_count?: number
          status?: string
          updated_at?: string
        }
        Update: {
          clicks_count?: number
          company_id?: string
          created_at?: string
          deleted_at?: string | null
          folder?: string | null
          id?: string
          kind?: string
          name?: string
          runs_count?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "msg_automations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      msg_channels: {
        Row: {
          company_id: string
          created_at: string
          external_id: string | null
          id: string
          name: string
          settings: NonNullable<Json>
          status: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          external_id?: string | null
          id?: string
          name: string
          settings?: NonNullable<Json>
          status?: string
          type: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          external_id?: string | null
          id?: string
          name?: string
          settings?: NonNullable<Json>
          status?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "msg_channels_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      msg_contact_channels: {
        Row: {
          channel_id: string
          company_id: string
          contact_id: string
          created_at: string
          external_user_id: string
          id: string
          updated_at: string
          window_expires_at: string | null
        }
        ComputedFields: never
        Insert: {
          channel_id: string
          company_id: string
          contact_id: string
          created_at?: string
          external_user_id: string
          id?: string
          updated_at?: string
          window_expires_at?: string | null
        }
        Update: {
          channel_id?: string
          company_id?: string
          contact_id?: string
          created_at?: string
          external_user_id?: string
          id?: string
          updated_at?: string
          window_expires_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "msg_contact_channels_company_id_channel_id_fkey"
            columns: ["company_id", "channel_id"]
            isOneToOne: false
            referencedRelation: "msg_channels"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "msg_contact_channels_company_id_contact_id_fkey"
            columns: ["company_id", "contact_id"]
            isOneToOne: false
            referencedRelation: "msg_contacts"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "msg_contact_channels_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      msg_contact_tags: {
        Row: {
          company_id: string
          contact_id: string
          created_at: string
          tag_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          contact_id: string
          created_at?: string
          tag_id: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          contact_id?: string
          created_at?: string
          tag_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "msg_contact_tags_company_id_contact_id_fkey"
            columns: ["company_id", "contact_id"]
            isOneToOne: false
            referencedRelation: "msg_contacts"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "msg_contact_tags_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "msg_contact_tags_company_id_tag_id_fkey"
            columns: ["company_id", "tag_id"]
            isOneToOne: false
            referencedRelation: "msg_tags"
            referencedColumns: ["company_id", "id"]
          },
        ]
      }
      msg_contacts: {
        Row: {
          avatar_url: string | null
          company_id: string
          created_at: string
          email: string | null
          id: string
          last_interaction_at: string | null
          name: string
          opted_in: boolean
          phone: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          company_id: string
          created_at?: string
          email?: string | null
          id?: string
          last_interaction_at?: string | null
          name: string
          opted_in?: boolean
          phone?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          company_id?: string
          created_at?: string
          email?: string | null
          id?: string
          last_interaction_at?: string | null
          name?: string
          opted_in?: boolean
          phone?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "msg_contacts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      msg_conversations: {
        Row: {
          assigned_to: string | null
          automations_paused_until: string | null
          channel_id: string
          company_id: string
          contact_id: string
          created_at: string
          id: string
          status: string
          unread: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          automations_paused_until?: string | null
          channel_id: string
          company_id: string
          contact_id: string
          created_at?: string
          id?: string
          status?: string
          unread?: boolean
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          automations_paused_until?: string | null
          channel_id?: string
          company_id?: string
          contact_id?: string
          created_at?: string
          id?: string
          status?: string
          unread?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "msg_conversations_company_id_channel_id_fkey"
            columns: ["company_id", "channel_id"]
            isOneToOne: false
            referencedRelation: "msg_channels"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "msg_conversations_company_id_contact_id_fkey"
            columns: ["company_id", "contact_id"]
            isOneToOne: false
            referencedRelation: "msg_contacts"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "msg_conversations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      msg_custom_fields: {
        Row: {
          archived_at: string | null
          company_id: string
          created_at: string
          id: string
          name: string
          scope: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          company_id: string
          created_at?: string
          id?: string
          name: string
          scope?: string
          type?: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          company_id?: string
          created_at?: string
          id?: string
          name?: string
          scope?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "msg_custom_fields_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      msg_edges: {
        Row: {
          automation_id: string
          company_id: string
          created_at: string
          from_node_id: string
          from_port: string | null
          id: string
          to_node_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          automation_id: string
          company_id: string
          created_at?: string
          from_node_id: string
          from_port?: string | null
          id?: string
          to_node_id: string
          updated_at?: string
        }
        Update: {
          automation_id?: string
          company_id?: string
          created_at?: string
          from_node_id?: string
          from_port?: string | null
          id?: string
          to_node_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "msg_edges_company_id_automation_id_fkey"
            columns: ["company_id", "automation_id"]
            isOneToOne: false
            referencedRelation: "msg_automations"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "msg_edges_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "msg_edges_company_id_from_node_id_fkey"
            columns: ["company_id", "from_node_id"]
            isOneToOne: false
            referencedRelation: "msg_nodes"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "msg_edges_company_id_to_node_id_fkey"
            columns: ["company_id", "to_node_id"]
            isOneToOne: false
            referencedRelation: "msg_nodes"
            referencedColumns: ["company_id", "id"]
          },
        ]
      }
      msg_executions: {
        Row: {
          automation_id: string
          company_id: string
          contact_id: string | null
          created_at: string
          current_node_id: string | null
          id: string
          started_at: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          automation_id: string
          company_id: string
          contact_id?: string | null
          created_at?: string
          current_node_id?: string | null
          id?: string
          started_at?: string
          status?: string
          updated_at?: string
        }
        Update: {
          automation_id?: string
          company_id?: string
          contact_id?: string | null
          created_at?: string
          current_node_id?: string | null
          id?: string
          started_at?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "msg_executions_company_id_automation_id_fkey"
            columns: ["company_id", "automation_id"]
            isOneToOne: false
            referencedRelation: "msg_automations"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "msg_executions_company_id_contact_id_fkey"
            columns: ["company_id", "contact_id"]
            isOneToOne: false
            referencedRelation: "msg_contacts"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "msg_executions_company_id_current_node_id_fkey"
            columns: ["company_id", "current_node_id"]
            isOneToOne: false
            referencedRelation: "msg_nodes"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "msg_executions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      msg_field_values: {
        Row: {
          company_id: string
          contact_id: string | null
          created_at: string
          field_id: string
          id: string
          updated_at: string
          value: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          contact_id?: string | null
          created_at?: string
          field_id: string
          id?: string
          updated_at?: string
          value?: string | null
        }
        Update: {
          company_id?: string
          contact_id?: string | null
          created_at?: string
          field_id?: string
          id?: string
          updated_at?: string
          value?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "msg_field_values_company_id_contact_id_fkey"
            columns: ["company_id", "contact_id"]
            isOneToOne: false
            referencedRelation: "msg_contacts"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "msg_field_values_company_id_field_id_fkey"
            columns: ["company_id", "field_id"]
            isOneToOne: false
            referencedRelation: "msg_custom_fields"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "msg_field_values_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      msg_messages: {
        Row: {
          company_id: string
          content: NonNullable<Json>
          conversation_id: string
          created_at: string
          direction: string
          id: string
          sender: string
          sent_at: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          content?: NonNullable<Json>
          conversation_id: string
          created_at?: string
          direction: string
          id?: string
          sender: string
          sent_at?: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          content?: NonNullable<Json>
          conversation_id?: string
          created_at?: string
          direction?: string
          id?: string
          sender?: string
          sent_at?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "msg_messages_company_id_conversation_id_fkey"
            columns: ["company_id", "conversation_id"]
            isOneToOne: false
            referencedRelation: "msg_conversations"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "msg_messages_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      msg_nodes: {
        Row: {
          automation_id: string
          company_id: string
          config: NonNullable<Json>
          created_at: string
          id: string
          position_x: number
          position_y: number
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          automation_id: string
          company_id: string
          config?: NonNullable<Json>
          created_at?: string
          id?: string
          position_x?: number
          position_y?: number
          type: string
          updated_at?: string
        }
        Update: {
          automation_id?: string
          company_id?: string
          config?: NonNullable<Json>
          created_at?: string
          id?: string
          position_x?: number
          position_y?: number
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "msg_nodes_company_id_automation_id_fkey"
            columns: ["company_id", "automation_id"]
            isOneToOne: false
            referencedRelation: "msg_automations"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "msg_nodes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      msg_tags: {
        Row: {
          archived_at: string | null
          company_id: string
          created_at: string
          folder: string | null
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          company_id: string
          created_at?: string
          folder?: string | null
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          company_id?: string
          created_at?: string
          folder?: string | null
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "msg_tags_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      msg_triggers: {
        Row: {
          automation_id: string
          company_id: string
          config: NonNullable<Json>
          created_at: string
          id: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          automation_id: string
          company_id: string
          config?: NonNullable<Json>
          created_at?: string
          id?: string
          type: string
          updated_at?: string
        }
        Update: {
          automation_id?: string
          company_id?: string
          config?: NonNullable<Json>
          created_at?: string
          id?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "msg_triggers_company_id_automation_id_fkey"
            columns: ["company_id", "automation_id"]
            isOneToOne: false
            referencedRelation: "msg_automations"
            referencedColumns: ["company_id", "id"]
          },
          {
            foreignKeyName: "msg_triggers_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          company_id: string
          created_at: string
          event: Database["public"]["Enums"]["notification_event"]
          forwarded_to: string | null
          group_key: string | null
          id: string
          metadata: NonNullable<Json>
          priority: Database["public"]["Enums"]["notification_priority"]
          read_at: string | null
          resolution_source: string | null
          resolved_at: string | null
          resolved_by: string | null
          state: Database["public"]["Enums"]["notification_state"]
          state_changed_at: string | null
          state_changed_by: string | null
          state_note: string | null
          task_id: string | null
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          company_id: string
          created_at?: string
          event: Database["public"]["Enums"]["notification_event"]
          forwarded_to?: string | null
          group_key?: string | null
          id?: string
          metadata?: NonNullable<Json>
          priority?: Database["public"]["Enums"]["notification_priority"]
          read_at?: string | null
          resolution_source?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          state?: Database["public"]["Enums"]["notification_state"]
          state_changed_at?: string | null
          state_changed_by?: string | null
          state_note?: string | null
          task_id?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          company_id?: string
          created_at?: string
          event?: Database["public"]["Enums"]["notification_event"]
          forwarded_to?: string | null
          group_key?: string | null
          id?: string
          metadata?: NonNullable<Json>
          priority?: Database["public"]["Enums"]["notification_priority"]
          read_at?: string | null
          resolution_source?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          state?: Database["public"]["Enums"]["notification_state"]
          state_changed_at?: string | null
          state_changed_by?: string | null
          state_note?: string | null
          task_id?: string | null
          title?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_adjustments: {
        Row: {
          amount: number
          company_id: string
          created_at: string
          created_by: string
          employee_id: string
          id: string
          kind: string
          origin_label: string | null
          reason: string
          target_month: number
          target_year: number
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          company_id: string
          created_at?: string
          created_by: string
          employee_id: string
          id?: string
          kind: string
          origin_label?: string | null
          reason: string
          target_month: number
          target_year: number
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          amount?: number
          company_id?: string
          created_at?: string
          created_by?: string
          employee_id?: string
          id?: string
          kind?: string
          origin_label?: string | null
          reason?: string
          target_month?: number
          target_year?: number
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payroll_adjustments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_adjustments_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_audit: {
        Row: {
          action: string
          actor_id: string | null
          company_id: string
          created_at: string
          details: NonNullable<Json>
          employee_id: string | null
          entity_id: string | null
          id: string
          period_month: number | null
          period_year: number | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          company_id: string
          created_at?: string
          details?: NonNullable<Json>
          employee_id?: string | null
          entity_id?: string | null
          id?: string
          period_month?: number | null
          period_year?: number | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          company_id?: string
          created_at?: string
          details?: NonNullable<Json>
          employee_id?: string | null
          entity_id?: string | null
          id?: string
          period_month?: number | null
          period_year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "payroll_audit_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      payroll_employee_months: {
        Row: {
          advance_amount: number
          company_id: string
          created_at: string
          employee_id: string
          id: string
          notes: string | null
          period_month: number
          period_year: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          advance_amount?: number
          company_id: string
          created_at?: string
          employee_id: string
          id?: string
          notes?: string | null
          period_month: number
          period_year: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          advance_amount?: number
          company_id?: string
          created_at?: string
          employee_id?: string
          id?: string
          notes?: string | null
          period_month?: number
          period_year?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "payroll_employee_months_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payroll_employee_months_employee_id_fkey"
            columns: ["employee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      payslip_email_events: {
        Row: {
          company_id: string
          created_at: string
          detail: NonNullable<Json>
          event: string
          id: string
          payslip_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          detail?: NonNullable<Json>
          event: string
          id?: string
          payslip_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          detail?: NonNullable<Json>
          event?: string
          id?: string
          payslip_id?: string
        }
        Relationships: []
      }
      payslips: {
        Row: {
          company_id: string
          created_at: string
          email_delivery_status: string | null
          email_error: string | null
          email_opened_at: string | null
          email_sent_at: string | null
          email_to: string | null
          employee_name_detected: string | null
          gross_amount: number | null
          id: string
          mime_type: string
          net_amount: number | null
          original_filename: string
          parse_confidence: number | null
          parse_raw: NonNullable<Json>
          period_month: number | null
          period_year: number | null
          size_bytes: number | null
          status: Database["public"]["Enums"]["payslip_status"]
          storage_path: string
          updated_at: string
          uploaded_by: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          email_delivery_status?: string | null
          email_error?: string | null
          email_opened_at?: string | null
          email_sent_at?: string | null
          email_to?: string | null
          employee_name_detected?: string | null
          gross_amount?: number | null
          id?: string
          mime_type?: string
          net_amount?: number | null
          original_filename: string
          parse_confidence?: number | null
          parse_raw?: NonNullable<Json>
          period_month?: number | null
          period_year?: number | null
          size_bytes?: number | null
          status?: Database["public"]["Enums"]["payslip_status"]
          storage_path: string
          updated_at?: string
          uploaded_by: string
          user_id?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          email_delivery_status?: string | null
          email_error?: string | null
          email_opened_at?: string | null
          email_sent_at?: string | null
          email_to?: string | null
          employee_name_detected?: string | null
          gross_amount?: number | null
          id?: string
          mime_type?: string
          net_amount?: number | null
          original_filename?: string
          parse_confidence?: number | null
          parse_raw?: NonNullable<Json>
          period_month?: number | null
          period_year?: number | null
          size_bytes?: number | null
          status?: Database["public"]["Enums"]["payslip_status"]
          storage_path?: string
          updated_at?: string
          uploaded_by?: string
          user_id?: string | null
        }
        Relationships: []
      }
      platform_settings: {
        Row: {
          created_at: string
          default_support_super_admin_id: string | null
          id: number
          support_email_notifications_enabled: boolean
          support_notification_email: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          default_support_super_admin_id?: string | null
          id: number
          support_email_notifications_enabled?: boolean
          support_notification_email?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          default_support_super_admin_id?: string | null
          id?: number
          support_email_notifications_enabled?: boolean
          support_notification_email?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          a1_expires_at: string | null
          a1_number: string | null
          access_authorized_until: string | null
          access_blocked_at: string | null
          address_be: string | null
          allowance_meal: number | null
          allowance_other: number | null
          allowance_rent: number | null
          allowance_transport: number | null
          avatar_url: string | null
          birth_date: string | null
          company_id_primary: string | null
          contract_renewal_date: string | null
          contract_type: string | null
          created_at: string
          current_company_id: string | null
          dependents_count: number | null
          driver_license_expires_at: string | null
          driver_license_number: string | null
          first_name: string | null
          full_name: string | null
          health_card_expires_at: string | null
          health_card_number: string | null
          hire_date: string | null
          iban: string | null
          id: string
          initials_url: string | null
          is_active: boolean
          job_title: string | null
          last_name: string | null
          leave_note: string | null
          leave_start: string | null
          leave_type: string | null
          leave_until: string | null
          main_doc_expires_at: string | null
          main_doc_number: string | null
          main_doc_type: string | null
          manual_daily_rate: number | null
          manual_fixed_rate: number | null
          manual_hour_rate: number | null
          manual_hourly_rate: number | null
          manual_mixed_base_fixed: number | null
          manual_mixed_extra_hour_rate: number | null
          manual_mixed_included_minutes: number | null
          manual_monthly_rate: number | null
          marital_status: string | null
          nationality: string | null
          occ_health_last_at: string | null
          occ_health_next_at: string | null
          official_address: string | null
          passport_expires_at: string | null
          passport_number: string | null
          pay_model: string
          pay_rate_source: string
          phone: string | null
          rate_day_be: number | null
          rate_day_foreign: number | null
          rate_hour_week: number | null
          rate_hour_weekend: number | null
          sector: string | null
          signature_url: string | null
          social_security_niss: string | null
          status: string | null
          supervisor_id: string | null
          swift: string | null
          tax_country: string | null
          tax_id_nif: string | null
          team: string | null
          team_number: number | null
          termination_date: string | null
          updated_at: string
          weekly_contracted_hours: number | null
          whatsapp: string | null
          work_location: string | null
        }
        ComputedFields: never
        Insert: {
          a1_expires_at?: string | null
          a1_number?: string | null
          access_authorized_until?: string | null
          access_blocked_at?: string | null
          address_be?: string | null
          allowance_meal?: number | null
          allowance_other?: number | null
          allowance_rent?: number | null
          allowance_transport?: number | null
          avatar_url?: string | null
          birth_date?: string | null
          company_id_primary?: string | null
          contract_renewal_date?: string | null
          contract_type?: string | null
          created_at?: string
          current_company_id?: string | null
          dependents_count?: number | null
          driver_license_expires_at?: string | null
          driver_license_number?: string | null
          first_name?: string | null
          full_name?: string | null
          health_card_expires_at?: string | null
          health_card_number?: string | null
          hire_date?: string | null
          iban?: string | null
          id: string
          initials_url?: string | null
          is_active?: boolean
          job_title?: string | null
          last_name?: string | null
          leave_note?: string | null
          leave_start?: string | null
          leave_type?: string | null
          leave_until?: string | null
          main_doc_expires_at?: string | null
          main_doc_number?: string | null
          main_doc_type?: string | null
          manual_daily_rate?: number | null
          manual_fixed_rate?: number | null
          manual_hour_rate?: number | null
          manual_hourly_rate?: number | null
          manual_mixed_base_fixed?: number | null
          manual_mixed_extra_hour_rate?: number | null
          manual_mixed_included_minutes?: number | null
          manual_monthly_rate?: number | null
          marital_status?: string | null
          nationality?: string | null
          occ_health_last_at?: string | null
          occ_health_next_at?: string | null
          official_address?: string | null
          passport_expires_at?: string | null
          passport_number?: string | null
          pay_model?: string
          pay_rate_source?: string
          phone?: string | null
          rate_day_be?: number | null
          rate_day_foreign?: number | null
          rate_hour_week?: number | null
          rate_hour_weekend?: number | null
          sector?: string | null
          signature_url?: string | null
          social_security_niss?: string | null
          status?: string | null
          supervisor_id?: string | null
          swift?: string | null
          tax_country?: string | null
          tax_id_nif?: string | null
          team?: string | null
          team_number?: number | null
          termination_date?: string | null
          updated_at?: string
          weekly_contracted_hours?: number | null
          whatsapp?: string | null
          work_location?: string | null
        }
        Update: {
          a1_expires_at?: string | null
          a1_number?: string | null
          access_authorized_until?: string | null
          access_blocked_at?: string | null
          address_be?: string | null
          allowance_meal?: number | null
          allowance_other?: number | null
          allowance_rent?: number | null
          allowance_transport?: number | null
          avatar_url?: string | null
          birth_date?: string | null
          company_id_primary?: string | null
          contract_renewal_date?: string | null
          contract_type?: string | null
          created_at?: string
          current_company_id?: string | null
          dependents_count?: number | null
          driver_license_expires_at?: string | null
          driver_license_number?: string | null
          first_name?: string | null
          full_name?: string | null
          health_card_expires_at?: string | null
          health_card_number?: string | null
          hire_date?: string | null
          iban?: string | null
          id?: string
          initials_url?: string | null
          is_active?: boolean
          job_title?: string | null
          last_name?: string | null
          leave_note?: string | null
          leave_start?: string | null
          leave_type?: string | null
          leave_until?: string | null
          main_doc_expires_at?: string | null
          main_doc_number?: string | null
          main_doc_type?: string | null
          manual_daily_rate?: number | null
          manual_fixed_rate?: number | null
          manual_hour_rate?: number | null
          manual_hourly_rate?: number | null
          manual_mixed_base_fixed?: number | null
          manual_mixed_extra_hour_rate?: number | null
          manual_mixed_included_minutes?: number | null
          manual_monthly_rate?: number | null
          marital_status?: string | null
          nationality?: string | null
          occ_health_last_at?: string | null
          occ_health_next_at?: string | null
          official_address?: string | null
          passport_expires_at?: string | null
          passport_number?: string | null
          pay_model?: string
          pay_rate_source?: string
          phone?: string | null
          rate_day_be?: number | null
          rate_day_foreign?: number | null
          rate_hour_week?: number | null
          rate_hour_weekend?: number | null
          sector?: string | null
          signature_url?: string | null
          social_security_niss?: string | null
          status?: string | null
          supervisor_id?: string | null
          swift?: string | null
          tax_country?: string | null
          tax_id_nif?: string | null
          team?: string | null
          team_number?: number | null
          termination_date?: string | null
          updated_at?: string
          weekly_contracted_hours?: number | null
          whatsapp?: string | null
          work_location?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "profiles_company_id_primary_fkey"
            columns: ["company_id_primary"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "profiles_current_company_id_fkey"
            columns: ["current_company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      recurrence_edit_undo: {
        Row: {
          actor_id: string | null
          company_id: string
          created_at: string
          expires_at: string
          id: string
          recurrence_after_updated_at: string | null
          recurrence_before: NonNullable<Json>
          recurrence_id: string
          tasks_deleted: NonNullable<Json>
          tasks_updated: NonNullable<Json>
          undone_at: string | null
          undone_by: string | null
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          company_id: string
          created_at?: string
          expires_at?: string
          id?: string
          recurrence_after_updated_at?: string | null
          recurrence_before: NonNullable<Json>
          recurrence_id: string
          tasks_deleted?: NonNullable<Json>
          tasks_updated?: NonNullable<Json>
          undone_at?: string | null
          undone_by?: string | null
        }
        Update: {
          actor_id?: string | null
          company_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          recurrence_after_updated_at?: string | null
          recurrence_before?: NonNullable<Json>
          recurrence_id?: string
          tasks_deleted?: NonNullable<Json>
          tasks_updated?: NonNullable<Json>
          undone_at?: string | null
          undone_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "recurrence_edit_undo_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_item_modifier_groups: {
        Row: {
          company_id: string
          group_id: string
          item_id: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          company_id: string
          group_id: string
          item_id: string
          sort_order?: number
        }
        Update: {
          company_id?: string
          group_id?: string
          item_id?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_item_modifier_groups_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_item_modifier_groups_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "restaurant_modifier_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_item_modifier_groups_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "restaurant_menu_items"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_item_sizes: {
        Row: {
          active: boolean
          company_id: string
          created_at: string
          id: string
          item_id: string
          name: string
          price: number
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          company_id: string
          created_at?: string
          id?: string
          item_id: string
          name: string
          price: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          company_id?: string
          created_at?: string
          id?: string
          item_id?: string
          name?: string
          price?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_item_sizes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_item_sizes_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "restaurant_menu_items"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_menu_categories: {
        Row: {
          active: boolean
          color: string | null
          company_id: string
          created_at: string
          id: string
          name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          color?: string | null
          company_id: string
          created_at?: string
          id?: string
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          color?: string | null
          company_id?: string
          created_at?: string
          id?: string
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_menu_categories_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_menu_items: {
        Row: {
          active: boolean
          allow_half: boolean
          category_id: string | null
          company_id: string
          created_at: string
          description: string | null
          id: string
          is_pizza: boolean
          name: string
          photo_path: string | null
          price: number
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          allow_half?: boolean
          category_id?: string | null
          company_id: string
          created_at?: string
          description?: string | null
          id?: string
          is_pizza?: boolean
          name: string
          photo_path?: string | null
          price?: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          allow_half?: boolean
          category_id?: string | null
          company_id?: string
          created_at?: string
          description?: string | null
          id?: string
          is_pizza?: boolean
          name?: string
          photo_path?: string | null
          price?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_menu_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "restaurant_menu_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_menu_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_modifier_groups: {
        Row: {
          active: boolean
          company_id: string
          created_at: string
          id: string
          max_select: number
          min_select: number
          name: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          company_id: string
          created_at?: string
          id?: string
          max_select?: number
          min_select?: number
          name: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          company_id?: string
          created_at?: string
          id?: string
          max_select?: number
          min_select?: number
          name?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_modifier_groups_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_modifier_options: {
        Row: {
          active: boolean
          company_id: string
          created_at: string
          group_id: string
          id: string
          name: string
          price_delta: number
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          company_id: string
          created_at?: string
          group_id: string
          id?: string
          name: string
          price_delta?: number
          sort_order?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          company_id?: string
          created_at?: string
          group_id?: string
          id?: string
          name?: string
          price_delta?: number
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_modifier_options_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_modifier_options_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "restaurant_modifier_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_order_counters: {
        Row: {
          company_id: string
          day: string
          last_number: number
        }
        ComputedFields: never
        Insert: {
          company_id: string
          day: string
          last_number?: number
        }
        Update: {
          company_id?: string
          day?: string
          last_number?: number
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_order_counters_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_order_events: {
        Row: {
          company_id: string
          created_at: string
          details: Json | null
          from_status: string | null
          id: string
          kind: string
          order_id: string
          to_status: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          details?: Json | null
          from_status?: string | null
          id?: string
          kind: string
          order_id: string
          to_status?: string | null
          user_id?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          details?: Json | null
          from_status?: string | null
          id?: string
          kind?: string
          order_id?: string
          to_status?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_order_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_order_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "restaurant_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_order_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_order_items: {
        Row: {
          company_id: string
          half_item_id: string | null
          half_name: string | null
          id: string
          item_id: string | null
          line_total: number
          modifiers: NonNullable<Json>
          name: string
          notes: string | null
          order_id: string
          position: number
          quantity: number
          size_name: string | null
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          company_id: string
          half_item_id?: string | null
          half_name?: string | null
          id?: string
          item_id?: string | null
          line_total: number
          modifiers?: NonNullable<Json>
          name: string
          notes?: string | null
          order_id: string
          position: number
          quantity: number
          size_name?: string | null
          unit_price: number
        }
        Update: {
          company_id?: string
          half_item_id?: string | null
          half_name?: string | null
          id?: string
          item_id?: string | null
          line_total?: number
          modifiers?: NonNullable<Json>
          name?: string
          notes?: string | null
          order_id?: string
          position?: number
          quantity?: number
          size_name?: string | null
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_order_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_order_items_half_item_id_fkey"
            columns: ["half_item_id"]
            isOneToOne: false
            referencedRelation: "restaurant_menu_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_order_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "restaurant_menu_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "restaurant_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_orders: {
        Row: {
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          change_amount: number | null
          channel: string
          company_id: string
          created_at: string
          created_by: string | null
          customer_name: string | null
          customer_phone: string | null
          day: string
          delivery_address: string | null
          delivery_fee: number
          discount: number
          half_price_rule: string
          id: string
          idempotency_key: string
          notes: string | null
          number: number
          paid_amount: number | null
          paid_at: string | null
          payment_method: string | null
          payment_status: string
          status: string
          subtotal: number
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          change_amount?: number | null
          channel: string
          company_id: string
          created_at?: string
          created_by?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          day: string
          delivery_address?: string | null
          delivery_fee?: number
          discount?: number
          half_price_rule: string
          id?: string
          idempotency_key: string
          notes?: string | null
          number: number
          paid_amount?: number | null
          paid_at?: string | null
          payment_method?: string | null
          payment_status?: string
          status?: string
          subtotal: number
          total: number
          updated_at?: string
        }
        Update: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          change_amount?: number | null
          channel?: string
          company_id?: string
          created_at?: string
          created_by?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          day?: string
          delivery_address?: string | null
          delivery_fee?: number
          discount?: number
          half_price_rule?: string
          id?: string
          idempotency_key?: string
          notes?: string | null
          number?: number
          paid_amount?: number | null
          paid_at?: string | null
          payment_method?: string | null
          payment_status?: string
          status?: string
          subtotal?: number
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_orders_cancelled_by_fkey"
            columns: ["cancelled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_orders_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "restaurant_orders_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      restaurant_settings: {
        Row: {
          company_id: string
          created_at: string
          half_price_rule: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          half_price_rule?: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          half_price_rule?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "restaurant_settings_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: true
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      retail_cash_movements: {
        Row: {
          amount: number
          company_id: string
          created_at: string
          id: string
          idempotency_key: string | null
          kind: string
          reason: string
          session_id: string
          unit_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          company_id: string
          created_at?: string
          id?: string
          idempotency_key?: string | null
          kind: string
          reason: string
          session_id: string
          unit_id: string
          user_id?: string | null
        }
        Update: {
          amount?: number
          company_id?: string
          created_at?: string
          id?: string
          idempotency_key?: string | null
          kind?: string
          reason?: string
          session_id?: string
          unit_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "retail_cash_movements_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retail_cash_movements_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "retail_cash_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retail_cash_movements_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "company_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retail_cash_movements_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      retail_cash_sessions: {
        Row: {
          closed_at: string | null
          closed_by: string | null
          company_id: string
          counted_cash: number | null
          created_at: string
          difference: number | null
          expected_cash: number | null
          id: string
          notes: string | null
          opened_at: string
          opened_by: string | null
          opening_amount: number
          status: string
          totals: Json | null
          unit_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          closed_by?: string | null
          company_id: string
          counted_cash?: number | null
          created_at?: string
          difference?: number | null
          expected_cash?: number | null
          id?: string
          notes?: string | null
          opened_at?: string
          opened_by?: string | null
          opening_amount: number
          status?: string
          totals?: Json | null
          unit_id: string
          updated_at?: string
        }
        Update: {
          closed_at?: string | null
          closed_by?: string | null
          company_id?: string
          counted_cash?: number | null
          created_at?: string
          difference?: number | null
          expected_cash?: number | null
          id?: string
          notes?: string | null
          opened_at?: string
          opened_by?: string | null
          opening_amount?: number
          status?: string
          totals?: Json | null
          unit_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "retail_cash_sessions_closed_by_fkey"
            columns: ["closed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retail_cash_sessions_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retail_cash_sessions_opened_by_fkey"
            columns: ["opened_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retail_cash_sessions_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "company_units"
            referencedColumns: ["id"]
          },
        ]
      }
      retail_product_categories: {
        Row: {
          active: boolean
          company_id: string
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          company_id: string
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          company_id?: string
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "retail_product_categories_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      retail_products: {
        Row: {
          active: boolean
          barcode: string | null
          category_id: string | null
          company_id: string
          cost: number | null
          created_at: string
          id: string
          name: string
          price: number
          sku: string | null
          unit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          barcode?: string | null
          category_id?: string | null
          company_id: string
          cost?: number | null
          created_at?: string
          id?: string
          name: string
          price?: number
          sku?: string | null
          unit?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          barcode?: string | null
          category_id?: string | null
          company_id?: string
          cost?: number | null
          created_at?: string
          id?: string
          name?: string
          price?: number
          sku?: string | null
          unit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "retail_products_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "retail_product_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retail_products_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      retail_sale_items: {
        Row: {
          company_id: string
          id: string
          line_total: number
          product_id: string
          product_name: string
          product_unit: string
          quantity: number
          sale_id: string
          unit_id: string
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          company_id: string
          id?: string
          line_total: number
          product_id: string
          product_name: string
          product_unit: string
          quantity: number
          sale_id: string
          unit_id: string
          unit_price: number
        }
        Update: {
          company_id?: string
          id?: string
          line_total?: number
          product_id?: string
          product_name?: string
          product_unit?: string
          quantity?: number
          sale_id?: string
          unit_id?: string
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "retail_sale_items_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retail_sale_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "retail_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retail_sale_items_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "retail_sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retail_sale_items_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "company_units"
            referencedColumns: ["id"]
          },
        ]
      }
      retail_sale_payments: {
        Row: {
          amount: number
          company_id: string
          id: string
          method: string
          sale_id: string
          unit_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          company_id: string
          id?: string
          method: string
          sale_id: string
          unit_id: string
        }
        Update: {
          amount?: number
          company_id?: string
          id?: string
          method?: string
          sale_id?: string
          unit_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "retail_sale_payments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retail_sale_payments_sale_id_fkey"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "retail_sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retail_sale_payments_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "company_units"
            referencedColumns: ["id"]
          },
        ]
      }
      retail_sales: {
        Row: {
          cancel_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          change_amount: number
          code: string
          company_id: string
          created_at: string
          customer_email: string | null
          customer_name: string | null
          customer_phone: string | null
          customer_tax_id: string | null
          discount: number
          id: string
          idempotency_key: string | null
          number: number
          paid_total: number
          seller_id: string | null
          session_id: string
          status: string
          subtotal: number
          total: number
          unit_id: string
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          change_amount?: number
          code: string
          company_id: string
          created_at?: string
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          customer_tax_id?: string | null
          discount?: number
          id?: string
          idempotency_key?: string | null
          number: number
          paid_total: number
          seller_id?: string | null
          session_id: string
          status?: string
          subtotal: number
          total: number
          unit_id: string
          updated_at?: string
          year: number
        }
        Update: {
          cancel_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          change_amount?: number
          code?: string
          company_id?: string
          created_at?: string
          customer_email?: string | null
          customer_name?: string | null
          customer_phone?: string | null
          customer_tax_id?: string | null
          discount?: number
          id?: string
          idempotency_key?: string | null
          number?: number
          paid_total?: number
          seller_id?: string | null
          session_id?: string
          status?: string
          subtotal?: number
          total?: number
          unit_id?: string
          updated_at?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "retail_sales_cancelled_by_fkey"
            columns: ["cancelled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retail_sales_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retail_sales_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retail_sales_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "retail_cash_sessions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retail_sales_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "company_units"
            referencedColumns: ["id"]
          },
        ]
      }
      retail_stock_balances: {
        Row: {
          company_id: string
          created_at: string
          id: string
          product_id: string
          quantity: number
          unit_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          product_id: string
          quantity?: number
          unit_id: string
          updated_at?: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          product_id?: string
          quantity?: number
          unit_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "retail_stock_balances_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retail_stock_balances_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "retail_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retail_stock_balances_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "company_units"
            referencedColumns: ["id"]
          },
        ]
      }
      retail_stock_movements: {
        Row: {
          balance_after: number | null
          company_id: string
          created_at: string
          id: string
          idempotency_key: string | null
          kind: string
          product_id: string
          quantity: number
          reason: string
          related_unit_id: string | null
          sale_id: string | null
          transfer_group_id: string | null
          unit_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          balance_after?: number | null
          company_id: string
          created_at?: string
          id?: string
          idempotency_key?: string | null
          kind: string
          product_id: string
          quantity: number
          reason: string
          related_unit_id?: string | null
          sale_id?: string | null
          transfer_group_id?: string | null
          unit_id: string
          user_id?: string | null
        }
        Update: {
          balance_after?: number | null
          company_id?: string
          created_at?: string
          id?: string
          idempotency_key?: string | null
          kind?: string
          product_id?: string
          quantity?: number
          reason?: string
          related_unit_id?: string | null
          sale_id?: string | null
          transfer_group_id?: string | null
          unit_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "retail_stock_movements_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retail_stock_movements_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "retail_products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retail_stock_movements_related_unit_id_fkey"
            columns: ["related_unit_id"]
            isOneToOne: false
            referencedRelation: "company_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retail_stock_movements_sale_fk"
            columns: ["sale_id"]
            isOneToOne: false
            referencedRelation: "retail_sales"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retail_stock_movements_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "company_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retail_stock_movements_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      retail_unit_counters: {
        Row: {
          last_number: number
          unit_id: string
          year: number
        }
        ComputedFields: never
        Insert: {
          last_number?: number
          unit_id: string
          year: number
        }
        Update: {
          last_number?: number
          unit_id?: string
          year?: number
        }
        Relationships: [
          {
            foreignKeyName: "retail_unit_counters_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "company_units"
            referencedColumns: ["id"]
          },
        ]
      }
      support_destinations: {
        Row: {
          code: string
          company_id: string | null
          created_at: string
          description: string
          icon: string
          is_active: boolean
          is_technical: boolean
          label: string
          sort_order: number
          target_role: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          company_id?: string | null
          created_at?: string
          description?: string
          icon?: string
          is_active?: boolean
          is_technical?: boolean
          label: string
          sort_order?: number
          target_role?: string | null
          updated_at?: string
        }
        Update: {
          code?: string
          company_id?: string | null
          created_at?: string
          description?: string
          icon?: string
          is_active?: boolean
          is_technical?: boolean
          label?: string
          sort_order?: number
          target_role?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_destinations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      support_ticket_affected: {
        Row: {
          company_id: string
          created_at: string
          id: string
          note: string | null
          ticket_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          note?: string | null
          ticket_id: string
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          note?: string | null
          ticket_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_affected_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_ticket_affected_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_ticket_attachments: {
        Row: {
          company_id: string
          created_at: string
          file_name: string
          id: string
          mime_type: string
          sha256_hex: string | null
          size_bytes: number
          storage_path: string
          ticket_id: string
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          file_name: string
          id?: string
          mime_type: string
          sha256_hex?: string | null
          size_bytes: number
          storage_path: string
          ticket_id: string
          uploaded_by: string
        }
        Update: {
          company_id?: string
          created_at?: string
          file_name?: string
          id?: string
          mime_type?: string
          sha256_hex?: string | null
          size_bytes?: number
          storage_path?: string
          ticket_id?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_attachments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_ticket_attachments_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_ticket_attachments_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      support_ticket_email_outbox: {
        Row: {
          attempts: number
          company_id: string
          created_at: string
          event_type: string
          id: string
          last_error: string | null
          payload: NonNullable<Json>
          recipient_email: string
          sent_at: string | null
          status: string
          ticket_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          company_id: string
          created_at?: string
          event_type?: string
          id?: string
          last_error?: string | null
          payload?: NonNullable<Json>
          recipient_email: string
          sent_at?: string | null
          status?: string
          ticket_id: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          company_id?: string
          created_at?: string
          event_type?: string
          id?: string
          last_error?: string | null
          payload?: NonNullable<Json>
          recipient_email?: string
          sent_at?: string | null
          status?: string
          ticket_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_email_outbox_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_ticket_email_outbox_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_ticket_events: {
        Row: {
          actor_user_id: string | null
          after_data: Json | null
          before_data: Json | null
          company_id: string
          created_at: string
          event_type: string
          id: string
          metadata: NonNullable<Json>
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          company_id: string
          created_at?: string
          event_type: string
          id?: string
          metadata?: NonNullable<Json>
          ticket_id: string
        }
        Update: {
          actor_user_id?: string | null
          after_data?: Json | null
          before_data?: Json | null
          company_id?: string
          created_at?: string
          event_type?: string
          id?: string
          metadata?: NonNullable<Json>
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_events_actor_user_id_fkey"
            columns: ["actor_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_ticket_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_ticket_events_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_ticket_links: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          note: string | null
          related_ticket_id: string
          relation: string
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          related_ticket_id: string
          relation?: string
          ticket_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          note?: string | null
          related_ticket_id?: string
          relation?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_links_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_ticket_links_related_ticket_id_fkey"
            columns: ["related_ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_ticket_links_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_ticket_messages: {
        Row: {
          author_user_id: string
          company_id: string
          created_at: string
          id: string
          is_internal: boolean
          message: string
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          author_user_id: string
          company_id: string
          created_at?: string
          id?: string
          is_internal?: boolean
          message: string
          ticket_id: string
        }
        Update: {
          author_user_id?: string
          company_id?: string
          created_at?: string
          id?: string
          is_internal?: boolean
          message?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_messages_author_user_id_fkey"
            columns: ["author_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_ticket_messages_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_ticket_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          archived_at: string | null
          archived_by: string | null
          assigned_user_id: string | null
          closed_at: string | null
          closed_by: string | null
          company_id: string
          created_at: string
          created_by_role: string | null
          current_owner_role: string
          description: string
          destination_code: string
          destination_type: string | null
          escalated_at: string | null
          escalated_by: string | null
          escalated_to_super_admin: boolean
          escalation_reason: string | null
          first_response_at: string | null
          id: string
          internal_resolution: string | null
          module: string | null
          norm_title: string | null
          page_url: string | null
          primary_ticket_id: string | null
          priority: Database["public"]["Enums"]["support_ticket_priority"]
          problem_action: string | null
          problem_entity: string | null
          problem_keywords: string[]
          requester_user_id: string
          resolved_at: string | null
          returned_to_manager_at: string | null
          returned_to_manager_by: string | null
          route: string | null
          search_norm: string | null
          status: Database["public"]["Enums"]["support_ticket_status"]
          support_level: string
          technical_context: NonNullable<Json>
          technical_summary: string | null
          ticket_number: string
          title: string
          type: Database["public"]["Enums"]["support_ticket_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          archived_by?: string | null
          assigned_user_id?: string | null
          closed_at?: string | null
          closed_by?: string | null
          company_id: string
          created_at?: string
          created_by_role?: string | null
          current_owner_role?: string
          description: string
          destination_code?: string
          destination_type?: string | null
          escalated_at?: string | null
          escalated_by?: string | null
          escalated_to_super_admin?: boolean
          escalation_reason?: string | null
          first_response_at?: string | null
          id?: string
          internal_resolution?: string | null
          module?: string | null
          norm_title?: string | null
          page_url?: string | null
          primary_ticket_id?: string | null
          priority?: Database["public"]["Enums"]["support_ticket_priority"]
          problem_action?: string | null
          problem_entity?: string | null
          problem_keywords?: string[]
          requester_user_id: string
          resolved_at?: string | null
          returned_to_manager_at?: string | null
          returned_to_manager_by?: string | null
          route?: string | null
          search_norm?: string | null
          status?: Database["public"]["Enums"]["support_ticket_status"]
          support_level?: string
          technical_context?: NonNullable<Json>
          technical_summary?: string | null
          ticket_number?: string
          title: string
          type?: Database["public"]["Enums"]["support_ticket_type"]
          updated_at?: string
        }
        Update: {
          archived_at?: string | null
          archived_by?: string | null
          assigned_user_id?: string | null
          closed_at?: string | null
          closed_by?: string | null
          company_id?: string
          created_at?: string
          created_by_role?: string | null
          current_owner_role?: string
          description?: string
          destination_code?: string
          destination_type?: string | null
          escalated_at?: string | null
          escalated_by?: string | null
          escalated_to_super_admin?: boolean
          escalation_reason?: string | null
          first_response_at?: string | null
          id?: string
          internal_resolution?: string | null
          module?: string | null
          norm_title?: string | null
          page_url?: string | null
          primary_ticket_id?: string | null
          priority?: Database["public"]["Enums"]["support_ticket_priority"]
          problem_action?: string | null
          problem_entity?: string | null
          problem_keywords?: string[]
          requester_user_id?: string
          resolved_at?: string | null
          returned_to_manager_at?: string | null
          returned_to_manager_by?: string | null
          route?: string | null
          search_norm?: string | null
          status?: Database["public"]["Enums"]["support_ticket_status"]
          support_level?: string
          technical_context?: NonNullable<Json>
          technical_summary?: string | null
          ticket_number?: string
          title?: string
          type?: Database["public"]["Enums"]["support_ticket_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_assigned_user_id_fkey"
            columns: ["assigned_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_tickets_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_tickets_destination_code_fkey"
            columns: ["destination_code"]
            isOneToOne: false
            referencedRelation: "support_destinations"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "support_tickets_escalated_by_fkey"
            columns: ["escalated_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_tickets_primary_ticket_id_fkey"
            columns: ["primary_ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_tickets_requester_user_id_fkey"
            columns: ["requester_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_tickets_returned_to_manager_by_fkey"
            columns: ["returned_to_manager_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      task_audit_events: {
        Row: {
          action_scope: string | null
          actor_role: string
          actor_user_id: string
          company_id: string
          created_at: string
          event: string
          id: string
          new_archived: boolean | null
          new_status: Database["public"]["Enums"]["task_status"] | null
          occurrence_date: string | null
          previous_archived: boolean | null
          previous_status: Database["public"]["Enums"]["task_status"] | null
          reason: string | null
          recurrence_id: string | null
          schedule_change_needs_reassignment: boolean | null
          schedule_change_requested_date: string | null
          schedule_change_requested_time: string | null
          schedule_change_suggested_employee_id: string | null
          schedule_change_suggested_employee_name: string | null
          task_id: string
        }
        ComputedFields: never
        Insert: {
          action_scope?: string | null
          actor_role: string
          actor_user_id: string
          company_id: string
          created_at?: string
          event: string
          id?: string
          new_archived?: boolean | null
          new_status?: Database["public"]["Enums"]["task_status"] | null
          occurrence_date?: string | null
          previous_archived?: boolean | null
          previous_status?: Database["public"]["Enums"]["task_status"] | null
          reason?: string | null
          recurrence_id?: string | null
          schedule_change_needs_reassignment?: boolean | null
          schedule_change_requested_date?: string | null
          schedule_change_requested_time?: string | null
          schedule_change_suggested_employee_id?: string | null
          schedule_change_suggested_employee_name?: string | null
          task_id: string
        }
        Update: {
          action_scope?: string | null
          actor_role?: string
          actor_user_id?: string
          company_id?: string
          created_at?: string
          event?: string
          id?: string
          new_archived?: boolean | null
          new_status?: Database["public"]["Enums"]["task_status"] | null
          occurrence_date?: string | null
          previous_archived?: boolean | null
          previous_status?: Database["public"]["Enums"]["task_status"] | null
          reason?: string | null
          recurrence_id?: string | null
          schedule_change_needs_reassignment?: boolean | null
          schedule_change_requested_date?: string | null
          schedule_change_requested_time?: string | null
          schedule_change_suggested_employee_id?: string | null
          schedule_change_suggested_employee_name?: string | null
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_audit_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_audit_events_schedule_change_suggested_employee_id_fkey"
            columns: ["schedule_change_suggested_employee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_audit_events_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_dedupe_audit: {
        Row: {
          batch: string
          created_at: string
          details: NonNullable<Json>
          entity: string
          entity_id: string
          id: string
          kind: string
        }
        ComputedFields: never
        Insert: {
          batch: string
          created_at?: string
          details?: NonNullable<Json>
          entity: string
          entity_id: string
          id?: string
          kind: string
        }
        Update: {
          batch?: string
          created_at?: string
          details?: NonNullable<Json>
          entity?: string
          entity_id?: string
          id?: string
          kind?: string
        }
        Relationships: []
      }
      task_delivery_reports: {
        Row: {
          after_paths: string[]
          answers: NonNullable<Json>
          before_paths: string[]
          company_id: string
          created_at: string
          created_by: string | null
          id: string
          language: string | null
          notes: string | null
          pdf_path: string | null
          report_number: number | null
          signature_path: string | null
          status: string
          submitted_at: string | null
          submitted_by: string | null
          supervisor_name: string | null
          task_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          after_paths?: string[]
          answers?: NonNullable<Json>
          before_paths?: string[]
          company_id: string
          created_at?: string
          created_by?: string | null
          id?: string
          language?: string | null
          notes?: string | null
          pdf_path?: string | null
          report_number?: number | null
          signature_path?: string | null
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          supervisor_name?: string | null
          task_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          after_paths?: string[]
          answers?: NonNullable<Json>
          before_paths?: string[]
          company_id?: string
          created_at?: string
          created_by?: string | null
          id?: string
          language?: string | null
          notes?: string | null
          pdf_path?: string | null
          report_number?: number | null
          signature_path?: string | null
          status?: string
          submitted_at?: string | null
          submitted_by?: string | null
          supervisor_name?: string | null
          task_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "task_delivery_reports_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_delivery_reports_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: true
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_documents: {
        Row: {
          company_id: string
          created_at: string
          id: string
          kind: Database["public"]["Enums"]["task_document_kind"]
          mime_type: string | null
          size_bytes: number | null
          storage_path: string
          task_id: string
          title: string
          uploaded_by: string | null
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["task_document_kind"]
          mime_type?: string | null
          size_bytes?: number | null
          storage_path: string
          task_id: string
          title: string
          uploaded_by?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["task_document_kind"]
          mime_type?: string | null
          size_bytes?: number | null
          storage_path?: string
          task_id?: string
          title?: string
          uploaded_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "task_documents_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_documents_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_manager_notes: {
        Row: {
          body: string
          company_id: string
          created_at: string
          created_by: string
          created_by_name: string | null
          id: string
          task_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          company_id: string
          created_at?: string
          created_by?: string
          created_by_name?: string | null
          id?: string
          task_id: string
          updated_at?: string
        }
        Update: {
          body?: string
          company_id?: string
          created_at?: string
          created_by?: string
          created_by_name?: string | null
          id?: string
          task_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_manager_notes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_manager_notes_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      task_recurrences: {
        Row: {
          absence_grace_minutes: number
          assigned_to: string | null
          client_id: string | null
          company_id: string
          created_at: string
          created_by: string | null
          custom_cron: string | null
          description: string | null
          duration_minutes: number
          end_date: string | null
          ended_at: string | null
          ended_reason: string | null
          frequency: Database["public"]["Enums"]["recurrence_frequency"]
          id: string
          interval_weeks: number
          location: string | null
          monthly_rule: NonNullable<Json>
          priority: string
          punch_mode_override: Database["public"]["Enums"]["punch_mode"] | null
          schedule_name: string | null
          schedule_rules: NonNullable<Json>
          scheduled_time: string | null
          selected_dates: string[]
          start_date: string
          status: Database["public"]["Enums"]["recurrence_status"]
          task_group_id: string | null
          title: string
          updated_at: string
          weekdays: number[]
        }
        ComputedFields: never
        Insert: {
          absence_grace_minutes?: number
          assigned_to?: string | null
          client_id?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          custom_cron?: string | null
          description?: string | null
          duration_minutes?: number
          end_date?: string | null
          ended_at?: string | null
          ended_reason?: string | null
          frequency: Database["public"]["Enums"]["recurrence_frequency"]
          id?: string
          interval_weeks?: number
          location?: string | null
          monthly_rule?: NonNullable<Json>
          priority?: string
          punch_mode_override?: Database["public"]["Enums"]["punch_mode"] | null
          schedule_name?: string | null
          schedule_rules?: NonNullable<Json>
          scheduled_time?: string | null
          selected_dates?: string[]
          start_date: string
          status?: Database["public"]["Enums"]["recurrence_status"]
          task_group_id?: string | null
          title: string
          updated_at?: string
          weekdays?: number[]
        }
        Update: {
          absence_grace_minutes?: number
          assigned_to?: string | null
          client_id?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          custom_cron?: string | null
          description?: string | null
          duration_minutes?: number
          end_date?: string | null
          ended_at?: string | null
          ended_reason?: string | null
          frequency?: Database["public"]["Enums"]["recurrence_frequency"]
          id?: string
          interval_weeks?: number
          location?: string | null
          monthly_rule?: NonNullable<Json>
          priority?: string
          punch_mode_override?: Database["public"]["Enums"]["punch_mode"] | null
          schedule_name?: string | null
          schedule_rules?: NonNullable<Json>
          scheduled_time?: string | null
          selected_dates?: string[]
          start_date?: string
          status?: Database["public"]["Enums"]["recurrence_status"]
          task_group_id?: string | null
          title?: string
          updated_at?: string
          weekdays?: number[]
        }
        Relationships: [
          {
            foreignKeyName: "task_recurrences_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      task_refusals: {
        Row: {
          actor_id: string
          company_id: string
          created_at: string
          employee_id: string
          id: string
          new_status: Database["public"]["Enums"]["task_status"]
          previous_status: Database["public"]["Enums"]["task_status"]
          reason: string
          schedule_change_needs_reassignment: boolean | null
          schedule_change_requested_date: string | null
          schedule_change_requested_time: string | null
          schedule_change_suggested_employee_id: string | null
          schedule_change_suggested_employee_name: string | null
          task_id: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          company_id: string
          created_at?: string
          employee_id: string
          id?: string
          new_status: Database["public"]["Enums"]["task_status"]
          previous_status: Database["public"]["Enums"]["task_status"]
          reason: string
          schedule_change_needs_reassignment?: boolean | null
          schedule_change_requested_date?: string | null
          schedule_change_requested_time?: string | null
          schedule_change_suggested_employee_id?: string | null
          schedule_change_suggested_employee_name?: string | null
          task_id: string
        }
        Update: {
          actor_id?: string
          company_id?: string
          created_at?: string
          employee_id?: string
          id?: string
          new_status?: Database["public"]["Enums"]["task_status"]
          previous_status?: Database["public"]["Enums"]["task_status"]
          reason?: string
          schedule_change_needs_reassignment?: boolean | null
          schedule_change_requested_date?: string | null
          schedule_change_requested_time?: string | null
          schedule_change_suggested_employee_id?: string | null
          schedule_change_suggested_employee_name?: string | null
          task_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "task_refusals_schedule_change_suggested_employee_id_fkey"
            columns: ["schedule_change_suggested_employee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "task_refusals_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      tasks: {
        Row: {
          absence_grace_minutes: number
          absence_justified: boolean | null
          absence_reason: string | null
          absence_source: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_to: string | null
          authorized_at: string | null
          authorized_by: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          client_id: string | null
          company_id: string
          completed_at: string | null
          created_at: string
          created_by: string
          deleted_at: string | null
          deleted_by: string | null
          delivery_report_required: boolean | null
          description: string | null
          due_at: string | null
          id: string
          late_notified_at: string | null
          location: string | null
          marked_absent_at: string | null
          marked_absent_by: string | null
          no_start_reason: string | null
          no_start_reason_at: string | null
          no_start_reason_by: string | null
          notes: string | null
          priority: Database["public"]["Enums"]["task_priority"]
          punch_mode_override: Database["public"]["Enums"]["punch_mode"] | null
          recurrence_date: string | null
          recurrence_id: string | null
          refusal_reason: string | null
          refused_at: string | null
          refused_by: string | null
          schedule_change_needs_reassignment: boolean | null
          schedule_change_requested_date: string | null
          schedule_change_requested_time: string | null
          schedule_change_suggested_employee_id: string | null
          schedule_change_suggested_employee_name: string | null
          schedule_name: string | null
          scheduled_end: string | null
          scheduled_for: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["task_status"]
          task_group_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          absence_grace_minutes?: number
          absence_justified?: boolean | null
          absence_reason?: string | null
          absence_source?: string | null
          archived_at?: string | null
          archived_by?: string | null
          assigned_to?: string | null
          authorized_at?: string | null
          authorized_by?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          client_id?: string | null
          company_id: string
          completed_at?: string | null
          created_at?: string
          created_by: string
          deleted_at?: string | null
          deleted_by?: string | null
          delivery_report_required?: boolean | null
          description?: string | null
          due_at?: string | null
          id?: string
          late_notified_at?: string | null
          location?: string | null
          marked_absent_at?: string | null
          marked_absent_by?: string | null
          no_start_reason?: string | null
          no_start_reason_at?: string | null
          no_start_reason_by?: string | null
          notes?: string | null
          priority?: Database["public"]["Enums"]["task_priority"]
          punch_mode_override?: Database["public"]["Enums"]["punch_mode"] | null
          recurrence_date?: string | null
          recurrence_id?: string | null
          refusal_reason?: string | null
          refused_at?: string | null
          refused_by?: string | null
          schedule_change_needs_reassignment?: boolean | null
          schedule_change_requested_date?: string | null
          schedule_change_requested_time?: string | null
          schedule_change_suggested_employee_id?: string | null
          schedule_change_suggested_employee_name?: string | null
          schedule_name?: string | null
          scheduled_end?: string | null
          scheduled_for?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          task_group_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          absence_grace_minutes?: number
          absence_justified?: boolean | null
          absence_reason?: string | null
          absence_source?: string | null
          archived_at?: string | null
          archived_by?: string | null
          assigned_to?: string | null
          authorized_at?: string | null
          authorized_by?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          client_id?: string | null
          company_id?: string
          completed_at?: string | null
          created_at?: string
          created_by?: string
          deleted_at?: string | null
          deleted_by?: string | null
          delivery_report_required?: boolean | null
          description?: string | null
          due_at?: string | null
          id?: string
          late_notified_at?: string | null
          location?: string | null
          marked_absent_at?: string | null
          marked_absent_by?: string | null
          no_start_reason?: string | null
          no_start_reason_at?: string | null
          no_start_reason_by?: string | null
          notes?: string | null
          priority?: Database["public"]["Enums"]["task_priority"]
          punch_mode_override?: Database["public"]["Enums"]["punch_mode"] | null
          recurrence_date?: string | null
          recurrence_id?: string | null
          refusal_reason?: string | null
          refused_at?: string | null
          refused_by?: string | null
          schedule_change_needs_reassignment?: boolean | null
          schedule_change_requested_date?: string | null
          schedule_change_requested_time?: string | null
          schedule_change_suggested_employee_id?: string | null
          schedule_change_suggested_employee_name?: string | null
          schedule_name?: string | null
          scheduled_end?: string | null
          scheduled_for?: string | null
          started_at?: string | null
          status?: Database["public"]["Enums"]["task_status"]
          task_group_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "tasks_archived_by_fkey"
            columns: ["archived_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_no_start_reason_by_fkey"
            columns: ["no_start_reason_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tasks_schedule_change_suggested_employee_id_fkey"
            columns: ["schedule_change_suggested_employee_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      time_entries: {
        Row: {
          company_id: string
          created_at: string
          created_by: string | null
          effective_minutes: number | null
          end_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          end_geo_reason_text: string | null
          end_geo_status: Database["public"]["Enums"]["geo_status"] | null
          ended_at: string | null
          entry_kind: string
          geo_policy_version: number | null
          id: string
          is_offline: boolean
          last_edit_reason: string | null
          last_edited_at: string | null
          last_edited_by: string | null
          notes: string | null
          offline_synced_at: string | null
          origin: string
          paid_leave_minutes: number | null
          paused_at: string | null
          prior_pause_seconds: number
          resumed_at: string | null
          start_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          start_geo_reason_text: string | null
          start_geo_status: Database["public"]["Enums"]["geo_status"] | null
          started_at: string
          task_id: string | null
          updated_at: string
          user_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
          _punch_state: string | null
        }
        ComputedFields: "_punch_state"
        Insert: {
          company_id: string
          created_at?: string
          created_by?: string | null
          effective_minutes?: number | null
          end_geo_reason_code?:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          end_geo_reason_text?: string | null
          end_geo_status?: Database["public"]["Enums"]["geo_status"] | null
          ended_at?: string | null
          entry_kind?: string
          geo_policy_version?: number | null
          id?: string
          is_offline?: boolean
          last_edit_reason?: string | null
          last_edited_at?: string | null
          last_edited_by?: string | null
          notes?: string | null
          offline_synced_at?: string | null
          origin?: string
          paid_leave_minutes?: number | null
          paused_at?: string | null
          prior_pause_seconds?: number
          resumed_at?: string | null
          start_geo_reason_code?:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          start_geo_reason_text?: string | null
          start_geo_status?: Database["public"]["Enums"]["geo_status"] | null
          started_at?: string
          task_id?: string | null
          updated_at?: string
          user_id: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Update: {
          company_id?: string
          created_at?: string
          created_by?: string | null
          effective_minutes?: number | null
          end_geo_reason_code?:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          end_geo_reason_text?: string | null
          end_geo_status?: Database["public"]["Enums"]["geo_status"] | null
          ended_at?: string | null
          entry_kind?: string
          geo_policy_version?: number | null
          id?: string
          is_offline?: boolean
          last_edit_reason?: string | null
          last_edited_at?: string | null
          last_edited_by?: string | null
          notes?: string | null
          offline_synced_at?: string | null
          origin?: string
          paid_leave_minutes?: number | null
          paused_at?: string | null
          prior_pause_seconds?: number
          resumed_at?: string | null
          start_geo_reason_code?:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          start_geo_reason_text?: string | null
          start_geo_status?: Database["public"]["Enums"]["geo_status"] | null
          started_at?: string
          task_id?: string | null
          updated_at?: string
          user_id?: string
          void_reason?: string | null
          voided_at?: string | null
          voided_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "time_entries_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      time_entries_audit: {
        Row: {
          action: string
          changed_at: string
          changed_by: string
          changes: NonNullable<Json>
          company_id: string
          id: string
          reason: string
          time_entry_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          changed_at?: string
          changed_by: string
          changes?: NonNullable<Json>
          company_id: string
          id?: string
          reason: string
          time_entry_id: string
        }
        Update: {
          action?: string
          changed_at?: string
          changed_by?: string
          changes?: NonNullable<Json>
          company_id?: string
          id?: string
          reason?: string
          time_entry_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_entries_audit_changed_by_fkey"
            columns: ["changed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_audit_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entries_audit_time_entry_id_fkey"
            columns: ["time_entry_id"]
            isOneToOne: false
            referencedRelation: "time_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      time_entry_geopoints: {
        Row: {
          accuracy_m: number | null
          captured_at: string
          client_lat: number | null
          client_lng: number | null
          client_radius_m: number | null
          company_id: string
          created_at: string
          device_fingerprint: Json | null
          distance_m: number | null
          event_kind: Database["public"]["Enums"]["punch_event_kind"]
          geo_policy_version: number
          geo_status: Database["public"]["Enums"]["geo_status"]
          id: string
          lat: number | null
          lng: number | null
          location_source: Database["public"]["Enums"]["location_source"]
          mock_location_suspected: boolean
          reason_code: Database["public"]["Enums"]["geo_reason_code"]
          reason_text: string | null
          server_at: string
          time_entry_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accuracy_m?: number | null
          captured_at: string
          client_lat?: number | null
          client_lng?: number | null
          client_radius_m?: number | null
          company_id: string
          created_at?: string
          device_fingerprint?: Json | null
          distance_m?: number | null
          event_kind: Database["public"]["Enums"]["punch_event_kind"]
          geo_policy_version?: number
          geo_status: Database["public"]["Enums"]["geo_status"]
          id?: string
          lat?: number | null
          lng?: number | null
          location_source?: Database["public"]["Enums"]["location_source"]
          mock_location_suspected?: boolean
          reason_code: Database["public"]["Enums"]["geo_reason_code"]
          reason_text?: string | null
          server_at?: string
          time_entry_id: string
          user_id: string
        }
        Update: {
          accuracy_m?: number | null
          captured_at?: string
          client_lat?: number | null
          client_lng?: number | null
          client_radius_m?: number | null
          company_id?: string
          created_at?: string
          device_fingerprint?: Json | null
          distance_m?: number | null
          event_kind?: Database["public"]["Enums"]["punch_event_kind"]
          geo_policy_version?: number
          geo_status?: Database["public"]["Enums"]["geo_status"]
          id?: string
          lat?: number | null
          lng?: number | null
          location_source?: Database["public"]["Enums"]["location_source"]
          mock_location_suspected?: boolean
          reason_code?: Database["public"]["Enums"]["geo_reason_code"]
          reason_text?: string | null
          server_at?: string
          time_entry_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_entry_geopoints_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entry_geopoints_time_entry_id_fkey"
            columns: ["time_entry_id"]
            isOneToOne: false
            referencedRelation: "time_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entry_geopoints_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      time_entry_offline_events: {
        Row: {
          captured_at: string
          company_id: string
          delay_minutes: number
          id: string
          op: string
          payload: NonNullable<Json>
          received_at: string
          result_code: string
          task_id: string | null
          time_entry_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          captured_at: string
          company_id: string
          delay_minutes?: number
          id: string
          op: string
          payload?: NonNullable<Json>
          received_at?: string
          result_code: string
          task_id?: string | null
          time_entry_id?: string | null
          user_id: string
        }
        Update: {
          captured_at?: string
          company_id?: string
          delay_minutes?: number
          id?: string
          op?: string
          payload?: NonNullable<Json>
          received_at?: string
          result_code?: string
          task_id?: string | null
          time_entry_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_entry_offline_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entry_offline_events_time_entry_id_fkey"
            columns: ["time_entry_id"]
            isOneToOne: false
            referencedRelation: "time_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      time_entry_pauses: {
        Row: {
          company_id: string
          created_at: string
          id: string
          is_current: boolean
          paused_at: string
          resumed_at: string | null
          time_entry_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          is_current?: boolean
          paused_at: string
          resumed_at?: string | null
          time_entry_id: string
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          is_current?: boolean
          paused_at?: string
          resumed_at?: string | null
          time_entry_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_entry_pauses_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entry_pauses_time_entry_id_fkey"
            columns: ["time_entry_id"]
            isOneToOne: false
            referencedRelation: "time_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      time_entry_photos: {
        Row: {
          captured_at: string
          company_id: string
          created_at: string
          event_kind: Database["public"]["Enums"]["punch_event_kind"]
          id: string
          storage_path: string
          time_entry_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          captured_at: string
          company_id: string
          created_at?: string
          event_kind: Database["public"]["Enums"]["punch_event_kind"]
          id?: string
          storage_path: string
          time_entry_id: string
          user_id: string
        }
        Update: {
          captured_at?: string
          company_id?: string
          created_at?: string
          event_kind?: Database["public"]["Enums"]["punch_event_kind"]
          id?: string
          storage_path?: string
          time_entry_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_entry_photos_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entry_photos_time_entry_id_fkey"
            columns: ["time_entry_id"]
            isOneToOne: false
            referencedRelation: "time_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entry_photos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      time_entry_valuations: {
        Row: {
          amount: number
          breakdown: NonNullable<Json>
          client_id: string | null
          company_id: string
          computed_at: string
          computed_by: string | null
          currency: string
          daily_applied: number | null
          effective_minutes: number
          fixed_applied: number
          id: string
          mixed_base_applied: number
          mixed_extra_rate_applied: number
          mixed_included_minutes_applied: number
          monthly_applied: number | null
          pay_model_used: string
          rate_applied: number
          rate_source: string
          time_entry_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          breakdown?: NonNullable<Json>
          client_id?: string | null
          company_id: string
          computed_at?: string
          computed_by?: string | null
          currency?: string
          daily_applied?: number | null
          effective_minutes?: number
          fixed_applied?: number
          id?: string
          mixed_base_applied?: number
          mixed_extra_rate_applied?: number
          mixed_included_minutes_applied?: number
          monthly_applied?: number | null
          pay_model_used: string
          rate_applied?: number
          rate_source: string
          time_entry_id: string
          user_id: string
        }
        Update: {
          amount?: number
          breakdown?: NonNullable<Json>
          client_id?: string | null
          company_id?: string
          computed_at?: string
          computed_by?: string | null
          currency?: string
          daily_applied?: number | null
          effective_minutes?: number
          fixed_applied?: number
          id?: string
          mixed_base_applied?: number
          mixed_extra_rate_applied?: number
          mixed_included_minutes_applied?: number
          monthly_applied?: number | null
          pay_model_used?: string
          rate_applied?: number
          rate_source?: string
          time_entry_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "time_entry_valuations_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entry_valuations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entry_valuations_time_entry_id_fkey"
            columns: ["time_entry_id"]
            isOneToOne: true
            referencedRelation: "time_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "time_entry_valuations_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      timesheet_audit_events: {
        Row: {
          actor_user_id: string | null
          company_id: string
          created_at: string
          employee_id: string
          event: string
          id: string
          metadata: NonNullable<Json>
          period_id: string | null
          version: number | null
        }
        ComputedFields: never
        Insert: {
          actor_user_id?: string | null
          company_id: string
          created_at?: string
          employee_id: string
          event: string
          id?: string
          metadata?: NonNullable<Json>
          period_id?: string | null
          version?: number | null
        }
        Update: {
          actor_user_id?: string | null
          company_id?: string
          created_at?: string
          employee_id?: string
          event?: string
          id?: string
          metadata?: NonNullable<Json>
          period_id?: string | null
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "timesheet_audit_events_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "timesheet_periods"
            referencedColumns: ["id"]
          },
        ]
      }
      timesheet_day_confirmations: {
        Row: {
          company_id: string
          confirmed_at: string
          confirmed_by: string
          employee_id: string
          id: string
          work_date: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          confirmed_at?: string
          confirmed_by: string
          employee_id: string
          id?: string
          work_date: string
        }
        Update: {
          company_id?: string
          confirmed_at?: string
          confirmed_by?: string
          employee_id?: string
          id?: string
          work_date?: string
        }
        Relationships: []
      }
      timesheet_period_versions: {
        Row: {
          company_id: string
          content_hash: string | null
          created_at: string
          created_by: string | null
          employee_id: string
          id: string
          initials_url: string | null
          pdf_path: string | null
          period_id: string
          signature_linked_at: string | null
          signature_source: string | null
          signature_url: string | null
          signed_at: string | null
          snapshot: NonNullable<Json>
          version: number
        }
        ComputedFields: never
        Insert: {
          company_id: string
          content_hash?: string | null
          created_at?: string
          created_by?: string | null
          employee_id: string
          id?: string
          initials_url?: string | null
          pdf_path?: string | null
          period_id: string
          signature_linked_at?: string | null
          signature_source?: string | null
          signature_url?: string | null
          signed_at?: string | null
          snapshot: NonNullable<Json>
          version: number
        }
        Update: {
          company_id?: string
          content_hash?: string | null
          created_at?: string
          created_by?: string | null
          employee_id?: string
          id?: string
          initials_url?: string | null
          pdf_path?: string | null
          period_id?: string
          signature_linked_at?: string | null
          signature_source?: string | null
          signature_url?: string | null
          signed_at?: string | null
          snapshot?: NonNullable<Json>
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "timesheet_period_versions_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "timesheet_periods"
            referencedColumns: ["id"]
          },
        ]
      }
      timesheet_periods: {
        Row: {
          calculated_amount: number | null
          closed_at: string | null
          closed_by: string | null
          company_id: string
          correction_reason: string | null
          correction_requested_at: string | null
          created_at: string
          currency: string
          current_version: number
          employee_id: string
          id: string
          monthly_amount: number | null
          paid_days: number | null
          payment_type_used: string | null
          period_month: number
          period_year: number
          rate_source: string | null
          rate_used: number | null
          released_at: string | null
          released_by: string | null
          signed_at: string | null
          signed_by: string | null
          status: Database["public"]["Enums"]["timesheet_status"]
          updated_at: string
          worked_minutes: number | null
        }
        ComputedFields: never
        Insert: {
          calculated_amount?: number | null
          closed_at?: string | null
          closed_by?: string | null
          company_id: string
          correction_reason?: string | null
          correction_requested_at?: string | null
          created_at?: string
          currency?: string
          current_version?: number
          employee_id: string
          id?: string
          monthly_amount?: number | null
          paid_days?: number | null
          payment_type_used?: string | null
          period_month: number
          period_year: number
          rate_source?: string | null
          rate_used?: number | null
          released_at?: string | null
          released_by?: string | null
          signed_at?: string | null
          signed_by?: string | null
          status?: Database["public"]["Enums"]["timesheet_status"]
          updated_at?: string
          worked_minutes?: number | null
        }
        Update: {
          calculated_amount?: number | null
          closed_at?: string | null
          closed_by?: string | null
          company_id?: string
          correction_reason?: string | null
          correction_requested_at?: string | null
          created_at?: string
          currency?: string
          current_version?: number
          employee_id?: string
          id?: string
          monthly_amount?: number | null
          paid_days?: number | null
          payment_type_used?: string | null
          period_month?: number
          period_year?: number
          rate_source?: string | null
          rate_used?: number | null
          released_at?: string | null
          released_by?: string | null
          signed_at?: string | null
          signed_by?: string | null
          status?: Database["public"]["Enums"]["timesheet_status"]
          updated_at?: string
          worked_minutes?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "timesheet_periods_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      timesheet_reconciliation_events: {
        Row: {
          action: string
          actor_user_id: string
          company_id: string
          counted_minutes: number | null
          created_at: string
          employee_id: string
          id: number
          notes: string | null
          planned_minutes: number | null
          previous_decision: string | null
          real_minutes: number | null
          task_id: string | null
          time_entry_id: string | null
          work_date: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id: string
          company_id: string
          counted_minutes?: number | null
          created_at?: string
          employee_id: string
          id?: number
          notes?: string | null
          planned_minutes?: number | null
          previous_decision?: string | null
          real_minutes?: number | null
          task_id?: string | null
          time_entry_id?: string | null
          work_date: string
        }
        Update: {
          action?: string
          actor_user_id?: string
          company_id?: string
          counted_minutes?: number | null
          created_at?: string
          employee_id?: string
          id?: number
          notes?: string | null
          planned_minutes?: number | null
          previous_decision?: string | null
          real_minutes?: number | null
          task_id?: string | null
          time_entry_id?: string | null
          work_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "timesheet_reconciliation_events_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      timesheet_schedule_reconciliations: {
        Row: {
          company_id: string
          counted_minutes: number
          decided_at: string
          decided_by: string
          decision: string
          employee_id: string
          id: string
          notes: string | null
          planned_minutes: number | null
          real_minutes: number
          task_id: string | null
          time_entry_id: string | null
          updated_at: string
          work_date: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          counted_minutes?: number
          decided_at?: string
          decided_by: string
          decision: string
          employee_id: string
          id?: string
          notes?: string | null
          planned_minutes?: number | null
          real_minutes?: number
          task_id?: string | null
          time_entry_id?: string | null
          updated_at?: string
          work_date: string
        }
        Update: {
          company_id?: string
          counted_minutes?: number
          decided_at?: string
          decided_by?: string
          decision?: string
          employee_id?: string
          id?: string
          notes?: string | null
          planned_minutes?: number | null
          real_minutes?: number
          task_id?: string | null
          time_entry_id?: string | null
          updated_at?: string
          work_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "timesheet_schedule_reconciliations_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheet_schedule_reconciliations_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "timesheet_schedule_reconciliations_time_entry_id_fkey"
            columns: ["time_entry_id"]
            isOneToOne: false
            referencedRelation: "time_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      user_email_change_requests: {
        Row: {
          company_id: string
          current_email_redacted: string
          decided_at: string | null
          decided_by: string | null
          decision_reason: string | null
          id: string
          reason: string
          requested_at: string
          requested_email: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          current_email_redacted: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          id?: string
          reason: string
          requested_at?: string
          requested_email: string
          status?: string
          user_id: string
        }
        Update: {
          company_id?: string
          current_email_redacted?: string
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          id?: string
          reason?: string
          requested_at?: string
          requested_email?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_email_change_requests_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      user_identity_audit: {
        Row: {
          action: string
          actor_id: string
          company_id: string
          completed_at: string | null
          created_at: string
          id: string
          new_email_hash: string
          new_email_redacted: string
          old_email_hash: string
          old_email_redacted: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id: string
          company_id: string
          completed_at?: string | null
          created_at?: string
          id?: string
          new_email_hash: string
          new_email_redacted: string
          old_email_hash: string
          old_email_redacted: string
          status: string
          user_id: string
        }
        Update: {
          action?: string
          actor_id?: string
          company_id?: string
          completed_at?: string | null
          created_at?: string
          id?: string
          new_email_hash?: string
          new_email_redacted?: string
          old_email_hash?: string
          old_email_redacted?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_identity_audit_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          company_id: string | null
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id?: string | null
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          company_id?: string | null
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_roles_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      user_unit_assignments: {
        Row: {
          company_id: string
          created_at: string
          id: string
          is_primary: boolean
          unit_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          is_primary?: boolean
          unit_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          is_primary?: boolean
          unit_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_unit_assignments_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_unit_assignments_unit_id_fkey"
            columns: ["unit_id"]
            isOneToOne: false
            referencedRelation: "company_units"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_unit_assignments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      vacation_audit: {
        Row: {
          action: string
          actor_id: string | null
          company_id: string
          created_at: string
          from_status: string | null
          id: string
          metadata: NonNullable<Json>
          reason: string | null
          source: string
          to_status: string | null
          vacation_request_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          company_id: string
          created_at?: string
          from_status?: string | null
          id?: string
          metadata?: NonNullable<Json>
          reason?: string | null
          source?: string
          to_status?: string | null
          vacation_request_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          company_id?: string
          created_at?: string
          from_status?: string | null
          id?: string
          metadata?: NonNullable<Json>
          reason?: string | null
          source?: string
          to_status?: string | null
          vacation_request_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vacation_audit_vacation_request_id_fkey"
            columns: ["vacation_request_id"]
            isOneToOne: false
            referencedRelation: "vacation_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      vacation_manager_queue: {
        Row: {
          claimed_at: string | null
          claimed_by: string | null
          company_id: string
          created_at: string
          entity_id: string | null
          entity_type: string
          expires_at: string | null
          id: string
          kind: string
          last_activity_at: string | null
          resolved_at: string | null
          state: Database["public"]["Enums"]["vacation_manager_queue_state"]
          updated_at: string
          vacation_request_id: string | null
        }
        ComputedFields: never
        Insert: {
          claimed_at?: string | null
          claimed_by?: string | null
          company_id: string
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          expires_at?: string | null
          id?: string
          kind?: string
          last_activity_at?: string | null
          resolved_at?: string | null
          state?: Database["public"]["Enums"]["vacation_manager_queue_state"]
          updated_at?: string
          vacation_request_id?: string | null
        }
        Update: {
          claimed_at?: string | null
          claimed_by?: string | null
          company_id?: string
          created_at?: string
          entity_id?: string | null
          entity_type?: string
          expires_at?: string | null
          id?: string
          kind?: string
          last_activity_at?: string | null
          resolved_at?: string | null
          state?: Database["public"]["Enums"]["vacation_manager_queue_state"]
          updated_at?: string
          vacation_request_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vacation_manager_queue_claimed_by_fkey"
            columns: ["claimed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vacation_manager_queue_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vacation_manager_queue_vacation_request_id_fkey"
            columns: ["vacation_request_id"]
            isOneToOne: true
            referencedRelation: "vacation_requests"
            referencedColumns: ["id"]
          },
        ]
      }
      vacation_requests: {
        Row: {
          assigned_approver_id: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          company_id: string
          created_at: string
          created_by: string | null
          decided_at: string | null
          decided_by: string | null
          decision_reason: string | null
          end_date: string
          forwarded_at: string | null
          forwarded_by: string | null
          id: string
          note: string | null
          prior_validation: boolean
          start_date: string
          status: Database["public"]["Enums"]["vacation_status"]
          updated_at: string
          user_id: string
          validated_by: string | null
          work_location: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_approver_id?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          end_date: string
          forwarded_at?: string | null
          forwarded_by?: string | null
          id?: string
          note?: string | null
          prior_validation?: boolean
          start_date: string
          status?: Database["public"]["Enums"]["vacation_status"]
          updated_at?: string
          user_id: string
          validated_by?: string | null
          work_location?: string | null
        }
        Update: {
          assigned_approver_id?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          end_date?: string
          forwarded_at?: string | null
          forwarded_by?: string | null
          id?: string
          note?: string | null
          prior_validation?: boolean
          start_date?: string
          status?: Database["public"]["Enums"]["vacation_status"]
          updated_at?: string
          user_id?: string
          validated_by?: string | null
          work_location?: string | null
        }
        Relationships: []
      }
      vehicle_assignments: {
        Row: {
          company_id: string
          created_at: string
          id: string
          is_primary: boolean
          user_id: string
          vehicle_id: string
        }
        ComputedFields: never
        Insert: {
          company_id: string
          created_at?: string
          id?: string
          is_primary?: boolean
          user_id: string
          vehicle_id: string
        }
        Update: {
          company_id?: string
          created_at?: string
          id?: string
          is_primary?: boolean
          user_id?: string
          vehicle_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vehicle_assignments_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      vehicle_catalog: {
        Row: {
          brand: string
          company_id: string | null
          created_at: string
          created_by: string | null
          id: string
          kind: Database["public"]["Enums"]["vehicle_kind"]
          model: string | null
        }
        ComputedFields: never
        Insert: {
          brand: string
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind: Database["public"]["Enums"]["vehicle_kind"]
          model?: string | null
        }
        Update: {
          brand?: string
          company_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          kind?: Database["public"]["Enums"]["vehicle_kind"]
          model?: string | null
        }
        Relationships: []
      }
      vehicles: {
        Row: {
          brand: string | null
          company_id: string
          created_at: string
          created_by: string | null
          current_km: number
          fuel_type: Database["public"]["Enums"]["fuel_type"]
          id: string
          kind: Database["public"]["Enums"]["vehicle_kind"]
          model: string | null
          plate: string
          plate_photo_path: string | null
          status: Database["public"]["Enums"]["vehicle_status"]
          updated_at: string
          year: number | null
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          company_id: string
          created_at?: string
          created_by?: string | null
          current_km?: number
          fuel_type?: Database["public"]["Enums"]["fuel_type"]
          id?: string
          kind?: Database["public"]["Enums"]["vehicle_kind"]
          model?: string | null
          plate: string
          plate_photo_path?: string | null
          status?: Database["public"]["Enums"]["vehicle_status"]
          updated_at?: string
          year?: number | null
        }
        Update: {
          brand?: string | null
          company_id?: string
          created_at?: string
          created_by?: string | null
          current_km?: number
          fuel_type?: Database["public"]["Enums"]["fuel_type"]
          id?: string
          kind?: Database["public"]["Enums"]["vehicle_kind"]
          model?: string | null
          plate?: string
          plate_photo_path?: string | null
          status?: Database["public"]["Enums"]["vehicle_status"]
          updated_at?: string
          year?: number | null
        }
        Relationships: []
      }
      whatsapp_notifications: {
        Row: {
          attempts: number
          company_id: string | null
          created_at: string
          dedupe_key: string | null
          event: string
          http_status: number | null
          id: string
          last_error: string | null
          locked_at: string | null
          max_attempts: number
          next_attempt_at: string
          payload: NonNullable<Json>
          recipient_phone: string | null
          recipient_user_id: string | null
          response_body: string | null
          sent_at: string | null
          status: string
          ticket_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          company_id?: string | null
          created_at?: string
          dedupe_key?: string | null
          event: string
          http_status?: number | null
          id?: string
          last_error?: string | null
          locked_at?: string | null
          max_attempts?: number
          next_attempt_at?: string
          payload?: NonNullable<Json>
          recipient_phone?: string | null
          recipient_user_id?: string | null
          response_body?: string | null
          sent_at?: string | null
          status?: string
          ticket_id?: string | null
          updated_at?: string
        }
        Update: {
          attempts?: number
          company_id?: string | null
          created_at?: string
          dedupe_key?: string | null
          event?: string
          http_status?: number | null
          id?: string
          last_error?: string | null
          locked_at?: string | null
          max_attempts?: number
          next_attempt_at?: string
          payload?: NonNullable<Json>
          recipient_phone?: string | null
          recipient_user_id?: string | null
          response_body?: string | null
          sent_at?: string | null
          status?: string
          ticket_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "whatsapp_notifications_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _activity_emit: {
        Args: {
          _action: string
          _actor: string
          _changes?: Json
          _company: string
          _entity_id: string
          _entity_type: string
          _source?: string
          _summary: string
          _tab: string
        }
        Returns: undefined
      }
      _activity_iso: { Args: { _ts: string }; Returns: string }
      _activity_name: { Args: { _uid: string }; Returns: string }
      _activity_names_text: { Args: { _names: string[] }; Returns: string }
      _activity_role: {
        Args: { _company: string; _uid: string }
        Returns: string
      }
      _activity_row_diff: {
        Args: { _labels: Json; _new: Json; _old: Json; _skip: string[] }
        Returns: Json
      }
      _activity_task_when: {
        Args: { _end: string; _start: string }
        Returns: string
      }
      _employee_doc_from_profile: {
        Args: {
          _company: string
          _new_num: string
          _new_until: string
          _old_num: string
          _old_until: string
          _profile: string
          _type: string
        }
        Returns: undefined
      }
      _employee_document_event: {
        Args: {
          _action: string
          _doc: Omit<
            Database["public"]["Tables"]["employee_documents"]["Row"],
            Database["public"]["Tables"]["employee_documents"]["ComputedFields"]
          >
          _extra: Json
          _summary: string
        }
        Returns: undefined
      }
      _employee_document_label: {
        Args: { _label: string; _type: string }
        Returns: string
      }
      _employee_emit: {
        Args: {
          _action: string
          _actor: string
          _changes: Json
          _company: string
          _summary: string
          _user_id: string
        }
        Returns: undefined
      }
      _employee_mask: { Args: { _value: string }; Returns: string }
      _extra_work_days_label: {
        Args: { _extra_work_id: string }
        Returns: string
      }
      _extra_work_is_active_employee: {
        Args: { _company_id: string; _user_id: string }
        Returns: boolean
      }
      _extra_work_now_wall: { Args: { _company_id: string }; Returns: string }
      _extra_work_parse_days: {
        Args: { _days: Json }
        Returns: {
          ends_at: string
          starts_at: string
        }[]
      }
      _extra_work_user_check: {
        Args: { _company_id: string; _days: Json; _user_id: string }
        Returns: Record<string, unknown>
      }
      _iban_normalize: { Args: { _iban: string }; Returns: string }
      _notification_is_manager_copy: {
        Args: { _company_id: string; _user_id: string }
        Returns: boolean
      }
      _notify: {
        Args: {
          _body: string
          _company_id: string
          _event: Database["public"]["Enums"]["notification_event"]
          _metadata?: Json
          _priority?: Database["public"]["Enums"]["notification_priority"]
          _task_id: string
          _title: string
          _user_id: string
        }
        Returns: undefined
      }
      _payroll_can_read: {
        Args: { _company_id: string; _uid: string }
        Returns: boolean
      }
      _payroll_can_write: {
        Args: { _company_id: string; _uid: string }
        Returns: boolean
      }
      _profiles_leave_label: { Args: { _type: string }; Returns: string }
      _punch_evaluate_geo: {
        Args: {
          p_accuracy_m: number
          p_client_lat: number
          p_client_lng: number
          p_gps_status: string
          p_lat: number
          p_lng: number
          p_no_loc_policy: Database["public"]["Enums"]["geo_policy"]
          p_policy: Database["public"]["Enums"]["geo_policy"]
          p_radius: number
          p_reason_text: string
          p_required: boolean
        }
        Returns: Json
      }
      _punch_last_accepted_event: {
        Args: { p_entry_id: string }
        Returns: Database["public"]["Enums"]["punch_event_kind"]
      }
      _punch_log_geopoint: {
        Args: {
          p_accepted: boolean
          p_accuracy_m: number
          p_captured_at: string
          p_client_lat: number
          p_client_lng: number
          p_client_radius: number
          p_company_id: string
          p_device: Json
          p_entry_id: string
          p_event_kind: Database["public"]["Enums"]["punch_event_kind"]
          p_geo_status: Database["public"]["Enums"]["geo_status"]
          p_lat: number
          p_lng: number
          p_policy_version: number
          p_reason_code: Database["public"]["Enums"]["geo_reason_code"]
          p_reason_text: string
          p_user_id: string
        }
        Returns: string
      }
      _punch_resolve_policy: {
        Args: { p_client: string; p_company: string }
        Returns: Json
      }
      _punch_state: {
        Args: {
          p_entry: Omit<
            Database["public"]["Tables"]["time_entries"]["Row"],
            Database["public"]["Tables"]["time_entries"]["ComputedFields"]
          >
        }
        Returns: string
      }
      _run_calc_tests: {
        Args: Record<PropertyKey, never>
        Returns: {
          diff: number
          expected: number
          formula: string
          got: number
          rate_source: string
          scenario: string
          status: string
        }[]
      }
      _support_dest_reaches_managers: {
        Args: { _code: string; _company_id: string }
        Returns: boolean
      }
      _swift_normalize: { Args: { _swift: string }; Returns: string }
      _task_notification_body: {
        Args: {
          _client: string
          _date: string
          _end: string
          _start: string
          _title: string
        }
        Returns: string
      }
      _try_uuid: { Args: { _t: string }; Returns: string }
      _work_item_can_manage: {
        Args: { _company: string; _uid: string }
        Returns: boolean
      }
      _work_item_context: {
        Args: { _entity_id: string; _entity_type: string }
        Returns: Record<string, unknown>
      }
      accept_invite: { Args: { _token: string }; Returns: string }
      admin_create_company_with_invite: {
        Args: {
          _admin_email: string
          _country: string
          _currency: string
          _language: string
          _name: string
          _slug: string
          _timezone: string
        }
        Returns: {
          company_id: string
          invite_email: string
          invite_id: string
          invite_token: string
        }[]
      }
      admin_preview_employee: {
        Args: { _target_employee_id: string }
        Returns: Json
      }
      admin_preview_employee_full: {
        Args: { _company_id: string; _target_employee_id: string }
        Returns: Json
      }
      admin_release_user_identity: { Args: { _user_id: string }; Returns: Json }
      admin_replace_manager_invite: {
        Args: { _invite_id: string; _new_email: string }
        Returns: {
          company_id: string
          email: string
          expires_at: string
          id: string
          last_sent_at: string
          role: Database["public"]["Enums"]["app_role"]
          send_count: number
          token: string
        }[]
      }
      admin_revoke_user_from_company: {
        Args: { _company_id: string; _email: string }
        Returns: {
          invites_revoked: number
          profile_cleared: boolean
          roles_removed: number
          user_id: string
        }[]
      }
      assign_support_ticket: {
        Args: { _assignee_user_id: string; _ticket_id: string }
        Returns: undefined
      }
      audit_list: {
        Args: { _contract_id: string }
        Returns: {
          actor_id: string | null
          contract_id: string
          created_at: string
          event_type: string
          id: string
          metadata: NonNullable<Json>
        }[]
        SetofOptions: {
          from: "*"
          to: "contract_audit_events"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      calculate_time_entry_value: {
        Args: { _time_entry_id: string }
        Returns: {
          amount: number
          breakdown: NonNullable<Json>
          client_id: string | null
          company_id: string
          computed_at: string
          computed_by: string | null
          currency: string
          daily_applied: number | null
          effective_minutes: number
          fixed_applied: number
          id: string
          mixed_base_applied: number
          mixed_extra_rate_applied: number
          mixed_included_minutes_applied: number
          monthly_applied: number | null
          pay_model_used: string
          rate_applied: number
          rate_source: string
          time_entry_id: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "time_entry_valuations"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      client_default_assignees: {
        Args: { _client_id: string }
        Returns: {
          full_name: string
          is_active: boolean
          is_primary: boolean
          user_id: string
        }[]
      }
      close_support_ticket: {
        Args: { _reason?: string; _ticket_id: string }
        Returns: {
          archived_at: string | null
          archived_by: string | null
          assigned_user_id: string | null
          closed_at: string | null
          closed_by: string | null
          company_id: string
          created_at: string
          created_by_role: string | null
          current_owner_role: string
          description: string
          destination_code: string
          destination_type: string | null
          escalated_at: string | null
          escalated_by: string | null
          escalated_to_super_admin: boolean
          escalation_reason: string | null
          first_response_at: string | null
          id: string
          internal_resolution: string | null
          module: string | null
          norm_title: string | null
          page_url: string | null
          primary_ticket_id: string | null
          priority: Database["public"]["Enums"]["support_ticket_priority"]
          problem_action: string | null
          problem_entity: string | null
          problem_keywords: string[]
          requester_user_id: string
          resolved_at: string | null
          returned_to_manager_at: string | null
          returned_to_manager_by: string | null
          route: string | null
          search_norm: string | null
          status: Database["public"]["Enums"]["support_ticket_status"]
          support_level: string
          technical_context: NonNullable<Json>
          technical_summary: string | null
          ticket_number: string
          title: string
          type: Database["public"]["Enums"]["support_ticket_type"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "support_tickets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      company_active_member_options: {
        Args: Record<PropertyKey, never>
        Returns: {
          company_id: string
          full_name: string
          id: string
        }[]
      }
      company_member_emails: {
        Args: { _company_id: string }
        Returns: {
          email: string
          user_id: string
        }[]
      }
      company_member_options: {
        Args: Record<PropertyKey, never>
        Returns: {
          company_id: string
          full_name: string
          id: string
        }[]
      }
      company_module_enabled: {
        Args: { _company_id: string; _module: string }
        Returns: boolean
      }
      contract_sign_get: {
        Args: { _token: string }
        Returns: {
          client_name: string
          credits_limit: number
          id: string
          monthly_fee: number
          plan_name: string
          promo_fee: number
          promo_months: number
          rendered_body: string
          sign_expires_at: string
          signed_at: string
          signer_name: string
          start_date: string
          status: Database["public"]["Enums"]["contract_status"]
        }[]
      }
      contract_sign_register_view: {
        Args: { _token: string }
        Returns: undefined
      }
      contract_sign_submit: {
        Args: {
          _signature_hash: string
          _signer_name: string
          _token: string
          _user_agent: string
        }
        Returns: string
      }
      create_company_with_owner: {
        Args: { _country?: string; _name: string; _slug: string }
        Returns: string
      }
      create_or_resend_invite: {
        Args: {
          _company_id: string
          _email: string
          _role: Database["public"]["Enums"]["app_role"]
        }
        Returns: {
          action: string
          company_id: string
          email: string
          expires_at: string
          id: string
          last_sent_at: string
          role: Database["public"]["Enums"]["app_role"]
          send_count: number
          token: string
        }[]
      }
      create_support_ticket: {
        Args: {
          _company_id: string
          _description: string
          _destination_code?: string
          _module: string
          _page_url: string
          _priority: Database["public"]["Enums"]["support_ticket_priority"]
          _route: string
          _technical_context: Json
          _title: string
          _type: Database["public"]["Enums"]["support_ticket_type"]
        }
        Returns: {
          id: string
          ticket_number: string
        }[]
      }
      effective_minutes_round: {
        Args: { _pause_seconds: number; _total_seconds: number }
        Returns: number
      }
      employee_apply_access: { Args: { _uid: string }; Returns: string }
      employee_attachment_mark_viewed: {
        Args: { _attachment_id: string }
        Returns: Json
      }
      employee_attachment_sign: {
        Args: {
          _attachment_id: string
          _placement?: Json
          _signature_source: string
          _signed_storage_path: string
        }
        Returns: Json
      }
      employee_bank_change_cancel: {
        Args: { _request_id: string }
        Returns: undefined
      }
      employee_bank_change_decide: {
        Args: { _approve: boolean; _reason?: string; _request_id: string }
        Returns: undefined
      }
      employee_bank_change_submit: {
        Args: {
          _company_id: string
          _iban: string
          _note?: string
          _swift?: string
        }
        Returns: string
      }
      employee_document_renew: {
        Args: {
          _document_id: string
          _notes?: string
          _number: string
          _valid_from: string
          _valid_until: string
        }
        Returns: string
      }
      employee_document_request_renewal: {
        Args: {
          _document_id: string
          _note?: string
          _notify_employee?: boolean
        }
        Returns: Json
      }
      employee_document_submit: {
        Args: {
          _document_id: string
          _file_name: string
          _mime_type: string
          _note?: string
          _size_bytes: number
          _storage_path: string
        }
        Returns: Json
      }
      employee_export_profiles: {
        Args: { _company_id: string; _profile_id?: string }
        Returns: Json
      }
      employee_terminations_daily: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      enqueue_ticket_whatsapp: {
        Args: { _event: string; _payload?: Json; _ticket_id: string }
        Returns: string
      }
      escalate_support_ticket: {
        Args: {
          _impact?: string
          _reason: string
          _suggested_priority?: Database["public"]["Enums"]["support_ticket_priority"]
          _technical_summary?: string
          _ticket_id: string
        }
        Returns: undefined
      }
      expense_decide: {
        Args: { _action: string; _id: string; _reason?: string }
        Returns: {
          amount: number
          attachment_mime: string | null
          attachment_path: string | null
          attachment_size: number | null
          company_id: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_reason: string | null
          expense_date: string
          id: string
          notes: string | null
          paid_at: string | null
          paid_by: string | null
          payment_status: string | null
          payroll_included_at: string | null
          payroll_included_by: string | null
          payroll_month: number | null
          payroll_year: number | null
          reason: string
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "employee_expenses"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      expense_mark_payment: {
        Args: { _id: string; _payment_status: string }
        Returns: {
          amount: number
          attachment_mime: string | null
          attachment_path: string | null
          attachment_size: number | null
          company_id: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_reason: string | null
          expense_date: string
          id: string
          notes: string | null
          paid_at: string | null
          paid_by: string | null
          payment_status: string | null
          payroll_included_at: string | null
          payroll_included_by: string | null
          payroll_month: number | null
          payroll_year: number | null
          reason: string
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "employee_expenses"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      extra_work_availability: {
        Args: { _company_id: string; _days: Json }
        Returns: {
          available: boolean
          full_name: string
          reasons: string[]
          user_id: string
          warnings: string[]
        }[]
      }
      extra_work_cancel: {
        Args: { _extra_work_id: string; _reason: string }
        Returns: undefined
      }
      extra_work_create: {
        Args: {
          _client_id: string
          _company_id: string
          _days: Json
          _description: string
          _slots: number
          _title: string
        }
        Returns: string
      }
      extra_work_eligible_set: {
        Args: { _company_id: string; _user_ids: string[] }
        Returns: number
      }
      extra_work_respond: {
        Args: { _accept: boolean; _invite_id: string }
        Returns: Json
      }
      extra_work_send_invites: {
        Args: { _extra_work_id: string; _user_ids: string[] }
        Returns: Json
      }
      finance_summary: {
        Args: {
          _client_id?: string
          _company_id: string
          _from: string
          _to: string
          _user_id?: string
        }
        Returns: Json
      }
      generate_support_ticket_number: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_auth_context: {
        Args: Record<PropertyKey, never>
        Returns: {
          current_company_id: string
          roles: Json
        }[]
      }
      get_company_hr_settings: {
        Args: { _company_id: string }
        Returns: {
          billing_active: boolean
          company_id: string
          default_daily_rate: number
          default_fixed_rate: number
          default_hour_rate: number
          default_mixed_base_fixed: number
          default_mixed_extra_hour_rate: number
          default_mixed_included_minutes: number
          default_monthly_rate: number
          default_punch_mode: Database["public"]["Enums"]["punch_mode"]
          default_support_manager_id: string | null
          employee_approver_kind: Database["public"]["Enums"]["employee_approver_kind"]
          employee_approver_user_id: string | null
          geo_default_radius_m: number
          geo_no_location_policy_start: Database["public"]["Enums"]["geo_policy"]
          geo_no_location_policy_stop: Database["public"]["Enums"]["geo_policy"]
          geo_out_of_range_policy_start: Database["public"]["Enums"]["geo_policy"]
          geo_out_of_range_policy_stop: Database["public"]["Enums"]["geo_policy"]
          geo_photo_start_enabled: boolean
          geo_photo_stop_enabled: boolean
          geo_policy_version: number
          geo_required_start: boolean
          geo_required_stop: boolean
          manager_approver_kind: Database["public"]["Enums"]["manager_approver_kind"]
          manager_approver_user_id: string | null
          offline_punch_enabled: boolean
          offline_punch_max_hours: number
          overtime_multiplier: number
          overtime_threshold_minutes: number
          termination_grace_days: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "company_hr_settings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_company_punch_mode: {
        Args: { _company_id: string }
        Returns: Database["public"]["Enums"]["punch_mode"]
      }
      get_invite_preview: {
        Args: { _token: string }
        Returns: {
          company_name: string
          email: string
          expires_at: string
          status: Database["public"]["Enums"]["invite_status"]
        }[]
      }
      get_support_ticket_requester_info: {
        Args: { _ticket_id: string }
        Returns: {
          company_id: string
          company_name: string
          requester_email: string
          requester_full_name: string
          requester_user_id: string
        }[]
      }
      has_role: {
        Args: {
          _company_id?: string
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      haversine_m: {
        Args: { lat1: number; lat2: number; lng1: number; lng2: number }
        Returns: number
      }
      invite_email_audit: {
        Args: { _company_id: string; _email: string }
        Returns: Json
      }
      is_company_accountant: {
        Args: { _company_id: string; _user_id: string }
        Returns: boolean
      }
      is_company_manager: {
        Args: { _company_id: string; _user_id: string }
        Returns: boolean
      }
      is_company_member: {
        Args: { _company_id: string; _user_id: string }
        Returns: boolean
      }
      is_company_owner: {
        Args: { _company_id: string; _user_id: string }
        Returns: boolean
      }
      is_super_admin: { Args: { _user_id: string }; Returns: boolean }
      is_unit_member: {
        Args: { _unit_id: string; _user_id: string }
        Returns: boolean
      }
      manager_request_information: {
        Args: { _message: string; _ticket_id: string }
        Returns: undefined
      }
      manager_send_notification: {
        Args: {
          _body: string
          _company_id: string
          _forward_to?: string
          _priority?: string
          _title: string
          _user_ids: string[]
        }
        Returns: Json
      }
      msg_can_manage: { Args: { _company_id: string }; Returns: boolean }
      msg_can_view: { Args: { _company_id: string }; Returns: boolean }
      my_access_blocked: { Args: Record<PropertyKey, never>; Returns: boolean }
      my_punch_history: {
        Args: { _company_id: string; _from: string; _to: string }
        Returns: Json
      }
      my_task_colleagues: {
        Args: { _task_ids: string[] }
        Returns: {
          colleague_id: string
          colleague_name: string
          colleague_status: string
          task_id: string
        }[]
      }
      my_task_group_colleagues: {
        Args: { _group_ids: string[] }
        Returns: {
          full_name: string
          task_group_id: string
          user_id: string
        }[]
      }
      notification_mark_read: {
        Args: { _all?: boolean; _id?: string }
        Returns: number
      }
      notification_resolve_group: {
        Args: { _note?: string; _notification_id: string }
        Returns: number
      }
      notification_set_state: {
        Args: {
          _forwarded_to?: string
          _ids: string[]
          _note?: string
          _state: Database["public"]["Enums"]["notification_state"]
        }
        Returns: number
      }
      notifications_sweep_late: {
        Args: { _company_id?: string }
        Returns: number
      }
      notify_document_expiries: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      omnibiz_day_type: { Args: { _d: string; _tz: string }; Returns: string }
      omnibiz_easter: { Args: { _y: number }; Returns: string }
      payroll_add_adjustment: {
        Args: {
          _amount: number
          _company_id: string
          _employee_id: string
          _kind: string
          _origin_label?: string
          _reason: string
          _target_month: number
          _target_year: number
        }
        Returns: {
          amount: number
          company_id: string
          created_at: string
          created_by: string
          employee_id: string
          id: string
          kind: string
          origin_label: string | null
          reason: string
          target_month: number
          target_year: number
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "payroll_adjustments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      payroll_attach_expenses: {
        Args: {
          _company_id: string
          _employee_id?: string
          _month: number
          _year: number
        }
        Returns: number
      }
      payroll_detach_expense: {
        Args: { _expense_id: string; _reason: string }
        Returns: {
          amount: number
          attachment_mime: string | null
          attachment_path: string | null
          attachment_size: number | null
          company_id: string
          created_at: string
          decided_at: string | null
          decided_by: string | null
          decision_reason: string | null
          expense_date: string
          id: string
          notes: string | null
          paid_at: string | null
          paid_by: string | null
          payment_status: string | null
          payroll_included_at: string | null
          payroll_included_by: string | null
          payroll_month: number | null
          payroll_year: number | null
          reason: string
          status: string
          updated_at: string
          user_id: string
        }
        SetofOptions: {
          from: "*"
          to: "employee_expenses"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      payroll_monthly_report: {
        Args: { _company_id: string; _month: number; _year: number }
        Returns: Json
      }
      payroll_payment_summary: {
        Args: { _company_id: string; _month: number; _year: number }
        Returns: Json
      }
      payroll_set_advance: {
        Args: {
          _amount: number
          _company_id: string
          _employee_id: string
          _month: number
          _notes?: string
          _year: number
        }
        Returns: {
          advance_amount: number
          company_id: string
          created_at: string
          employee_id: string
          id: string
          notes: string | null
          period_month: number
          period_year: number
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "payroll_employee_months"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      payroll_void_adjustment: {
        Args: { _id: string; _reason: string }
        Returns: {
          amount: number
          company_id: string
          created_at: string
          created_by: string
          employee_id: string
          id: string
          kind: string
          origin_label: string | null
          reason: string
          target_month: number
          target_year: number
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "payroll_adjustments"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      payslip_assign: {
        Args: { _id: string; _user_id: string }
        Returns: {
          company_id: string
          created_at: string
          email_delivery_status: string | null
          email_error: string | null
          email_opened_at: string | null
          email_sent_at: string | null
          email_to: string | null
          employee_name_detected: string | null
          gross_amount: number | null
          id: string
          mime_type: string
          net_amount: number | null
          original_filename: string
          parse_confidence: number | null
          parse_raw: NonNullable<Json>
          period_month: number | null
          period_year: number | null
          size_bytes: number | null
          status: Database["public"]["Enums"]["payslip_status"]
          storage_path: string
          updated_at: string
          uploaded_by: string
          user_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "payslips"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      payslip_dashboard_counts: {
        Args: { _company_id: string }
        Returns: {
          assigned: number
          failed: number
          sent: number
          total: number
          unassigned: number
        }[]
      }
      payslip_mark_sent: {
        Args: { _detail?: Json; _id: string; _status: string }
        Returns: undefined
      }
      payslip_storage_readable: {
        Args: { _path: string; _user_id: string }
        Returns: boolean
      }
      post_support_ticket_message: {
        Args: { _is_internal: boolean; _message: string; _ticket_id: string }
        Returns: string
      }
      profiles_end_expired_leaves: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      punch_admin_change_task_client: {
        Args: { _client_id: string; _reason: string; _time_entry_id: string }
        Returns: Json
      }
      punch_admin_create: {
        Args: { _payload: Json; _reason: string }
        Returns: {
          company_id: string
          created_at: string
          created_by: string | null
          effective_minutes: number | null
          end_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          end_geo_reason_text: string | null
          end_geo_status: Database["public"]["Enums"]["geo_status"] | null
          ended_at: string | null
          entry_kind: string
          geo_policy_version: number | null
          id: string
          is_offline: boolean
          last_edit_reason: string | null
          last_edited_at: string | null
          last_edited_by: string | null
          notes: string | null
          offline_synced_at: string | null
          origin: string
          paid_leave_minutes: number | null
          paused_at: string | null
          prior_pause_seconds: number
          resumed_at: string | null
          start_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          start_geo_reason_text: string | null
          start_geo_status: Database["public"]["Enums"]["geo_status"] | null
          started_at: string
          task_id: string | null
          updated_at: string
          user_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "time_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      punch_admin_create_with_task: {
        Args: { _payload: Json; _reason: string; _task: Json }
        Returns: {
          company_id: string
          created_at: string
          created_by: string | null
          effective_minutes: number | null
          end_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          end_geo_reason_text: string | null
          end_geo_status: Database["public"]["Enums"]["geo_status"] | null
          ended_at: string | null
          entry_kind: string
          geo_policy_version: number | null
          id: string
          is_offline: boolean
          last_edit_reason: string | null
          last_edited_at: string | null
          last_edited_by: string | null
          notes: string | null
          offline_synced_at: string | null
          origin: string
          paid_leave_minutes: number | null
          paused_at: string | null
          prior_pause_seconds: number
          resumed_at: string | null
          start_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          start_geo_reason_text: string | null
          start_geo_status: Database["public"]["Enums"]["geo_status"] | null
          started_at: string
          task_id: string | null
          updated_at: string
          user_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "time_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      punch_admin_move_to_task: {
        Args: { _id: string; _reason: string; _task_id: string }
        Returns: {
          company_id: string
          created_at: string
          created_by: string | null
          effective_minutes: number | null
          end_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          end_geo_reason_text: string | null
          end_geo_status: Database["public"]["Enums"]["geo_status"] | null
          ended_at: string | null
          entry_kind: string
          geo_policy_version: number | null
          id: string
          is_offline: boolean
          last_edit_reason: string | null
          last_edited_at: string | null
          last_edited_by: string | null
          notes: string | null
          offline_synced_at: string | null
          origin: string
          paid_leave_minutes: number | null
          paused_at: string | null
          prior_pause_seconds: number
          resumed_at: string | null
          start_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          start_geo_reason_text: string | null
          start_geo_status: Database["public"]["Enums"]["geo_status"] | null
          started_at: string
          task_id: string | null
          updated_at: string
          user_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "time_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      punch_admin_restore_void: {
        Args: { _id: string; _reason: string }
        Returns: {
          company_id: string
          created_at: string
          created_by: string | null
          effective_minutes: number | null
          end_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          end_geo_reason_text: string | null
          end_geo_status: Database["public"]["Enums"]["geo_status"] | null
          ended_at: string | null
          entry_kind: string
          geo_policy_version: number | null
          id: string
          is_offline: boolean
          last_edit_reason: string | null
          last_edited_at: string | null
          last_edited_by: string | null
          notes: string | null
          offline_synced_at: string | null
          origin: string
          paid_leave_minutes: number | null
          paused_at: string | null
          prior_pause_seconds: number
          resumed_at: string | null
          start_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          start_geo_reason_text: string | null
          start_geo_status: Database["public"]["Enums"]["geo_status"] | null
          started_at: string
          task_id: string | null
          updated_at: string
          user_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "time_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      punch_admin_set_pauses: {
        Args: { _id: string; _pauses: Json; _reason: string }
        Returns: {
          company_id: string
          created_at: string
          created_by: string | null
          effective_minutes: number | null
          end_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          end_geo_reason_text: string | null
          end_geo_status: Database["public"]["Enums"]["geo_status"] | null
          ended_at: string | null
          entry_kind: string
          geo_policy_version: number | null
          id: string
          is_offline: boolean
          last_edit_reason: string | null
          last_edited_at: string | null
          last_edited_by: string | null
          notes: string | null
          offline_synced_at: string | null
          origin: string
          paid_leave_minutes: number | null
          paused_at: string | null
          prior_pause_seconds: number
          resumed_at: string | null
          start_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          start_geo_reason_text: string | null
          start_geo_status: Database["public"]["Enums"]["geo_status"] | null
          started_at: string
          task_id: string | null
          updated_at: string
          user_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "time_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      punch_admin_update: {
        Args: { _id: string; _payload: Json; _reason: string }
        Returns: {
          company_id: string
          created_at: string
          created_by: string | null
          effective_minutes: number | null
          end_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          end_geo_reason_text: string | null
          end_geo_status: Database["public"]["Enums"]["geo_status"] | null
          ended_at: string | null
          entry_kind: string
          geo_policy_version: number | null
          id: string
          is_offline: boolean
          last_edit_reason: string | null
          last_edited_at: string | null
          last_edited_by: string | null
          notes: string | null
          offline_synced_at: string | null
          origin: string
          paid_leave_minutes: number | null
          paused_at: string | null
          prior_pause_seconds: number
          resumed_at: string | null
          start_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          start_geo_reason_text: string | null
          start_geo_status: Database["public"]["Enums"]["geo_status"] | null
          started_at: string
          task_id: string | null
          updated_at: string
          user_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "time_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      punch_admin_void_for_redo: {
        Args: { _id: string; _reason: string }
        Returns: {
          company_id: string
          created_at: string
          created_by: string | null
          effective_minutes: number | null
          end_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          end_geo_reason_text: string | null
          end_geo_status: Database["public"]["Enums"]["geo_status"] | null
          ended_at: string | null
          entry_kind: string
          geo_policy_version: number | null
          id: string
          is_offline: boolean
          last_edit_reason: string | null
          last_edited_at: string | null
          last_edited_by: string | null
          notes: string | null
          offline_synced_at: string | null
          origin: string
          paid_leave_minutes: number | null
          paused_at: string | null
          prior_pause_seconds: number
          resumed_at: string | null
          start_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          start_geo_reason_text: string | null
          start_geo_status: Database["public"]["Enums"]["geo_status"] | null
          started_at: string
          task_id: string | null
          updated_at: string
          user_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "time_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      punch_arrival_v2: { Args: { p_input: Json }; Returns: Json }
      punch_audit_list: {
        Args: { _time_entry_id: string }
        Returns: {
          action: string
          changed_at: string
          changed_by: string
          changes: NonNullable<Json>
          company_id: string
          id: string
          reason: string
          time_entry_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "time_entries_audit"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      punch_departure_v2: { Args: { p_input: Json }; Returns: Json }
      punch_employee_manual_end: {
        Args: {
          _complete_task?: boolean
          _ended_at: string
          _reason?: string
          _time_entry_id: string
        }
        Returns: {
          company_id: string
          created_at: string
          created_by: string | null
          effective_minutes: number | null
          end_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          end_geo_reason_text: string | null
          end_geo_status: Database["public"]["Enums"]["geo_status"] | null
          ended_at: string | null
          entry_kind: string
          geo_policy_version: number | null
          id: string
          is_offline: boolean
          last_edit_reason: string | null
          last_edited_at: string | null
          last_edited_by: string | null
          notes: string | null
          offline_synced_at: string | null
          origin: string
          paid_leave_minutes: number | null
          paused_at: string | null
          prior_pause_seconds: number
          resumed_at: string | null
          start_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          start_geo_reason_text: string | null
          start_geo_status: Database["public"]["Enums"]["geo_status"] | null
          started_at: string
          task_id: string | null
          updated_at: string
          user_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "time_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      punch_employee_manual_start: {
        Args: { _started_at: string; _task_id: string }
        Returns: {
          company_id: string
          created_at: string
          created_by: string | null
          effective_minutes: number | null
          end_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          end_geo_reason_text: string | null
          end_geo_status: Database["public"]["Enums"]["geo_status"] | null
          ended_at: string | null
          entry_kind: string
          geo_policy_version: number | null
          id: string
          is_offline: boolean
          last_edit_reason: string | null
          last_edited_at: string | null
          last_edited_by: string | null
          notes: string | null
          offline_synced_at: string | null
          origin: string
          paid_leave_minutes: number | null
          paused_at: string | null
          prior_pause_seconds: number
          resumed_at: string | null
          start_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          start_geo_reason_text: string | null
          start_geo_status: Database["public"]["Enums"]["geo_status"] | null
          started_at: string
          task_id: string | null
          updated_at: string
          user_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "time_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      punch_employee_regularize: {
        Args: {
          _ended_at?: string
          _reason?: string
          _started_at: string
          _task_id: string
        }
        Returns: {
          company_id: string
          created_at: string
          created_by: string | null
          effective_minutes: number | null
          end_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          end_geo_reason_text: string | null
          end_geo_status: Database["public"]["Enums"]["geo_status"] | null
          ended_at: string | null
          entry_kind: string
          geo_policy_version: number | null
          id: string
          is_offline: boolean
          last_edit_reason: string | null
          last_edited_at: string | null
          last_edited_by: string | null
          notes: string | null
          offline_synced_at: string | null
          origin: string
          paid_leave_minutes: number | null
          paused_at: string | null
          prior_pause_seconds: number
          resumed_at: string | null
          start_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          start_geo_reason_text: string | null
          start_geo_status: Database["public"]["Enums"]["geo_status"] | null
          started_at: string
          task_id: string | null
          updated_at: string
          user_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "time_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      punch_manual_end: {
        Args: { _task_id: string }
        Returns: {
          company_id: string
          created_at: string
          created_by: string | null
          effective_minutes: number | null
          end_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          end_geo_reason_text: string | null
          end_geo_status: Database["public"]["Enums"]["geo_status"] | null
          ended_at: string | null
          entry_kind: string
          geo_policy_version: number | null
          id: string
          is_offline: boolean
          last_edit_reason: string | null
          last_edited_at: string | null
          last_edited_by: string | null
          notes: string | null
          offline_synced_at: string | null
          origin: string
          paid_leave_minutes: number | null
          paused_at: string | null
          prior_pause_seconds: number
          resumed_at: string | null
          start_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          start_geo_reason_text: string | null
          start_geo_status: Database["public"]["Enums"]["geo_status"] | null
          started_at: string
          task_id: string | null
          updated_at: string
          user_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "time_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      punch_manual_start: {
        Args: { _task_id: string }
        Returns: {
          company_id: string
          created_at: string
          created_by: string | null
          effective_minutes: number | null
          end_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          end_geo_reason_text: string | null
          end_geo_status: Database["public"]["Enums"]["geo_status"] | null
          ended_at: string | null
          entry_kind: string
          geo_policy_version: number | null
          id: string
          is_offline: boolean
          last_edit_reason: string | null
          last_edited_at: string | null
          last_edited_by: string | null
          notes: string | null
          offline_synced_at: string | null
          origin: string
          paid_leave_minutes: number | null
          paused_at: string | null
          prior_pause_seconds: number
          resumed_at: string | null
          start_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          start_geo_reason_text: string | null
          start_geo_status: Database["public"]["Enums"]["geo_status"] | null
          started_at: string
          task_id: string | null
          updated_at: string
          user_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "time_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      punch_offline_settings: { Args: { _company_id: string }; Returns: Json }
      punch_offline_sync_v1: { Args: { p_input: Json }; Returns: Json }
      punch_open_entries_list: { Args: { _company_id?: string }; Returns: Json }
      punch_open_entry_request_help: {
        Args: {
          _attempted_task_id?: string
          _correlation_id?: string
          _time_entry_id: string
        }
        Returns: Json
      }
      punch_open_entry_self: { Args: Record<PropertyKey, never>; Returns: Json }
      punch_paid_leave_create: {
        Args: { _payload: Json; _reason: string }
        Returns: {
          company_id: string
          created_at: string
          created_by: string | null
          effective_minutes: number | null
          end_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          end_geo_reason_text: string | null
          end_geo_status: Database["public"]["Enums"]["geo_status"] | null
          ended_at: string | null
          entry_kind: string
          geo_policy_version: number | null
          id: string
          is_offline: boolean
          last_edit_reason: string | null
          last_edited_at: string | null
          last_edited_by: string | null
          notes: string | null
          offline_synced_at: string | null
          origin: string
          paid_leave_minutes: number | null
          paused_at: string | null
          prior_pause_seconds: number
          resumed_at: string | null
          start_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          start_geo_reason_text: string | null
          start_geo_status: Database["public"]["Enums"]["geo_status"] | null
          started_at: string
          task_id: string | null
          updated_at: string
          user_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "time_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      punch_pause: {
        Args: { _note?: string }
        Returns: {
          company_id: string
          created_at: string
          created_by: string | null
          effective_minutes: number | null
          end_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          end_geo_reason_text: string | null
          end_geo_status: Database["public"]["Enums"]["geo_status"] | null
          ended_at: string | null
          entry_kind: string
          geo_policy_version: number | null
          id: string
          is_offline: boolean
          last_edit_reason: string | null
          last_edited_at: string | null
          last_edited_by: string | null
          notes: string | null
          offline_synced_at: string | null
          origin: string
          paid_leave_minutes: number | null
          paused_at: string | null
          prior_pause_seconds: number
          resumed_at: string | null
          start_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          start_geo_reason_text: string | null
          start_geo_status: Database["public"]["Enums"]["geo_status"] | null
          started_at: string
          task_id: string | null
          updated_at: string
          user_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "time_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      punch_pause_v2: { Args: { p_input: Json }; Returns: Json }
      punch_period_is_closed: {
        Args: { _at: string; _company_id: string; _user_id: string }
        Returns: boolean
      }
      punch_recover_open_entry: {
        Args: {
          _complete_task?: boolean
          _ended_at: string
          _reason_code: string
          _reason_text?: string
          _time_entry_id: string
        }
        Returns: Json
      }
      punch_resume: {
        Args: Record<PropertyKey, never>
        Returns: {
          company_id: string
          created_at: string
          created_by: string | null
          effective_minutes: number | null
          end_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          end_geo_reason_text: string | null
          end_geo_status: Database["public"]["Enums"]["geo_status"] | null
          ended_at: string | null
          entry_kind: string
          geo_policy_version: number | null
          id: string
          is_offline: boolean
          last_edit_reason: string | null
          last_edited_at: string | null
          last_edited_by: string | null
          notes: string | null
          offline_synced_at: string | null
          origin: string
          paid_leave_minutes: number | null
          paused_at: string | null
          prior_pause_seconds: number
          resumed_at: string | null
          start_geo_reason_code:
            | Database["public"]["Enums"]["geo_reason_code"]
            | null
          start_geo_reason_text: string | null
          start_geo_status: Database["public"]["Enums"]["geo_status"] | null
          started_at: string
          task_id: string | null
          updated_at: string
          user_id: string
          void_reason: string | null
          voided_at: string | null
          voided_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "time_entries"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      punch_resume_v2: { Args: { p_input: Json }; Returns: Json }
      punch_start_v2: { Args: { p_input: Json }; Returns: Json }
      punch_stop_v2: { Args: { p_input: Json }; Returns: Json }
      recalculate_period: {
        Args: {
          _company_id: string
          _from: string
          _reason: string
          _to: string
        }
        Returns: number
      }
      recurrence_edit_undo_apply: { Args: { _id: string }; Returns: Json }
      recurrence_end: {
        Args: { _cancel_future?: boolean; _id: string; _reason: string }
        Returns: {
          absence_grace_minutes: number
          assigned_to: string | null
          client_id: string | null
          company_id: string
          created_at: string
          created_by: string | null
          custom_cron: string | null
          description: string | null
          duration_minutes: number
          end_date: string | null
          ended_at: string | null
          ended_reason: string | null
          frequency: Database["public"]["Enums"]["recurrence_frequency"]
          id: string
          interval_weeks: number
          location: string | null
          monthly_rule: NonNullable<Json>
          priority: string
          punch_mode_override: Database["public"]["Enums"]["punch_mode"] | null
          schedule_name: string | null
          schedule_rules: NonNullable<Json>
          scheduled_time: string | null
          selected_dates: string[]
          start_date: string
          status: Database["public"]["Enums"]["recurrence_status"]
          task_group_id: string | null
          title: string
          updated_at: string
          weekdays: number[]
        }
        SetofOptions: {
          from: "*"
          to: "task_recurrences"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      recurrence_extend_horizon: {
        Args: { _days_ahead?: number; _limit?: number }
        Returns: number
      }
      recurrence_materialize: {
        Args: {
          _company_id?: string
          _days_ahead?: number
          _recurrence_id?: string
        }
        Returns: number
      }
      recurrence_materialize_core: {
        Args: {
          _company_id?: string
          _days_ahead?: number
          _recurrence_id?: string
        }
        Returns: number
      }
      recurrence_reassign: {
        Args: { _new_user: string; _scope?: string; _task_id: string }
        Returns: number
      }
      recurrence_update: {
        Args: {
          _from_task?: string
          _id: string
          _payload: Json
          _scope?: string
        }
        Returns: number
      }
      recurrence_update_occurrence: {
        Args: { _payload: Json; _task_id: string }
        Returns: {
          absence_grace_minutes: number
          absence_justified: boolean | null
          absence_reason: string | null
          absence_source: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_to: string | null
          authorized_at: string | null
          authorized_by: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          client_id: string | null
          company_id: string
          completed_at: string | null
          created_at: string
          created_by: string
          deleted_at: string | null
          deleted_by: string | null
          delivery_report_required: boolean | null
          description: string | null
          due_at: string | null
          id: string
          late_notified_at: string | null
          location: string | null
          marked_absent_at: string | null
          marked_absent_by: string | null
          no_start_reason: string | null
          no_start_reason_at: string | null
          no_start_reason_by: string | null
          notes: string | null
          priority: Database["public"]["Enums"]["task_priority"]
          punch_mode_override: Database["public"]["Enums"]["punch_mode"] | null
          recurrence_date: string | null
          recurrence_id: string | null
          refusal_reason: string | null
          refused_at: string | null
          refused_by: string | null
          schedule_change_needs_reassignment: boolean | null
          schedule_change_requested_date: string | null
          schedule_change_requested_time: string | null
          schedule_change_suggested_employee_id: string | null
          schedule_change_suggested_employee_name: string | null
          schedule_name: string | null
          scheduled_end: string | null
          scheduled_for: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["task_status"]
          task_group_id: string | null
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "tasks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      register_support_attachment: {
        Args: {
          _file_name: string
          _mime_type: string
          _sha256_hex: string
          _size_bytes: number
          _storage_path: string
          _ticket_id: string
        }
        Returns: string
      }
      remove_member: {
        Args: { _company_id: string; _user_id: string }
        Returns: undefined
      }
      reopen_support_ticket: {
        Args: { _reason: string; _ticket_id: string }
        Returns: undefined
      }
      reopen_support_ticket_with_message: {
        Args: {
          _assigned_user_id?: string
          _destination_type: string
          _message: string
          _technical_context?: Json
          _ticket_id: string
        }
        Returns: string
      }
      resend_invite: {
        Args: { _invite_id: string }
        Returns: {
          company_id: string
          email: string
          expires_at: string
          id: string
          last_sent_at: string
          role: Database["public"]["Enums"]["app_role"]
          send_count: number
          token: string
          was_expired: boolean
          was_revoked: boolean
        }[]
      }
      resolve_billing_rule: { Args: { _time_entry_id: string }; Returns: Json }
      resolve_effective_compensation: {
        Args: {
          _client_id?: string
          _company_id?: string
          _employee_id: string
        }
        Returns: Json
      }
      resolve_support_ticket_by_manager: {
        Args: { _resolution: string; _ticket_id: string }
        Returns: undefined
      }
      resolve_ticket_whatsapp_recipient: {
        Args: { _ticket_id: string }
        Returns: {
          phone: string
          reason: string
          user_id: string
        }[]
      }
      resolve_vacation_approver: {
        Args: { _company_id: string; _user_id: string }
        Returns: string
      }
      restaurant_assert_operator: {
        Args: { _company: string }
        Returns: boolean
      }
      restaurant_menu_storage_can_write: {
        Args: { _name: string }
        Returns: boolean
      }
      restaurant_order_cancel: {
        Args: { _order_id: string; _reason: string }
        Returns: Json
      }
      restaurant_order_create: {
        Args: {
          _company_id: string
          _idempotency_key: string
          _items: Json
          _order: Json
          _payment: Json
        }
        Returns: Json
      }
      restaurant_order_pay: {
        Args: { _order_id: string; _payment: Json }
        Returns: Json
      }
      restaurant_order_set_status: {
        Args: { _order_id: string; _status: string }
        Returns: Json
      }
      retail_assert_unit_operator: {
        Args: { _require_active?: boolean; _unit_id: string }
        Returns: Record<string, unknown>
      }
      retail_cash_close: {
        Args: { _counted_cash: number; _notes?: string; _session_id: string }
        Returns: Json
      }
      retail_cash_move: {
        Args: {
          _amount: number
          _idempotency_key?: string
          _kind: string
          _reason: string
          _session_id: string
        }
        Returns: Json
      }
      retail_cash_open: {
        Args: { _notes?: string; _opening_amount: number; _unit_id: string }
        Returns: Json
      }
      retail_cash_session_totals: {
        Args: { _session_id: string }
        Returns: Json
      }
      retail_sale_cancel: {
        Args: { _reason: string; _sale_id: string }
        Returns: Json
      }
      retail_sale_create: {
        Args: {
          _customer?: Json
          _discount?: number
          _idempotency_key?: string
          _items: Json
          _payments: Json
          _unit_id: string
        }
        Returns: Json
      }
      retail_stock_move: {
        Args: {
          _idempotency_key?: string
          _kind: string
          _product_id: string
          _quantity: number
          _reason: string
          _related_unit_id?: string
          _unit_id: string
        }
        Returns: Json
      }
      return_support_ticket_to_manager: {
        Args: { _reason: string; _ticket_id: string }
        Returns: undefined
      }
      set_current_company: { Args: { _company_id: string }; Returns: string }
      set_member_role: {
        Args: {
          _company_id: string
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: undefined
      }
      support_archive_ticket: {
        Args: { _reason?: string; _ticket_id: string }
        Returns: {
          archived_at: string | null
          archived_by: string | null
          assigned_user_id: string | null
          closed_at: string | null
          closed_by: string | null
          company_id: string
          created_at: string
          created_by_role: string | null
          current_owner_role: string
          description: string
          destination_code: string
          destination_type: string | null
          escalated_at: string | null
          escalated_by: string | null
          escalated_to_super_admin: boolean
          escalation_reason: string | null
          first_response_at: string | null
          id: string
          internal_resolution: string | null
          module: string | null
          norm_title: string | null
          page_url: string | null
          primary_ticket_id: string | null
          priority: Database["public"]["Enums"]["support_ticket_priority"]
          problem_action: string | null
          problem_entity: string | null
          problem_keywords: string[]
          requester_user_id: string
          resolved_at: string | null
          returned_to_manager_at: string | null
          returned_to_manager_by: string | null
          route: string | null
          search_norm: string | null
          status: Database["public"]["Enums"]["support_ticket_status"]
          support_level: string
          technical_context: NonNullable<Json>
          technical_summary: string | null
          ticket_number: string
          title: string
          type: Database["public"]["Enums"]["support_ticket_type"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "support_tickets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      support_can_close_ticket: {
        Args: { _ticket_id: string; _user_id: string }
        Returns: boolean
      }
      support_can_serve_ticket: {
        Args: { _ticket_id: string; _user_id: string }
        Returns: boolean
      }
      support_claim_ticket: {
        Args: { _ticket_id: string }
        Returns: {
          archived_at: string | null
          archived_by: string | null
          assigned_user_id: string | null
          closed_at: string | null
          closed_by: string | null
          company_id: string
          created_at: string
          created_by_role: string | null
          current_owner_role: string
          description: string
          destination_code: string
          destination_type: string | null
          escalated_at: string | null
          escalated_by: string | null
          escalated_to_super_admin: boolean
          escalation_reason: string | null
          first_response_at: string | null
          id: string
          internal_resolution: string | null
          module: string | null
          norm_title: string | null
          page_url: string | null
          primary_ticket_id: string | null
          priority: Database["public"]["Enums"]["support_ticket_priority"]
          problem_action: string | null
          problem_entity: string | null
          problem_keywords: string[]
          requester_user_id: string
          resolved_at: string | null
          returned_to_manager_at: string | null
          returned_to_manager_by: string | null
          route: string | null
          search_norm: string | null
          status: Database["public"]["Enums"]["support_ticket_status"]
          support_level: string
          technical_context: NonNullable<Json>
          technical_summary: string | null
          ticket_number: string
          title: string
          type: Database["public"]["Enums"]["support_ticket_type"]
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "support_tickets"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      support_delete_attachment: {
        Args: { _attachment_id: string }
        Returns: string
      }
      support_detect_action: {
        Args: { _kw: string[]; _norm: string }
        Returns: string
      }
      support_detect_entity: {
        Args: { _kw: string[]; _norm: string }
        Returns: string
      }
      support_duplicate_clusters: { Args: { _days?: number }; Returns: Json }
      support_find_similar: {
        Args: {
          _company_id: string
          _description: string
          _destination_code?: string
          _limit?: number
          _module?: string
          _route?: string
          _title: string
          _type: Database["public"]["Enums"]["support_ticket_type"]
        }
        Returns: Json
      }
      support_has_destination_access: {
        Args: {
          _company_id: string
          _destination_code: string
          _user_id: string
        }
        Returns: boolean
      }
      support_keywords: { Args: { _t: string }; Returns: string[] }
      support_link_tickets: {
        Args: {
          _note?: string
          _related_ticket_id: string
          _relation?: string
          _ticket_id: string
        }
        Returns: string
      }
      support_norm: { Args: { _t: string }; Returns: string }
      support_notify_affected: {
        Args: { _message: string; _ticket_id: string }
        Returns: number
      }
      support_notify_destination: {
        Args: {
          _body: string
          _company_id: string
          _destination_code: string
          _event?: Database["public"]["Enums"]["notification_event"]
          _priority?: Database["public"]["Enums"]["notification_priority"]
          _ticket_id: string
          _title: string
        }
        Returns: number
      }
      support_notify_managers: {
        Args: {
          _body: string
          _company_id: string
          _event: Database["public"]["Enums"]["notification_event"]
          _priority?: Database["public"]["Enums"]["notification_priority"]
          _ticket_id: string
          _title: string
        }
        Returns: number
      }
      support_notify_super_admins: {
        Args: {
          _body: string
          _company_id: string
          _event: Database["public"]["Enums"]["notification_event"]
          _priority?: Database["public"]["Enums"]["notification_priority"]
          _ticket_id: string
          _title: string
        }
        Returns: number
      }
      support_notify_user: {
        Args: {
          _body: string
          _company_id: string
          _event: Database["public"]["Enums"]["notification_event"]
          _priority?: Database["public"]["Enums"]["notification_priority"]
          _ticket_id: string
          _title: string
          _user_id: string
        }
        Returns: string
      }
      support_related_tickets: { Args: { _ticket_id: string }; Returns: Json }
      support_report_same_problem: {
        Args: { _note?: string; _ticket_id: string }
        Returns: Json
      }
      support_requester_reopen: {
        Args: { _message: string; _ticket_id: string }
        Returns: string
      }
      support_set_ticket_destination: {
        Args: {
          _destination_code: string
          _reason?: string
          _ticket_id: string
        }
        Returns: undefined
      }
      support_sync_ticket_notifications: {
        Args: { _claimed_by: string; _ticket_id: string }
        Returns: number
      }
      support_ticket_log_event: {
        Args: {
          _after: Json
          _before: Json
          _company_id: string
          _event_type: string
          _metadata?: Json
          _ticket_id: string
        }
        Returns: string
      }
      support_unlink_tickets: { Args: { _link_id: string }; Returns: boolean }
      task_absence_allowed_at: {
        Args: {
          _due_at: string
          _recurrence_date: string
          _scheduled_for: string
        }
        Returns: string
      }
      task_add_completion_note: {
        Args: { _note: string; _task_id: string }
        Returns: {
          action_scope: string | null
          actor_role: string
          actor_user_id: string
          company_id: string
          created_at: string
          event: string
          id: string
          new_archived: boolean | null
          new_status: Database["public"]["Enums"]["task_status"] | null
          occurrence_date: string | null
          previous_archived: boolean | null
          previous_status: Database["public"]["Enums"]["task_status"] | null
          reason: string | null
          recurrence_id: string | null
          schedule_change_needs_reassignment: boolean | null
          schedule_change_requested_date: string | null
          schedule_change_requested_time: string | null
          schedule_change_suggested_employee_id: string | null
          schedule_change_suggested_employee_name: string | null
          task_id: string
        }
        SetofOptions: {
          from: "*"
          to: "task_audit_events"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      task_archive: {
        Args: { _archive?: boolean; _task_id: string }
        Returns: {
          absence_grace_minutes: number
          absence_justified: boolean | null
          absence_reason: string | null
          absence_source: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_to: string | null
          authorized_at: string | null
          authorized_by: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          client_id: string | null
          company_id: string
          completed_at: string | null
          created_at: string
          created_by: string
          deleted_at: string | null
          deleted_by: string | null
          delivery_report_required: boolean | null
          description: string | null
          due_at: string | null
          id: string
          late_notified_at: string | null
          location: string | null
          marked_absent_at: string | null
          marked_absent_by: string | null
          no_start_reason: string | null
          no_start_reason_at: string | null
          no_start_reason_by: string | null
          notes: string | null
          priority: Database["public"]["Enums"]["task_priority"]
          punch_mode_override: Database["public"]["Enums"]["punch_mode"] | null
          recurrence_date: string | null
          recurrence_id: string | null
          refusal_reason: string | null
          refused_at: string | null
          refused_by: string | null
          schedule_change_needs_reassignment: boolean | null
          schedule_change_requested_date: string | null
          schedule_change_requested_time: string | null
          schedule_change_suggested_employee_id: string | null
          schedule_change_suggested_employee_name: string | null
          schedule_name: string | null
          scheduled_end: string | null
          scheduled_for: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["task_status"]
          task_group_id: string | null
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "tasks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      task_cancel: {
        Args: { _reason: string; _task_id: string }
        Returns: {
          absence_grace_minutes: number
          absence_justified: boolean | null
          absence_reason: string | null
          absence_source: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_to: string | null
          authorized_at: string | null
          authorized_by: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          client_id: string | null
          company_id: string
          completed_at: string | null
          created_at: string
          created_by: string
          deleted_at: string | null
          deleted_by: string | null
          delivery_report_required: boolean | null
          description: string | null
          due_at: string | null
          id: string
          late_notified_at: string | null
          location: string | null
          marked_absent_at: string | null
          marked_absent_by: string | null
          no_start_reason: string | null
          no_start_reason_at: string | null
          no_start_reason_by: string | null
          notes: string | null
          priority: Database["public"]["Enums"]["task_priority"]
          punch_mode_override: Database["public"]["Enums"]["punch_mode"] | null
          recurrence_date: string | null
          recurrence_id: string | null
          refusal_reason: string | null
          refused_at: string | null
          refused_by: string | null
          schedule_change_needs_reassignment: boolean | null
          schedule_change_requested_date: string | null
          schedule_change_requested_time: string | null
          schedule_change_suggested_employee_id: string | null
          schedule_change_suggested_employee_name: string | null
          schedule_name: string | null
          scheduled_end: string | null
          scheduled_for: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["task_status"]
          task_group_id: string | null
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "tasks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      task_cancel_with_schedule_request: {
        Args: {
          _needs_reassignment: boolean
          _reason: string
          _requested_date: string
          _requested_time?: string
          _suggested_employee_id?: string
          _suggested_employee_name?: string
          _task_id: string
        }
        Returns: {
          absence_grace_minutes: number
          absence_justified: boolean | null
          absence_reason: string | null
          absence_source: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_to: string | null
          authorized_at: string | null
          authorized_by: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          client_id: string | null
          company_id: string
          completed_at: string | null
          created_at: string
          created_by: string
          deleted_at: string | null
          deleted_by: string | null
          delivery_report_required: boolean | null
          description: string | null
          due_at: string | null
          id: string
          late_notified_at: string | null
          location: string | null
          marked_absent_at: string | null
          marked_absent_by: string | null
          no_start_reason: string | null
          no_start_reason_at: string | null
          no_start_reason_by: string | null
          notes: string | null
          priority: Database["public"]["Enums"]["task_priority"]
          punch_mode_override: Database["public"]["Enums"]["punch_mode"] | null
          recurrence_date: string | null
          recurrence_id: string | null
          refusal_reason: string | null
          refused_at: string | null
          refused_by: string | null
          schedule_change_needs_reassignment: boolean | null
          schedule_change_requested_date: string | null
          schedule_change_requested_time: string | null
          schedule_change_suggested_employee_id: string | null
          schedule_change_suggested_employee_name: string | null
          schedule_name: string | null
          scheduled_end: string | null
          scheduled_for: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["task_status"]
          task_group_id: string | null
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "tasks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      task_delivery_can_access: {
        Args: { _company_id: string; _task_id: string }
        Returns: boolean
      }
      task_delivery_can_write: {
        Args: { _company_id: string; _task_id: string }
        Returns: boolean
      }
      task_delivery_status: {
        Args: { _task_ids: string[] }
        Returns: {
          report_number: number
          required: boolean
          status: string
          task_id: string
        }[]
      }
      task_effective_punch_mode: {
        Args: { _task_id: string }
        Returns: Database["public"]["Enums"]["punch_mode"]
      }
      task_group_edit_occurrence: {
        Args: {
          _apply_schedule_to_group?: boolean
          _assignees: string[]
          _payload: Json
          _task_id: string
        }
        Returns: Json
      }
      task_group_progress: { Args: { _task_id: string }; Returns: Json }
      task_group_set_client: {
        Args: { _client_id: string; _task_id: string }
        Returns: Json
      }
      task_mark_absent: {
        Args: { _justified?: boolean; _reason: string; _task_id: string }
        Returns: {
          absence_grace_minutes: number
          absence_justified: boolean | null
          absence_reason: string | null
          absence_source: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_to: string | null
          authorized_at: string | null
          authorized_by: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          client_id: string | null
          company_id: string
          completed_at: string | null
          created_at: string
          created_by: string
          deleted_at: string | null
          deleted_by: string | null
          delivery_report_required: boolean | null
          description: string | null
          due_at: string | null
          id: string
          late_notified_at: string | null
          location: string | null
          marked_absent_at: string | null
          marked_absent_by: string | null
          no_start_reason: string | null
          no_start_reason_at: string | null
          no_start_reason_by: string | null
          notes: string | null
          priority: Database["public"]["Enums"]["task_priority"]
          punch_mode_override: Database["public"]["Enums"]["punch_mode"] | null
          recurrence_date: string | null
          recurrence_id: string | null
          refusal_reason: string | null
          refused_at: string | null
          refused_by: string | null
          schedule_change_needs_reassignment: boolean | null
          schedule_change_requested_date: string | null
          schedule_change_requested_time: string | null
          schedule_change_suggested_employee_id: string | null
          schedule_change_suggested_employee_name: string | null
          schedule_name: string | null
          scheduled_end: string | null
          scheduled_for: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["task_status"]
          task_group_id: string | null
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "tasks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      task_reassign_from_refusal: {
        Args: { _new_user: string; _task_id: string }
        Returns: {
          absence_grace_minutes: number
          absence_justified: boolean | null
          absence_reason: string | null
          absence_source: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_to: string | null
          authorized_at: string | null
          authorized_by: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          client_id: string | null
          company_id: string
          completed_at: string | null
          created_at: string
          created_by: string
          deleted_at: string | null
          deleted_by: string | null
          delivery_report_required: boolean | null
          description: string | null
          due_at: string | null
          id: string
          late_notified_at: string | null
          location: string | null
          marked_absent_at: string | null
          marked_absent_by: string | null
          no_start_reason: string | null
          no_start_reason_at: string | null
          no_start_reason_by: string | null
          notes: string | null
          priority: Database["public"]["Enums"]["task_priority"]
          punch_mode_override: Database["public"]["Enums"]["punch_mode"] | null
          recurrence_date: string | null
          recurrence_id: string | null
          refusal_reason: string | null
          refused_at: string | null
          refused_by: string | null
          schedule_change_needs_reassignment: boolean | null
          schedule_change_requested_date: string | null
          schedule_change_requested_time: string | null
          schedule_change_suggested_employee_id: string | null
          schedule_change_suggested_employee_name: string | null
          schedule_name: string | null
          scheduled_end: string | null
          scheduled_for: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["task_status"]
          task_group_id: string | null
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "tasks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      task_recurrences_canonical_key: {
        Args: {
          _assigned_to: string
          _client_id: string
          _company_id: string
          _end_date: string
          _frequency: Database["public"]["Enums"]["recurrence_frequency"]
          _interval_weeks: number
          _monthly_rule: Json
          _scheduled_time: string
          _start_date: string
          _title: string
          _weekdays: number[]
        }
        Returns: string
      }
      task_request_authorization: {
        Args: { _note?: string; _task_id: string }
        Returns: {
          absence_grace_minutes: number
          absence_justified: boolean | null
          absence_reason: string | null
          absence_source: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_to: string | null
          authorized_at: string | null
          authorized_by: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          client_id: string | null
          company_id: string
          completed_at: string | null
          created_at: string
          created_by: string
          deleted_at: string | null
          deleted_by: string | null
          delivery_report_required: boolean | null
          description: string | null
          due_at: string | null
          id: string
          late_notified_at: string | null
          location: string | null
          marked_absent_at: string | null
          marked_absent_by: string | null
          no_start_reason: string | null
          no_start_reason_at: string | null
          no_start_reason_by: string | null
          notes: string | null
          priority: Database["public"]["Enums"]["task_priority"]
          punch_mode_override: Database["public"]["Enums"]["punch_mode"] | null
          recurrence_date: string | null
          recurrence_id: string | null
          refusal_reason: string | null
          refused_at: string | null
          refused_by: string | null
          schedule_change_needs_reassignment: boolean | null
          schedule_change_requested_date: string | null
          schedule_change_requested_time: string | null
          schedule_change_suggested_employee_id: string | null
          schedule_change_suggested_employee_name: string | null
          schedule_name: string | null
          scheduled_end: string | null
          scheduled_for: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["task_status"]
          task_group_id: string | null
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "tasks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      task_schedule_conflicts: {
        Args: {
          _company_id: string
          _exclude_task_id?: string
          _proposals: Json
        }
        Returns: {
          assignee_id: string
          assignee_name: string
          conflicting_client_name: string
          conflicting_end: string
          conflicting_start: string
          conflicting_task_id: string
          conflicting_title: string
          overlap_end: string
          overlap_start: string
          proposed_end: string
          proposed_start: string
        }[]
      }
      task_series_delete: {
        Args: { _reason?: string; _scope?: string; _task_id: string }
        Returns: Json
      }
      task_soft_delete: {
        Args: { _task_id: string }
        Returns: {
          absence_grace_minutes: number
          absence_justified: boolean | null
          absence_reason: string | null
          absence_source: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_to: string | null
          authorized_at: string | null
          authorized_by: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          client_id: string | null
          company_id: string
          completed_at: string | null
          created_at: string
          created_by: string
          deleted_at: string | null
          deleted_by: string | null
          delivery_report_required: boolean | null
          description: string | null
          due_at: string | null
          id: string
          late_notified_at: string | null
          location: string | null
          marked_absent_at: string | null
          marked_absent_by: string | null
          no_start_reason: string | null
          no_start_reason_at: string | null
          no_start_reason_by: string | null
          notes: string | null
          priority: Database["public"]["Enums"]["task_priority"]
          punch_mode_override: Database["public"]["Enums"]["punch_mode"] | null
          recurrence_date: string | null
          recurrence_id: string | null
          refusal_reason: string | null
          refused_at: string | null
          refused_by: string | null
          schedule_change_needs_reassignment: boolean | null
          schedule_change_requested_date: string | null
          schedule_change_requested_time: string | null
          schedule_change_suggested_employee_id: string | null
          schedule_change_suggested_employee_name: string | null
          schedule_name: string | null
          scheduled_end: string | null
          scheduled_for: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["task_status"]
          task_group_id: string | null
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "tasks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      task_timing_is_manual: { Args: { _client_id: string }; Returns: boolean }
      task_transition: {
        Args: { _action: string; _reason?: string; _task_id: string }
        Returns: {
          absence_grace_minutes: number
          absence_justified: boolean | null
          absence_reason: string | null
          absence_source: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_to: string | null
          authorized_at: string | null
          authorized_by: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          client_id: string | null
          company_id: string
          completed_at: string | null
          created_at: string
          created_by: string
          deleted_at: string | null
          deleted_by: string | null
          delivery_report_required: boolean | null
          description: string | null
          due_at: string | null
          id: string
          late_notified_at: string | null
          location: string | null
          marked_absent_at: string | null
          marked_absent_by: string | null
          no_start_reason: string | null
          no_start_reason_at: string | null
          no_start_reason_by: string | null
          notes: string | null
          priority: Database["public"]["Enums"]["task_priority"]
          punch_mode_override: Database["public"]["Enums"]["punch_mode"] | null
          recurrence_date: string | null
          recurrence_id: string | null
          refusal_reason: string | null
          refused_at: string | null
          refused_by: string | null
          schedule_change_needs_reassignment: boolean | null
          schedule_change_requested_date: string | null
          schedule_change_requested_time: string | null
          schedule_change_suggested_employee_id: string | null
          schedule_change_suggested_employee_name: string | null
          schedule_name: string | null
          scheduled_end: string | null
          scheduled_for: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["task_status"]
          task_group_id: string | null
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "tasks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      task_transition_with_schedule_request: {
        Args: {
          _action: string
          _needs_reassignment: boolean
          _reason: string
          _requested_date: string
          _requested_time?: string
          _suggested_employee_id?: string
          _suggested_employee_name?: string
          _task_id: string
        }
        Returns: {
          absence_grace_minutes: number
          absence_justified: boolean | null
          absence_reason: string | null
          absence_source: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_to: string | null
          authorized_at: string | null
          authorized_by: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          client_id: string | null
          company_id: string
          completed_at: string | null
          created_at: string
          created_by: string
          deleted_at: string | null
          deleted_by: string | null
          delivery_report_required: boolean | null
          description: string | null
          due_at: string | null
          id: string
          late_notified_at: string | null
          location: string | null
          marked_absent_at: string | null
          marked_absent_by: string | null
          no_start_reason: string | null
          no_start_reason_at: string | null
          no_start_reason_by: string | null
          notes: string | null
          priority: Database["public"]["Enums"]["task_priority"]
          punch_mode_override: Database["public"]["Enums"]["punch_mode"] | null
          recurrence_date: string | null
          recurrence_id: string | null
          refusal_reason: string | null
          refused_at: string | null
          refused_by: string | null
          schedule_change_needs_reassignment: boolean | null
          schedule_change_requested_date: string | null
          schedule_change_requested_time: string | null
          schedule_change_suggested_employee_id: string | null
          schedule_change_suggested_employee_name: string | null
          schedule_name: string | null
          scheduled_end: string | null
          scheduled_for: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["task_status"]
          task_group_id: string | null
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "tasks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      task_update_absence: {
        Args: { _justified: boolean; _reason: string; _task_id: string }
        Returns: {
          absence_grace_minutes: number
          absence_justified: boolean | null
          absence_reason: string | null
          absence_source: string | null
          archived_at: string | null
          archived_by: string | null
          assigned_to: string | null
          authorized_at: string | null
          authorized_by: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          client_id: string | null
          company_id: string
          completed_at: string | null
          created_at: string
          created_by: string
          deleted_at: string | null
          deleted_by: string | null
          delivery_report_required: boolean | null
          description: string | null
          due_at: string | null
          id: string
          late_notified_at: string | null
          location: string | null
          marked_absent_at: string | null
          marked_absent_by: string | null
          no_start_reason: string | null
          no_start_reason_at: string | null
          no_start_reason_by: string | null
          notes: string | null
          priority: Database["public"]["Enums"]["task_priority"]
          punch_mode_override: Database["public"]["Enums"]["punch_mode"] | null
          recurrence_date: string | null
          recurrence_id: string | null
          refusal_reason: string | null
          refused_at: string | null
          refused_by: string | null
          schedule_change_needs_reassignment: boolean | null
          schedule_change_requested_date: string | null
          schedule_change_requested_time: string | null
          schedule_change_suggested_employee_id: string | null
          schedule_change_suggested_employee_name: string | null
          schedule_name: string | null
          scheduled_end: string | null
          scheduled_for: string | null
          started_at: string | null
          status: Database["public"]["Enums"]["task_status"]
          task_group_id: string | null
          title: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "tasks"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      tasks_sweep_absent: { Args: { _company_id?: string }; Returns: number }
      tasks_timing_modes: {
        Args: { _task_ids: string[] }
        Returns: {
          task_id: string
          timing_mode: string
        }[]
      }
      timesheet_build_snapshot: {
        Args: {
          _company_id: string
          _employee_id: string
          _month: number
          _year: number
        }
        Returns: Json
      }
      timesheet_day_confirm: {
        Args: { _company_id: string; _confirm?: boolean; _work_date: string }
        Returns: undefined
      }
      timesheet_list: {
        Args: { _company_id: string; _month: number; _year: number }
        Returns: {
          calculated_amount: number
          closed_at: string
          currency: string
          current_version: number
          employee_email: string
          employee_id: string
          employee_name: string
          has_signature: boolean
          job_title: string
          paid_days: number
          payment_type: string
          pdf_path: string
          period_id: string
          released_at: string
          signed_at: string
          status: Database["public"]["Enums"]["timesheet_status"]
          worked_minutes: number
        }[]
      }
      timesheet_log_access: {
        Args: { _event: string; _period_id: string }
        Returns: undefined
      }
      timesheet_manager_close: {
        Args: { _period_id: string }
        Returns: undefined
      }
      timesheet_manager_correct: {
        Args: { _changes: Json; _period_id: string; _reason: string }
        Returns: Json
      }
      timesheet_open_month: {
        Args: { _company_id: string; _month: number; _year: number }
        Returns: number
      }
      timesheet_open_month_for: {
        Args: {
          _company_id: string
          _employee_ids: string[]
          _month: number
          _year: number
        }
        Returns: number
      }
      timesheet_operational_list: {
        Args: {
          _client_id?: string
          _company_id: string
          _employee_id?: string
          _from_date?: string
          _from_ts?: string
          _limit?: number
          _offset?: number
          _status?: string
          _task_search?: string
          _to_date?: string
          _to_ts?: string
        }
        Returns: Json
      }
      timesheet_period_ensure: {
        Args: {
          _company_id: string
          _employee_id: string
          _month: number
          _year: number
        }
        Returns: {
          calculated_amount: number | null
          closed_at: string | null
          closed_by: string | null
          company_id: string
          correction_reason: string | null
          correction_requested_at: string | null
          created_at: string
          currency: string
          current_version: number
          employee_id: string
          id: string
          monthly_amount: number | null
          paid_days: number | null
          payment_type_used: string | null
          period_month: number
          period_year: number
          rate_source: string | null
          rate_used: number | null
          released_at: string | null
          released_by: string | null
          signed_at: string | null
          signed_by: string | null
          status: Database["public"]["Enums"]["timesheet_status"]
          updated_at: string
          worked_minutes: number | null
        }
        SetofOptions: {
          from: "*"
          to: "timesheet_periods"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      timesheet_reconciliation_counted_minutes: {
        Args: { _time_entry_id: string }
        Returns: number
      }
      timesheet_reconciliation_decide: {
        Args: {
          _company_id: string
          _decision: string
          _employee_id: string
          _notes?: string
          _task_id: string
          _time_entry_id: string
        }
        Returns: Json
      }
      timesheet_reconciliation_list: {
        Args: {
          _company_id: string
          _employee_id: string
          _from: string
          _to: string
        }
        Returns: Json
      }
      timesheet_reconciliation_mark_vacation: {
        Args: {
          _company_id: string
          _employee_id: string
          _note?: string
          _task_id: string
        }
        Returns: Json
      }
      timesheet_reconciliation_rows: {
        Args: {
          _company_id: string
          _employee_id: string
          _from: string
          _to: string
        }
        Returns: Json[]
      }
      timesheet_register_pdf: {
        Args: { _content_hash: string; _pdf_path: string; _version_id: string }
        Returns: undefined
      }
      timesheet_request_correction: {
        Args: { _period_id: string; _reason: string }
        Returns: undefined
      }
      timesheet_send_to_accounting: {
        Args: { _period_id: string }
        Returns: undefined
      }
      timesheet_sign: {
        Args: { _period_id: string }
        Returns: {
          company_id: string
          content_hash: string | null
          created_at: string
          created_by: string | null
          employee_id: string
          id: string
          initials_url: string | null
          pdf_path: string | null
          period_id: string
          signature_linked_at: string | null
          signature_source: string | null
          signature_url: string | null
          signed_at: string | null
          snapshot: NonNullable<Json>
          version: number
        }
        SetofOptions: {
          from: "*"
          to: "timesheet_period_versions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      timesheet_signature_audit: {
        Args: { _company_id?: string }
        Returns: {
          classification: string
          company_id: string
          employee_id: string
          employee_name: string
          period_id: string
          period_month: number
          period_year: number
          profile_signature_url: string
          signature_created_at: string
          snapshot_signature_url: string
          status: Database["public"]["Enums"]["timesheet_status"]
          validated_at: string
          validated_by: string
          version: number
          version_id: string
        }[]
      }
      timesheet_signature_backfill: {
        Args: { _company_id?: string; _dry_run?: boolean }
        Returns: Json
      }
      update_client_billing: {
        Args: { _client_id: string; _patch: Json; _reason: string }
        Returns: {
          address: string | null
          billing_mode: string
          company_id: string
          contracted_minutes: number | null
          created_at: string
          created_by: string | null
          daily_rate: number | null
          delivery_report_required: boolean
          email: string | null
          fixed_rate: number | null
          geo_address: string | null
          geo_lat: number | null
          geo_lng: number | null
          geo_radius_m: number | null
          habitual_schedule: NonNullable<Json>
          hourly_rate: number | null
          id: string
          instructions: string | null
          is_foreign: boolean
          mixed_base_fixed: number | null
          mixed_extra_hour_rate: number | null
          mixed_included_minutes: number | null
          monthly_rate: number | null
          name: string
          notes: string | null
          phone: string | null
          schedule_notes: string | null
          status: Database["public"]["Enums"]["client_status"]
          timing_mode: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "clients"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_company_finance_settings: {
        Args: { _company_id: string; _patch: Json; _reason: string }
        Returns: {
          billing_active: boolean
          company_id: string
          default_daily_rate: number
          default_fixed_rate: number
          default_hour_rate: number
          default_mixed_base_fixed: number
          default_mixed_extra_hour_rate: number
          default_mixed_included_minutes: number
          default_monthly_rate: number
          default_punch_mode: Database["public"]["Enums"]["punch_mode"]
          default_support_manager_id: string | null
          employee_approver_kind: Database["public"]["Enums"]["employee_approver_kind"]
          employee_approver_user_id: string | null
          geo_default_radius_m: number
          geo_no_location_policy_start: Database["public"]["Enums"]["geo_policy"]
          geo_no_location_policy_stop: Database["public"]["Enums"]["geo_policy"]
          geo_out_of_range_policy_start: Database["public"]["Enums"]["geo_policy"]
          geo_out_of_range_policy_stop: Database["public"]["Enums"]["geo_policy"]
          geo_photo_start_enabled: boolean
          geo_photo_stop_enabled: boolean
          geo_policy_version: number
          geo_required_start: boolean
          geo_required_stop: boolean
          manager_approver_kind: Database["public"]["Enums"]["manager_approver_kind"]
          manager_approver_user_id: string | null
          offline_punch_enabled: boolean
          offline_punch_max_hours: number
          overtime_multiplier: number
          overtime_threshold_minutes: number
          termination_grace_days: number
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "company_hr_settings"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_employee_pay: {
        Args: {
          _company_id: string
          _patch: Json
          _reason: string
          _user_id: string
        }
        Returns: {
          a1_expires_at: string | null
          a1_number: string | null
          access_authorized_until: string | null
          access_blocked_at: string | null
          address_be: string | null
          allowance_meal: number | null
          allowance_other: number | null
          allowance_rent: number | null
          allowance_transport: number | null
          avatar_url: string | null
          birth_date: string | null
          company_id_primary: string | null
          contract_renewal_date: string | null
          contract_type: string | null
          created_at: string
          current_company_id: string | null
          dependents_count: number | null
          driver_license_expires_at: string | null
          driver_license_number: string | null
          first_name: string | null
          full_name: string | null
          health_card_expires_at: string | null
          health_card_number: string | null
          hire_date: string | null
          iban: string | null
          id: string
          initials_url: string | null
          is_active: boolean
          job_title: string | null
          last_name: string | null
          leave_note: string | null
          leave_start: string | null
          leave_type: string | null
          leave_until: string | null
          main_doc_expires_at: string | null
          main_doc_number: string | null
          main_doc_type: string | null
          manual_daily_rate: number | null
          manual_fixed_rate: number | null
          manual_hour_rate: number | null
          manual_hourly_rate: number | null
          manual_mixed_base_fixed: number | null
          manual_mixed_extra_hour_rate: number | null
          manual_mixed_included_minutes: number | null
          manual_monthly_rate: number | null
          marital_status: string | null
          nationality: string | null
          occ_health_last_at: string | null
          occ_health_next_at: string | null
          official_address: string | null
          passport_expires_at: string | null
          passport_number: string | null
          pay_model: string
          pay_rate_source: string
          phone: string | null
          rate_day_be: number | null
          rate_day_foreign: number | null
          rate_hour_week: number | null
          rate_hour_weekend: number | null
          sector: string | null
          signature_url: string | null
          social_security_niss: string | null
          status: string | null
          supervisor_id: string | null
          swift: string | null
          tax_country: string | null
          tax_id_nif: string | null
          team: string | null
          team_number: number | null
          termination_date: string | null
          updated_at: string
          weekly_contracted_hours: number | null
          whatsapp: string | null
          work_location: string | null
        }
        SetofOptions: {
          from: "*"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      update_support_ticket_priority: {
        Args: {
          _new_priority: Database["public"]["Enums"]["support_ticket_priority"]
          _ticket_id: string
        }
        Returns: undefined
      }
      update_support_ticket_status: {
        Args: {
          _new_status: Database["public"]["Enums"]["support_ticket_status"]
          _reason?: string
          _ticket_id: string
        }
        Returns: undefined
      }
      vacation_confirm: {
        Args: { _action: string; _id: string; _reason?: string }
        Returns: {
          assigned_approver_id: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          company_id: string
          created_at: string
          created_by: string | null
          decided_at: string | null
          decided_by: string | null
          decision_reason: string | null
          end_date: string
          forwarded_at: string | null
          forwarded_by: string | null
          id: string
          note: string | null
          prior_validation: boolean
          start_date: string
          status: Database["public"]["Enums"]["vacation_status"]
          updated_at: string
          user_id: string
          validated_by: string | null
          work_location: string | null
        }
        SetofOptions: {
          from: "*"
          to: "vacation_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      vacation_decide: {
        Args: { _action: string; _id: string; _reason?: string }
        Returns: {
          assigned_approver_id: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          company_id: string
          created_at: string
          created_by: string | null
          decided_at: string | null
          decided_by: string | null
          decision_reason: string | null
          end_date: string
          forwarded_at: string | null
          forwarded_by: string | null
          id: string
          note: string | null
          prior_validation: boolean
          start_date: string
          status: Database["public"]["Enums"]["vacation_status"]
          updated_at: string
          user_id: string
          validated_by: string | null
          work_location: string | null
        }
        SetofOptions: {
          from: "*"
          to: "vacation_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      vacation_forward_for_authorization: {
        Args: { _approver_id: string; _id: string; _reason?: string }
        Returns: {
          assigned_approver_id: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          company_id: string
          created_at: string
          created_by: string | null
          decided_at: string | null
          decided_by: string | null
          decision_reason: string | null
          end_date: string
          forwarded_at: string | null
          forwarded_by: string | null
          id: string
          note: string | null
          prior_validation: boolean
          start_date: string
          status: Database["public"]["Enums"]["vacation_status"]
          updated_at: string
          user_id: string
          validated_by: string | null
          work_location: string | null
        }
        SetofOptions: {
          from: "*"
          to: "vacation_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      vacation_manager_queue_claim: {
        Args: { _queue_id: string }
        Returns: {
          claimed_at: string | null
          claimed_by: string | null
          company_id: string
          created_at: string
          entity_id: string | null
          entity_type: string
          expires_at: string | null
          id: string
          kind: string
          last_activity_at: string | null
          resolved_at: string | null
          state: Database["public"]["Enums"]["vacation_manager_queue_state"]
          updated_at: string
          vacation_request_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "vacation_manager_queue"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      vacation_notify_payload: { Args: { _vacation_id: string }; Returns: Json }
      vacation_request_authorization: {
        Args: { _id: string }
        Returns: {
          assigned_approver_id: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          company_id: string
          created_at: string
          created_by: string | null
          decided_at: string | null
          decided_by: string | null
          decision_reason: string | null
          end_date: string
          forwarded_at: string | null
          forwarded_by: string | null
          id: string
          note: string | null
          prior_validation: boolean
          start_date: string
          status: Database["public"]["Enums"]["vacation_status"]
          updated_at: string
          user_id: string
          validated_by: string | null
          work_location: string | null
        }
        SetofOptions: {
          from: "*"
          to: "vacation_requests"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      whatsapp_claim_batch: {
        Args: { _limit?: number }
        Returns: {
          attempts: number
          company_id: string | null
          created_at: string
          dedupe_key: string | null
          event: string
          http_status: number | null
          id: string
          last_error: string | null
          locked_at: string | null
          max_attempts: number
          next_attempt_at: string
          payload: NonNullable<Json>
          recipient_phone: string | null
          recipient_user_id: string | null
          response_body: string | null
          sent_at: string | null
          status: string
          ticket_id: string | null
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "whatsapp_notifications"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      whatsapp_mark_failed: {
        Args: {
          _error: string
          _http_status?: number
          _id: string
          _response?: string
        }
        Returns: undefined
      }
      whatsapp_mark_sent: {
        Args: { _http_status?: number; _id: string; _response?: string }
        Returns: undefined
      }
      whatsapp_requeue: { Args: { _id: string }; Returns: undefined }
      work_item_claim: {
        Args: { _entity_id: string; _entity_type: string; _force?: boolean }
        Returns: Json
      }
      work_item_in_progress: {
        Args: { _company_id: string }
        Returns: {
          claimed_at: string
          entity_id: string
          entity_type: string
          expires_at: string
          holder_id: string
          holder_name: string
          label: string
          last_activity_at: string
        }[]
      }
      work_item_release: {
        Args: { _entity_id: string; _entity_type: string; _reason?: string }
        Returns: boolean
      }
      work_item_reservation_ttl: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      work_item_touch: {
        Args: { _entity_id: string; _entity_type: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role:
        | "super_admin"
        | "manager"
        | "employee"
        | "owner"
        | "accountant"
        | "secretary"
      client_status: "ativo" | "inativo"
      commercial_client_status: "lead" | "negotiation" | "active" | "inactive"
      company_status: "pending" | "active" | "suspended"
      contract_service:
        | "whatsapp"
        | "instagram"
        | "website"
        | "dashboard"
        | "ai_support"
        | "reports"
        | "scheduling"
      contract_status:
        | "draft"
        | "sent"
        | "signed"
        | "implementation"
        | "promo_period"
        | "active"
        | "suspended"
        | "cancelled"
      employee_approver_kind:
        | "manager"
        | "supervisor"
        | "owner"
        | "specific_user"
      fuel_card_status: "ativo" | "inativo"
      fuel_purpose: "profissional" | "pessoal"
      fuel_type:
        | "gasolina"
        | "diesel"
        | "etanol"
        | "flex"
        | "gnv"
        | "eletrico"
        | "hibrido"
      geo_policy: "alert" | "justify" | "block"
      geo_reason_code:
        | "WITHIN_RADIUS"
        | "OUT_OF_RADIUS"
        | "NO_GPS"
        | "GPS_TIMEOUT"
        | "GPS_DENIED"
        | "CLIENT_WITHOUT_LOCATION"
        | "LOW_ACCURACY"
        | "MANUAL_OVERRIDE"
        | "ADMIN_OVERRIDE"
      geo_status: "within" | "out_of_range" | "no_location"
      invite_status: "pending" | "accepted" | "revoked" | "expired"
      invoice_status: "pending" | "paid" | "overdue" | "cancelled"
      location_source: "gps" | "wifi" | "beacon" | "qr_code" | "nfc" | "manual"
      manager_approver_kind:
        | "owner"
        | "other_manager"
        | "specific_user"
        | "self_allowed"
      notification_event:
        | "task_created"
        | "task_assigned"
        | "task_authorization_requested"
        | "task_authorized"
        | "task_rejected"
        | "task_started"
        | "task_completed"
        | "task_cancelled"
        | "task_marked_absent"
        | "task_late"
        | "vacation_requested"
        | "vacation_approved"
        | "vacation_rejected"
        | "vacation_cancelled"
        | "vacation_confirmation_required"
        | "vacation_confirmed"
        | "vacation_declined"
        | "vacation_created_by_manager"
        | "vacation_change_requested"
        | "expense_created"
        | "expense_approved"
        | "expense_rejected"
        | "ticket_created"
        | "ticket_updated"
        | "ticket_message_added"
        | "ticket_status_changed"
        | "ticket_resolved"
        | "ticket_reopened"
        | "punch_open_help_requested"
        | "punch_regularized"
        | "timesheet_report_available"
        | "timesheet_employee_signed"
        | "timesheet_correction_requested"
        | "timesheet_manager_closed"
        | "timesheet_sent_to_accounting"
        | "vacation_awaiting_approval"
        | "punch_adjusted"
        | "extra_work_invite"
        | "extra_work_accepted"
        | "extra_work_declined"
        | "extra_work_filled"
        | "task_deleted"
        | "bank_change_requested"
        | "bank_change_decided"
        | "employee_document_signed"
        | "employee_document_viewed"
        | "manager_message"
        | "employee_document_expiring"
        | "employee_document_requested"
        | "employee_document_submitted"
      notification_priority: "baixa" | "media" | "alta" | "urgente"
      notification_state:
        | "nova"
        | "em_tratamento"
        | "encaminhada"
        | "resolvida"
        | "arquivada"
      payslip_status: "unassigned" | "assigned" | "sent" | "failed" | "archived"
      punch_event_kind:
        | "arrival"
        | "start"
        | "pause"
        | "resume"
        | "stop"
        | "departure"
      punch_mode: "automatico" | "manual" | "ambos"
      recurrence_frequency: "daily" | "weekly" | "monthly" | "custom"
      recurrence_status: "active" | "paused" | "ended"
      support_ticket_priority: "baixa" | "normal" | "alta" | "urgente"
      support_ticket_status:
        | "aberto"
        | "em_analise"
        | "aguardando_cliente"
        | "em_desenvolvimento"
        | "em_validacao"
        | "resolvido"
        | "rejeitado"
        | "fechado"
        | "under_manager_review"
        | "waiting_employee"
        | "resolved_by_manager"
        | "escalated"
        | "under_technical_review"
        | "waiting_manager"
        | "returned_to_manager"
      support_ticket_type:
        | "erro"
        | "alteracao"
        | "inclusao"
        | "duvida"
        | "acesso"
        | "financeiro"
        | "rh"
        | "tarefas"
        | "ponto"
        | "ferias"
        | "despesas"
        | "recibos"
        | "clientes"
        | "geolocalizacao"
        | "outro"
      task_document_kind: "pdf" | "image" | "checklist" | "video"
      task_priority: "baixa" | "media" | "alta" | "urgente"
      task_status:
        | "pendente"
        | "em_andamento"
        | "concluido"
        | "cancelado"
        | "ausente"
        | "autorizado"
      timesheet_status:
        | "em_aberto"
        | "aguardando_funcionario"
        | "aguardando_correcao"
        | "assinado_funcionario"
        | "em_conferencia"
        | "fechado_gestor"
        | "disponivel_contabilidade"
      vacation_manager_queue_state: "pending" | "in_progress" | "resolved"
      vacation_status:
        | "pendente"
        | "aprovado"
        | "rejeitado"
        | "cancelado"
        | "pendente_confirmacao"
        | "aguardando_aprovacao"
      vehicle_kind:
        | "carro"
        | "moto"
        | "van"
        | "caminhao"
        | "utilitario"
        | "outro"
        | "furgao"
        | "particular"
      vehicle_status: "ativo" | "inativo" | "manutencao"
      workflow_step:
        | "operational_assessment"
        | "platform_configuration"
        | "ai_configuration"
        | "integrations"
        | "testing"
        | "training"
        | "go_live"
      workflow_step_status: "pending" | "in_progress" | "done" | "blocked"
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
      app_role: [
        "super_admin",
        "manager",
        "employee",
        "owner",
        "accountant",
        "secretary",
      ],
      client_status: ["ativo", "inativo"],
      commercial_client_status: ["lead", "negotiation", "active", "inactive"],
      company_status: ["pending", "active", "suspended"],
      contract_service: [
        "whatsapp",
        "instagram",
        "website",
        "dashboard",
        "ai_support",
        "reports",
        "scheduling",
      ],
      contract_status: [
        "draft",
        "sent",
        "signed",
        "implementation",
        "promo_period",
        "active",
        "suspended",
        "cancelled",
      ],
      employee_approver_kind: [
        "manager",
        "supervisor",
        "owner",
        "specific_user",
      ],
      fuel_card_status: ["ativo", "inativo"],
      fuel_purpose: ["profissional", "pessoal"],
      fuel_type: [
        "gasolina",
        "diesel",
        "etanol",
        "flex",
        "gnv",
        "eletrico",
        "hibrido",
      ],
      geo_policy: ["alert", "justify", "block"],
      geo_reason_code: [
        "WITHIN_RADIUS",
        "OUT_OF_RADIUS",
        "NO_GPS",
        "GPS_TIMEOUT",
        "GPS_DENIED",
        "CLIENT_WITHOUT_LOCATION",
        "LOW_ACCURACY",
        "MANUAL_OVERRIDE",
        "ADMIN_OVERRIDE",
      ],
      geo_status: ["within", "out_of_range", "no_location"],
      invite_status: ["pending", "accepted", "revoked", "expired"],
      invoice_status: ["pending", "paid", "overdue", "cancelled"],
      location_source: ["gps", "wifi", "beacon", "qr_code", "nfc", "manual"],
      manager_approver_kind: [
        "owner",
        "other_manager",
        "specific_user",
        "self_allowed",
      ],
      notification_event: [
        "task_created",
        "task_assigned",
        "task_authorization_requested",
        "task_authorized",
        "task_rejected",
        "task_started",
        "task_completed",
        "task_cancelled",
        "task_marked_absent",
        "task_late",
        "vacation_requested",
        "vacation_approved",
        "vacation_rejected",
        "vacation_cancelled",
        "vacation_confirmation_required",
        "vacation_confirmed",
        "vacation_declined",
        "vacation_created_by_manager",
        "vacation_change_requested",
        "expense_created",
        "expense_approved",
        "expense_rejected",
        "ticket_created",
        "ticket_updated",
        "ticket_message_added",
        "ticket_status_changed",
        "ticket_resolved",
        "ticket_reopened",
        "punch_open_help_requested",
        "punch_regularized",
        "timesheet_report_available",
        "timesheet_employee_signed",
        "timesheet_correction_requested",
        "timesheet_manager_closed",
        "timesheet_sent_to_accounting",
        "vacation_awaiting_approval",
        "punch_adjusted",
        "extra_work_invite",
        "extra_work_accepted",
        "extra_work_declined",
        "extra_work_filled",
        "task_deleted",
        "bank_change_requested",
        "bank_change_decided",
        "employee_document_signed",
        "employee_document_viewed",
        "manager_message",
        "employee_document_expiring",
        "employee_document_requested",
        "employee_document_submitted",
      ],
      notification_priority: ["baixa", "media", "alta", "urgente"],
      notification_state: [
        "nova",
        "em_tratamento",
        "encaminhada",
        "resolvida",
        "arquivada",
      ],
      payslip_status: ["unassigned", "assigned", "sent", "failed", "archived"],
      punch_event_kind: [
        "arrival",
        "start",
        "pause",
        "resume",
        "stop",
        "departure",
      ],
      punch_mode: ["automatico", "manual", "ambos"],
      recurrence_frequency: ["daily", "weekly", "monthly", "custom"],
      recurrence_status: ["active", "paused", "ended"],
      support_ticket_priority: ["baixa", "normal", "alta", "urgente"],
      support_ticket_status: [
        "aberto",
        "em_analise",
        "aguardando_cliente",
        "em_desenvolvimento",
        "em_validacao",
        "resolvido",
        "rejeitado",
        "fechado",
        "under_manager_review",
        "waiting_employee",
        "resolved_by_manager",
        "escalated",
        "under_technical_review",
        "waiting_manager",
        "returned_to_manager",
      ],
      support_ticket_type: [
        "erro",
        "alteracao",
        "inclusao",
        "duvida",
        "acesso",
        "financeiro",
        "rh",
        "tarefas",
        "ponto",
        "ferias",
        "despesas",
        "recibos",
        "clientes",
        "geolocalizacao",
        "outro",
      ],
      task_document_kind: ["pdf", "image", "checklist", "video"],
      task_priority: ["baixa", "media", "alta", "urgente"],
      task_status: [
        "pendente",
        "em_andamento",
        "concluido",
        "cancelado",
        "ausente",
        "autorizado",
      ],
      timesheet_status: [
        "em_aberto",
        "aguardando_funcionario",
        "aguardando_correcao",
        "assinado_funcionario",
        "em_conferencia",
        "fechado_gestor",
        "disponivel_contabilidade",
      ],
      vacation_manager_queue_state: ["pending", "in_progress", "resolved"],
      vacation_status: [
        "pendente",
        "aprovado",
        "rejeitado",
        "cancelado",
        "pendente_confirmacao",
        "aguardando_aprovacao",
      ],
      vehicle_kind: [
        "carro",
        "moto",
        "van",
        "caminhao",
        "utilitario",
        "outro",
        "furgao",
        "particular",
      ],
      vehicle_status: ["ativo", "inativo", "manutencao"],
      workflow_step: [
        "operational_assessment",
        "platform_configuration",
        "ai_configuration",
        "integrations",
        "testing",
        "training",
        "go_live",
      ],
      workflow_step_status: ["pending", "in_progress", "done", "blocked"],
    },
  },
} as const
