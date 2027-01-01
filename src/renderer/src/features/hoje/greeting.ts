export const greeting = (hour: number): string => (hour < 5 ? 'Boa noite,' : hour < 12 ? 'Bom dia,' : hour < 18 ? 'Boa tarde,' : 'Boa noite,');
