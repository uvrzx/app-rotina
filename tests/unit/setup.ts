// O horário dos jogos aparece no fuso do computador: os testes fixam o do usuário.
process.env['TZ'] = 'America/Cuiaba';
const saved = new Map<string, string>();
Object.assign(globalThis, {
  localStorage: { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => void saved.set(k, v), removeItem: (k: string) => void saved.delete(k) },
});
