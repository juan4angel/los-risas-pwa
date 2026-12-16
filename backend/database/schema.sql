CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username VARCHAR(32) NOT NULL UNIQUE,
  display_name VARCHAR(60) NOT NULL,
  password_hash TEXT NOT NULL,
  pin_hash TEXT,
  role VARCHAR(20) NOT NULL DEFAULT 'familiar'
    CHECK (role IN ('fundador','administrador','familiar','infantil')),
  avatar_url TEXT,
  phone VARCHAR(20),
  invitation_id UUID,
  settings JSONB NOT NULL DEFAULT '{"darkMode":false,"reduceMotion":false,"grandmaMode":false}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_seen_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code_hash CHAR(64) NOT NULL UNIQUE,
  role VARCHAR(20) NOT NULL DEFAULT 'familiar'
    CHECK (role IN ('administrador','familiar','infantil')),
  phone VARCHAR(20) NOT NULL,
  created_by UUID NOT NULL REFERENCES users(id),
  used_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ
);
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_invitation_id_fkey;
ALTER TABLE users ADD CONSTRAINT users_invitation_id_fkey FOREIGN KEY(invitation_id) REFERENCES invitations(id);

CREATE TABLE IF NOT EXISTS chats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(100),
  type VARCHAR(10) NOT NULL CHECK (type IN ('direct','group')),
  created_by UUID NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS chat_members (
  chat_id UUID NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  hidden_at TIMESTAMPTZ,
  PRIMARY KEY(chat_id,user_id)
);

CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chat_id UUID NOT NULL REFERENCES chats(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES users(id),
  body TEXT NOT NULL,
  kind VARCHAR(20) NOT NULL DEFAULT 'text',
  attachment_url TEXT,
  reply_to UUID REFERENCES messages(id) ON DELETE SET NULL,
  edited_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS messages_chat_created_idx ON messages(chat_id,created_at DESC);

CREATE TABLE IF NOT EXISTS memories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  title VARCHAR(120) NOT NULL,
  description TEXT,
  category VARCHAR(30) NOT NULL DEFAULT 'familia',
  file_url TEXT,
  taken_at TIMESTAMPTZ,
  visibility VARCHAR(20) NOT NULL DEFAULT 'family' CHECK (visibility IN ('family','private')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS memories_date_idx ON memories(taken_at DESC);

CREATE TABLE IF NOT EXISTS states (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id),
  kind VARCHAR(20) NOT NULL DEFAULT 'text',
  body TEXT,
  file_url TEXT,
  visibility VARCHAR(20) NOT NULL DEFAULT 'family' CHECK (visibility IN ('family','private')),
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS calls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by UUID NOT NULL REFERENCES users(id),
  type VARCHAR(10) NOT NULL CHECK(type IN ('voice','video')),
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ended_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS call_participants (
  call_id UUID NOT NULL REFERENCES calls(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  left_at TIMESTAMPTZ,
  PRIMARY KEY(call_id,user_id)
);

CREATE TABLE IF NOT EXISTS files (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id UUID NOT NULL REFERENCES users(id),
  storage VARCHAR(20) NOT NULL,
  key TEXT NOT NULL,
  original_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL,
  chat_id UUID REFERENCES chats(id) ON DELETE CASCADE,
  memory_id UUID REFERENCES memories(id) ON DELETE CASCADE,
  state_id UUID REFERENCES states(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Actualiza instalaciones anteriores sin borrar archivos ni contenido.
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS phone VARCHAR(20);
ALTER TABLE public.invitations ADD COLUMN IF NOT EXISTS phone VARCHAR(20);
ALTER TABLE files ADD COLUMN IF NOT EXISTS chat_id UUID REFERENCES chats(id) ON DELETE CASCADE;
ALTER TABLE files ADD COLUMN IF NOT EXISTS memory_id UUID REFERENCES memories(id) ON DELETE CASCADE;
ALTER TABLE files ADD COLUMN IF NOT EXISTS state_id UUID REFERENCES states(id) ON DELETE CASCADE;


-- Índices adicionales para las consultas habituales y restricciones de integridad.
CREATE UNIQUE INDEX IF NOT EXISTS users_invitation_once_idx
  ON users(invitation_id) WHERE invitation_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS chat_members_user_idx ON chat_members(user_id,chat_id);
CREATE INDEX IF NOT EXISTS states_expiry_visibility_idx ON states(expires_at,visibility);
CREATE INDEX IF NOT EXISTS call_participants_user_idx ON call_participants(user_id,call_id);
CREATE INDEX IF NOT EXISTS files_owner_created_idx ON files(owner_id,created_at DESC);
CREATE INDEX IF NOT EXISTS files_chat_idx ON files(chat_id) WHERE chat_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS files_memory_idx ON files(memory_id) WHERE memory_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS files_state_idx ON files(state_id) WHERE state_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS memories_visibility_date_idx ON memories(visibility,taken_at DESC);

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='calls_status_check') THEN
    ALTER TABLE calls ADD CONSTRAINT calls_status_check
      CHECK (status IN ('ringing','active','ended','rejected','missed'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='states_kind_check') THEN
    ALTER TABLE states ADD CONSTRAINT states_kind_check
      CHECK (kind IN ('text','photo','video','music','poll'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='files_storage_check') THEN
    ALTER TABLE files ADD CONSTRAINT files_storage_check
      CHECK (storage IN ('local','supabase'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='files_size_check') THEN
    ALTER TABLE files ADD CONSTRAINT files_size_check CHECK (size_bytes > 0);
  END IF;
END $$;


-- Defensa en profundidad: el acceso de la aplicación se realiza desde el backend privado.
-- La API pública de Supabase no debe poder leer ni modificar los datos familiares.
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.memories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.states ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.call_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.files ENABLE ROW LEVEL SECURITY;


-- PIN personal y solicitudes de recuperación: migración compatible con cuentas existentes.
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS pin_hash TEXT;
CREATE TABLE IF NOT EXISTS public.pin_access_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  token_hash CHAR(64) NOT NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','approved','rejected','completed','expired')),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '15 minutes'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  handled_by UUID REFERENCES public.users(id),
  handled_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS pin_access_requests_pending_idx
  ON public.pin_access_requests(status,created_at DESC);
