// Mission 015 — Tests correctifs Storage, intégrité relationnelle et messagerie
// Conserve les 569 tests existants + 50+ nouveaux
// Distingue : tests unitaires (pure logic) vs tests d'intégration (nécessitent Supabase)

import * as fs from 'fs';
import * as path from 'path';
import { canTransition } from '../src/lib/stateMachine';

// ─── Helpers d'analyse SQL (analyse statique des migrations) ──────────────────
function readMigration(filename: string): string {
  return fs.readFileSync(
    path.resolve(__dirname, `../supabase/migrations/${filename}`),
    'utf8'
  );
}

// ─── LOT A : Audit des migrations ────────────────────────────────────────────
describe('LOT A — Audit migrations (analyse statique)', () => {
  it('la migration 022 devrait exister', () => {
    expect(fs.existsSync(
      path.resolve(__dirname, '../supabase/migrations/20261201000022_storage_messaging_fix.sql')
    )).toBe(true);
  });

  it('la migration 022 devrait être idempotente (IF NOT EXISTS)', () => {
    const sql = readMigration('20261201000022_storage_messaging_fix.sql');
    const addColumnCount = (sql.match(/ADD COLUMN IF NOT EXISTS/g) ?? []).length;
    expect(addColumnCount).toBeGreaterThanOrEqual(10);
  });

  it('la migration 022 ne devrait pas contenir DROP TABLE ni DELETE FROM', () => {
    const sql = readMigration('20261201000022_storage_messaging_fix.sql');
    expect(sql).not.toMatch(/DROP TABLE/i);
    expect(sql).not.toMatch(/DELETE FROM/i);
    expect(sql).not.toMatch(/TRUNCATE/i);
  });

  it('la migration 022 devrait protéger les participants d\'une conversation', () => {
    const sql = readMigration('20261201000022_storage_messaging_fix.sql');
    expect(sql).toContain('prevent_conversation_participant_change');
    expect(sql).toContain('RAISE EXCEPTION');
  });

  it('la migration 022 devrait protéger l\'expéditeur d\'un message', () => {
    const sql = readMigration('20261201000022_storage_messaging_fix.sql');
    expect(sql).toContain('prevent_message_sender_change');
  });

  it('toutes les migrations devraient être versionnées séquentiellement', () => {
    const migDir = path.resolve(__dirname, '../supabase/migrations');
    const files = fs.readdirSync(migDir)
      .filter(f => f.endsWith('.sql'))
      .map(f => f.split('_')[0])
      .sort();
    // Vérifier qu'il n'y a pas de doublons de préfixe
    const unique = new Set(files);
    expect(unique.size).toBe(files.length);
  });

  it('la migration 014 (communication) devrait définir conversations avec sender_id', () => {
    const sql = readMigration('20261130000014_communication.sql');
    expect(sql).toContain('conversations');
    expect(sql).toContain('sender_id');
    expect(sql).not.toContain('receiver_id');
  });
});

// ─── LOT B : Intégrité relationnelle (analyse statique migration 022) ─────────
describe('LOT B — Intégrité relationnelle (analyse statique)', () => {
  let sql022: string;
  beforeAll(() => { sql022 = readMigration('20261201000022_storage_messaging_fix.sql'); });

  it('conversations.artisan_id devrait référencer artisans.id', () => {
    // La migration 014 spécifie artisans(id) pas artisans.user_id
    const sql014 = readMigration('20261130000014_communication.sql');
    expect(sql014).toContain('REFERENCES public.artisans(id)');
  });

  it('conversations.client_id devrait référencer auth.users(id)', () => {
    const sql014 = readMigration('20261130000014_communication.sql');
    expect(sql014).toContain('REFERENCES auth.users(id)');
  });

  it('messages.sender_id devrait référencer auth.users(id)', () => {
    const sql014 = readMigration('20261130000014_communication.sql');
    expect(sql014).toContain('sender_id');
    expect(sql014).toMatch(/sender_id.*auth\.users/);
  });

  it('la migration 022 devrait ajouter les FK manquantes sur conversations', () => {
    expect(sql022).toContain('conversations_client_id_fkey');
    expect(sql022).toContain('conversations_artisan_id_fkey');
    expect(sql022).toContain('conversations_booking_id_fkey');
  });

  it('la migration 022 devrait définir ON DELETE CASCADE sur client_id', () => {
    expect(sql022).toMatch(/conversations_client_id_fkey[\s\S]*?ON DELETE CASCADE/m);
  });

  it('la migration 022 devrait définir ON DELETE SET NULL sur booking_id', () => {
    expect(sql022).toMatch(/conversations_booking_id_fkey[\s\S]*?ON DELETE SET NULL/m);
  });

  it('receiver_id devrait être documenté comme dérive de schéma', () => {
    // La migration 022 documente la colonne receiver_id sans la supprimer
    expect(sql022).toContain('receiver_id');
    expect(sql022).toContain('vestige');
  });

  it('la contrainte UNIQUE sur (client_id, artisan_id, booking_id) devrait être protégée', () => {
    expect(sql022).toContain('uq_conversation_client_artisan');
  });

  it('les participants d\'une conversation ne devraient pas être modifiables (trigger)', () => {
    expect(sql022).toContain('trg_conversation_no_participant_change');
    expect(sql022).toContain('prevent_conversation_participant_change');
    // Vérifie que les deux participants sont protégés
    expect(sql022).toMatch(/NEW\.client_id\s+IS DISTINCT FROM\s+OLD\.client_id/);
    expect(sql022).toMatch(/NEW\.artisan_id\s+IS DISTINCT FROM\s+OLD\.artisan_id/);
  });

  it('l\'expéditeur d\'un message ne devrait pas être modifiable (trigger)', () => {
    expect(sql022).toContain('trg_message_no_sender_change');
    expect(sql022).toContain('sender_id IS DISTINCT FROM');
  });
});

// ─── LOT C : Politiques RLS message-media ──────────────────────────────────
describe('LOT C — Politiques RLS message-media (analyse statique)', () => {
  let sql022: string;
  beforeAll(() => { sql022 = readMigration('20261201000022_storage_messaging_fix.sql'); });

  it('devrait avoir une politique SELECT pour les participants', () => {
    expect(sql022).toContain('message_media_select_participant');
    expect(sql022).toContain("bucket_id = 'message-media'");
  });

  it('devrait vérifier la participation via la jointure messages/conversations', () => {
    expect(sql022).toContain('FROM public.messages m');
    expect(sql022).toContain('JOIN public.conversations c ON c.id = m.conversation_id');
  });

  it('devrait extraire le messageId depuis le chemin de stockage', () => {
    expect(sql022).toContain('storage.foldername(name))[2]::uuid');
  });

  it('devrait avoir une politique INSERT réservée à l\'expéditeur', () => {
    expect(sql022).toContain('message_media_insert_sender');
    expect(sql022).toContain('m.sender_id = auth.uid()');
  });

  it('devrait accorder la lecture aux admins et modérateurs', () => {
    expect(sql022).toContain("'mod_agent'");
    expect(sql022).toContain("'admin_ops'");
    expect(sql022).toContain("'super_admin'");
  });

  it('devrait avoir une politique DELETE pour expéditeur ou admin', () => {
    expect(sql022).toContain('message_media_delete_sender');
  });

  it('ne devrait PAS avoir de politique qui autorise l\'accès anonyme', () => {
    // Pas de USING (bucket_id = 'message-media') sans auth.uid() check
    const policyBlocks = sql022.split('CREATE POLICY');
    policyBlocks.forEach(block => {
      if (block.includes("'message-media'")) {
        // Chaque politique doit vérifier auth.uid()
        expect(block).toContain('auth.uid()');
      }
    });
  });
});

// ─── LOT D : Politiques meetisan-docs ────────────────────────────────────────
describe('LOT D — Politiques meetisan-docs (analyse statique)', () => {
  it('les 4 politiques owner devraient être dans la migration 001', () => {
    const sql = readMigration('20261129000001_rls_policies.sql');
    expect(sql).toContain('meetisan_docs_select_owner');
    expect(sql).toContain('meetisan_docs_insert_owner');
    expect(sql).toContain('meetisan_docs_update_owner');
    expect(sql).toContain('meetisan_docs_delete_owner');
  });

  it('la migration 022 devrait ajouter l\'accès agent de certification', () => {
    const sql022 = readMigration('20261201000022_storage_messaging_fix.sql');
    expect(sql022).toContain('meetisan_docs_select_cert_agent');
    expect(sql022).toContain("'cert_agent'");
  });

  it('l\'accès admin aux docs devrait être limité à SELECT uniquement', () => {
    const sql022 = readMigration('20261201000022_storage_messaging_fix.sql');
    // La politique cert_agent devrait être FOR SELECT uniquement — pas de INSERT/UPDATE/DELETE
    expect(sql022).toContain('meetisan_docs_select_cert_agent');
    // Pas de politique d'écriture pour les admins sur meetisan-docs
    expect(sql022).not.toContain('meetisan_docs_insert_cert_agent');
    expect(sql022).not.toContain('meetisan_docs_delete_cert_agent');
    // La politique SELECT apparaît dans le LOT D
    const lotDSection = sql022.split('LOT D')[1] ?? '';
    expect(lotDSection).toContain('FOR SELECT');
  });

  it('le code devrait utiliser createSignedUrl pour meetisan-docs', () => {
    const interventionCode = fs.readFileSync(
      path.resolve(__dirname, '../src/lib/interventions.ts'), 'utf8'
    );
    expect(interventionCode).not.toContain('getPublicUrl');
    expect(interventionCode).toContain('createSignedUrl');
  });
});

// ─── LOT E : Bucket artisan-avatars ──────────────────────────────────────────
describe('LOT E — Bucket artisan-avatars (analyse statique)', () => {
  it('la migration 022 devrait contenir les 4 politiques artisan-avatars', () => {
    const sql022 = readMigration('20261201000022_storage_messaging_fix.sql');
    expect(sql022).toContain('artisan_avatars_select_all');
    expect(sql022).toContain('artisan_avatars_insert_owner');
    expect(sql022).toContain('artisan_avatars_update_owner');
    expect(sql022).toContain('artisan_avatars_delete_owner');
  });

  it('la politique SELECT artisan-avatars devrait être publique (bucket public)', () => {
    const sql022 = readMigration('20261201000022_storage_messaging_fix.sql');
    // La section LOT E contient la politique SELECT publique
    const lotESection = sql022.split('LOT E')[1] ?? '';
    expect(lotESection).toContain("bucket_id = 'artisan-avatars'");
    // Pas de condition auth.uid() dans le SELECT (accès public)
    const selectPolicyBlock = lotESection.split('artisan_avatars_select_all')[1]?.split('artisan_avatars_insert')[0] ?? '';
    expect(selectPolicyBlock).not.toContain('auth.uid()');
  });

  it('edit-profile.tsx devrait utiliser getPublicUrl sur artisan-avatars (bucket public)', () => {
    const code = fs.readFileSync(
      path.resolve(__dirname, '../app/(artisan)/edit-profile.tsx'), 'utf8'
    );
    expect(code).toContain('artisan-avatars');
    expect(code).toContain('getPublicUrl'); // Correct car bucket public
  });

  it('les chemins artisan-avatars devraient inclure le userId', () => {
    const code = fs.readFileSync(
      path.resolve(__dirname, '../app/(artisan)/edit-profile.tsx'), 'utf8'
    );
    expect(code).toContain('userId}/avatar');
  });

  it('la migration 022 devrait mentionner l\'action manuelle de création du bucket', () => {
    const sql022 = readMigration('20261201000022_storage_messaging_fix.sql');
    expect(sql022).toContain('ACTION MANUELLE');
    expect(sql022).toContain('artisan-avatars');
  });
});

// ─── LOT F : Audit code Storage ──────────────────────────────────────────────
describe('LOT F — Audit code Storage (analyse statique)', () => {
  it('messaging.ts devrait utiliser createSignedUrl pour les pièces jointes', () => {
    const code = fs.readFileSync(
      path.resolve(__dirname, '../src/lib/messaging.ts'), 'utf8'
    );
    expect(code).toContain('createSignedUrl');
    expect(code).not.toContain('getPublicUrl');
  });

  it('interventions.ts devrait utiliser createSignedUrl pour meetisan-docs', () => {
    const code = fs.readFileSync(
      path.resolve(__dirname, '../src/lib/interventions.ts'), 'utf8'
    );
    expect(code).toContain('.from(\'meetisan-docs\')');
    expect(code).toContain('createSignedUrl');
    expect(code).not.toContain('getPublicUrl');
  });

  it('le code ne devrait pas utiliser getPublicUrl sur des buckets privés', () => {
    // Buckets privés : meetisan-docs, message-media
    const files = [
      path.resolve(__dirname, '../src/lib/messaging.ts'),
      path.resolve(__dirname, '../src/lib/interventions.ts'),
    ];
    files.forEach(file => {
      if (fs.existsSync(file)) {
        const code = fs.readFileSync(file, 'utf8');
        expect(code).not.toContain('getPublicUrl');
      }
    });
  });

  it('messaging.ts devrait stocker le chemin d\'objet, pas l\'URL signée', () => {
    const code = fs.readFileSync(
      path.resolve(__dirname, '../src/lib/messaging.ts'), 'utf8'
    );
    // Le code insère storage_path (chemin), pas l'URL signée
    expect(code).toContain('storage_path: path');
  });

  it('messaging.ts devrait générer des chemins incluant messageId', () => {
    const code = fs.readFileSync(
      path.resolve(__dirname, '../src/lib/messaging.ts'), 'utf8'
    );
    expect(code).toContain('messages/${messageId}');
  });

  it('les types messaging devraient définir storage_bucket comme union stricte', () => {
    const types = fs.readFileSync(
      path.resolve(__dirname, '../src/types/messaging.ts'), 'utf8'
    );
    expect(types).toContain("'meetisan-docs' | 'message-media'");
  });
});

// ─── LOT G — Migration SQL (vérifications structurelles avancées) ─────────────
describe('LOT G — Migration corrective (vérifications SQL)', () => {
  let sql022: string;
  beforeAll(() => { sql022 = readMigration('20261201000022_storage_messaging_fix.sql'); });

  it('devrait contenir le REVOKE PUBLIC sur les fonctions trigger', () => {
    expect(sql022).toContain('REVOKE ALL ON FUNCTION public.prevent_conversation_participant_change');
    expect(sql022).toContain('REVOKE ALL ON FUNCTION public.prevent_message_sender_change');
  });

  it('devrait recréer set_updated_at() si absente (OR REPLACE)', () => {
    expect(sql022).toContain('CREATE OR REPLACE FUNCTION public.set_updated_at');
  });

  it('devrait créer les triggers updated_at sur conversations et messages', () => {
    expect(sql022).toContain('trg_conversations_updated_at');
    expect(sql022).toContain('trg_messages_updated_at');
  });

  it('devrait créer les index pour les performances', () => {
    expect(sql022).toContain('idx_conversations_client');
    expect(sql022).toContain('idx_conversations_artisan');
    expect(sql022).toContain('idx_messages_conversation');
  });

  it('ne devrait pas appliquer de modifications destructives', () => {
    expect(sql022).not.toMatch(/DROP COLUMN/i);
    expect(sql022).not.toMatch(/DROP TABLE/i);
    expect(sql022).not.toMatch(/TRUNCATE/i);
  });
});

// ─── Non-régression messagerie ───────────────────────────────────────────────
describe('Non-régression — Messagerie M009 (LOT H)', () => {
  it('la table conversations devrait avoir les colonnes requises dans la migration 014', () => {
    const sql = readMigration('20261130000014_communication.sql');
    ['id', 'booking_id', 'client_id', 'artisan_id', 'last_message_at',
     'unread_count_client', 'unread_count_artisan'].forEach(col => {
      expect(sql).toContain(col);
    });
  });

  it('les politiques RLS messaging devraient être dans la migration 014', () => {
    const sql = readMigration('20261130000014_communication.sql');
    expect(sql).toContain('conv_select');
    expect(sql).toContain('conv_insert');
    expect(sql).toContain('msg_select');
    expect(sql).toContain('msg_insert');
    expect(sql).toContain('attach_select');
    expect(sql).toContain('attach_insert');
  });

  it('le trigger update_conversation_on_message devrait être défini', () => {
    const sql = readMigration('20261130000014_communication.sql');
    expect(sql).toContain('trg_message_update_conversation');
    expect(sql).toContain('update_conversation_on_message');
  });

  it('le trigger notify_on_message devrait être défini', () => {
    const sql = readMigration('20261130000014_communication.sql');
    expect(sql).toContain('trg_message_notify');
    expect(sql).toContain('notify_on_message');
  });

  it('mark_conversation_read devrait être une RPC sécurisée', () => {
    const sql = readMigration('20261130000014_communication.sql');
    expect(sql).toContain('mark_conversation_read');
    expect(sql).toContain('SECURITY DEFINER');
    expect(sql).toContain('GRANT EXECUTE');
    expect(sql).toContain('REVOKE ALL ON FUNCTION');
  });

  it('la machine d\'états devrait rester stable après M015', () => {
    expect(canTransition('pending', 'accepted', 'artisan')).toBe(true);
    expect(canTransition('closed', 'pending', 'admin')).toBe(false);
  });
});
