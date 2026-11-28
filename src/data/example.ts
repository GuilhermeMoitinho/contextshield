// Example data for the "Load Real Example" button
export const EXAMPLE_INPUT = `=== Application Error Log ===
2024-01-15T14:32:01.483Z [ERROR] Database connection failed
2024-01-15T14:32:01.483Z [ERROR] Database connection failed
2024-01-15T14:32:01.483Z [ERROR] Database connection failed
Connection string: postgresql://admin:SuperSecret123!@db.internal.company.com:5432/production_db

Stack trace:
  at connectDatabase (/app/src/db/client.ts:45:12)
  at initApp (/app/src/index.ts:12:3)

User context:
  - email: joao.silva@empresa-interna.com.br
  - cpf: 123.456.789-09
  - phone: +55 (11) 98765-4321
  - card: 4532015112830366

=== Environment Config ===
OPENAI_API_KEY=sk-proj-AbCdEfGhIjKlMnOpQrStUvWxYz1234567890abcdefghijk
AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE
GITHUB_TOKEN=ghp_16C7e42F292c6912E7710c838347Ae5B
JWT_TOKEN=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvYW8gU2lsdmEiLCJpYXQiOjE1MTYyMzkwMjJ9.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c

=== Internal Services ===
API Gateway: http://localhost:8080/api/v2
Auth Service: http://192.168.1.100:3001/auth
DB Admin: http://10.0.0.5:5050/pgadmin

=== TypeScript Code ===
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  'https://xyzcompany.supabase.co',
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U'
);

// Fetch user data
async function fetchUserProfile(userId: string) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId);
  
  if (error) throw error;
  return data;
}
`;
