// Hand-written to match supabase/migrations/*_init.sql, in the same shape as
// `supabase gen types typescript`. Regenerate once the project is linked:
//   npx supabase gen types typescript --linked > src/lib/database.types.ts

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

type UserRole = 'deaf' | 'hard_of_hearing' | 'non_speaking' | 'hearing' | 'interpreter' | 'other'
type ConversationMode = 'live' | 'room' | 'watch' | 'ar'
type UtteranceDirection = 'speech_to_sign' | 'sign_to_speech'

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '12'
  }
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          display_name: string | null
          role: UserRole
          sign_language: string
          caption_scale: number
          avatar_speed: number
          mirror_avatar: boolean
          tts_voice: string | null
          tts_rate: number
          high_contrast: boolean
          created_at: string
        }
        Insert: {
          id: string
          display_name?: string | null
          role?: UserRole
          sign_language?: string
          caption_scale?: number
          avatar_speed?: number
          mirror_avatar?: boolean
          tts_voice?: string | null
          tts_rate?: number
          high_contrast?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          display_name?: string | null
          role?: UserRole
          sign_language?: string
          caption_scale?: number
          avatar_speed?: number
          mirror_avatar?: boolean
          tts_voice?: string | null
          tts_rate?: number
          high_contrast?: boolean
          created_at?: string
        }
        Relationships: []
      }
      signs: {
        Row: {
          id: string
          owner_id: string
          language: string
          gloss: string
          english_words: string[]
          keyframes: Json
          features: Json
          duration_ms: number
          is_public: boolean
          created_at: string
        }
        Insert: {
          id?: string
          owner_id?: string
          language?: string
          gloss: string
          english_words?: string[]
          keyframes: Json
          features: Json
          duration_ms: number
          is_public?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          language?: string
          gloss?: string
          english_words?: string[]
          keyframes?: Json
          features?: Json
          duration_ms?: number
          is_public?: boolean
          created_at?: string
        }
        Relationships: []
      }
      conversations: {
        Row: {
          id: string
          owner_id: string
          mode: ConversationMode
          title: string | null
          room_code: string | null
          created_at: string
        }
        Insert: {
          id?: string
          owner_id?: string
          mode: ConversationMode
          title?: string | null
          room_code?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          mode?: ConversationMode
          title?: string | null
          room_code?: string | null
          created_at?: string
        }
        Relationships: []
      }
      utterances: {
        Row: {
          id: number
          conversation_id: string
          owner_id: string
          direction: UtteranceDirection
          input_text: string
          output_text: string | null
          tokens: Json | null
          confidence: number | null
          latency_ms: number | null
          created_at: string
        }
        Insert: {
          id?: never
          conversation_id: string
          owner_id?: string
          direction: UtteranceDirection
          input_text: string
          output_text?: string | null
          tokens?: Json | null
          confidence?: number | null
          latency_ms?: number | null
          created_at?: string
        }
        Update: {
          id?: never
          conversation_id?: string
          owner_id?: string
          direction?: UtteranceDirection
          input_text?: string
          output_text?: string | null
          tokens?: Json | null
          confidence?: number | null
          latency_ms?: number | null
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'utterances_conversation_id_fkey'
            columns: ['conversation_id']
            isOneToOne: false
            referencedRelation: 'conversations'
            referencedColumns: ['id']
          },
        ]
      }
      phrases: {
        Row: {
          id: string
          owner_id: string
          text: string
          sort_order: number
          created_at: string
        }
        Insert: {
          id?: string
          owner_id?: string
          text: string
          sort_order?: number
          created_at?: string
        }
        Update: {
          id?: string
          owner_id?: string
          text?: string
          sort_order?: number
          created_at?: string
        }
        Relationships: []
      }
    }
    Views: { [_ in never]: never }
    Functions: { [_ in never]: never }
    Enums: {
      user_role: UserRole
      conversation_mode: ConversationMode
      utterance_direction: UtteranceDirection
    }
    CompositeTypes: { [_ in never]: never }
  }
}

type PublicTables = Database['public']['Tables']
export type Tables<T extends keyof PublicTables> = PublicTables[T]['Row']
export type TablesInsert<T extends keyof PublicTables> = PublicTables[T]['Insert']
export type TablesUpdate<T extends keyof PublicTables> = PublicTables[T]['Update']
export type Enums<T extends keyof Database['public']['Enums']> = Database['public']['Enums'][T]
