// Mock Supabase client pour les tests unitaires
// Les tests mission008 testent uniquement les fonctions pures (calculateQuoteTotals,
// canTransition, etc.) — les appels réseau ne sont pas exécutés.
const mockClient = {
  from: () => mockClient,
  select: () => mockClient,
  insert: () => mockClient,
  update: () => mockClient,
  delete: () => mockClient,
  eq: () => mockClient,
  in: () => mockClient,
  order: () => mockClient,
  limit: () => mockClient,
  range: () => mockClient,
  maybeSingle: () => Promise.resolve({ data: null, error: null }),
  single: () => Promise.resolve({ data: null, error: null }),
  rpc: () => Promise.resolve({ data: null, error: null }),
  channel: () => ({ on: () => ({ subscribe: () => ({}) }) }),
  removeChannel: () => {},
};

module.exports = {
  supabase: mockClient,
  createClient: () => mockClient,
};
